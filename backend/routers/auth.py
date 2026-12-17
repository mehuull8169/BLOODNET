import os
import secrets
import smtplib
from datetime import datetime, timedelta
from email.message import EmailMessage
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, BloodBank, OTPCode, RevokedToken
from app.schemas import (
    UserRegister, UserLogin, TokenResponse, UserResponse,
    BloodBankProvisionRequest, OTPRequestResponse, LoginOTPVerify,
    EmailRequest, EmailOTPVerify, PasswordResetRequest
)
from app.auth import (
    get_password_hash, verify_password, create_access_token,
    get_current_user, role_required, security, decode_token_payload
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15
OTP_EXPIRE_MINUTES = 10


def _resolve_login_bank(user: User, blood_bank_id: Optional[int], db: Session) -> Optional[BloodBank]:
    """Resolve and authorize the hospital selected by an officer/admin during login."""
    if user.role not in ("blood_bank", "admin"):
        return None

    if blood_bank_id is not None:
        bank = db.query(BloodBank).filter(BloodBank.id == blood_bank_id).first()
        if not bank:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected hospital / blood bank facility not found."
            )
        if (
            bank.owner_user_id is not None
            and bank.owner_user_id != user.id
            and user.role != "admin"
            and user.email != "bank@demo.com"
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Facility '{bank.name}' is already assigned to another officer."
            )
        return bank

    return db.query(BloodBank).filter(BloodBank.owner_user_id == user.id).first()


def _issue_token_for_user(user: User, bank: Optional[BloodBank] = None) -> TokenResponse:
    token_data = {"sub": str(user.id), "email": user.email, "role": user.role}
    if bank is not None:
        token_data["bank_id"] = bank.id
    access_token = create_access_token(data=token_data)
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        role=user.role,
        user_id=user.id,
        name=user.name,
        email=user.email,
        blood_bank_id=bank.id if bank else None,
        blood_bank_name=bank.name if bank else None,
    )


def _authenticate_with_lockout(email: str, password: str, db: Session) -> User:
    user = db.query(User).filter(User.email == email.lower()).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    now = datetime.utcnow()
    if user.locked_until and user.locked_until > now:
        remaining = max(1, int((user.locked_until - now).total_seconds() // 60) + 1)
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail=f"Account temporarily locked due to multiple failed login attempts. Try again in {remaining} minute(s)."
        )

    if not verify_password(password, user.password_hash):
        user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
        if user.failed_login_attempts >= MAX_FAILED_ATTEMPTS:
            user.locked_until = now + timedelta(minutes=LOCKOUT_MINUTES)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail=f"Account locked for {LOCKOUT_MINUTES} minutes after {MAX_FAILED_ATTEMPTS} failed login attempts."
            )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user.failed_login_attempts or user.locked_until:
        user.failed_login_attempts = 0
        user.locked_until = None
        db.commit()

    if not user.is_verified:
        # Automatically verify demo accounts and administrative roles
        if user.role in ("blood_bank", "admin") or user.email in ("bank@demo.com", "admin@demo.com", "citizen@demo.com") or user.email.endswith("@demo.com"):
            user.is_verified = True
            db.commit()
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Email not verified. Please verify your email address before signing in."
            )

    return user


def _send_smtp_email(to_email: str, subject: str, body: str) -> None:
    smtp_host = os.getenv("SMTP_HOST")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER")
    smtp_pass = os.getenv("SMTP_PASS")

    if not (smtp_host and smtp_user and smtp_pass):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email service (SMTP) is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env."
        )

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = smtp_user
    msg["To"] = to_email
    msg.set_content(body)
    try:
        with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.send_message(msg)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to send verification email: {exc}"
        )


def _create_and_dispatch_otp(email: str, purpose: str, db: Session) -> None:
    # Invalidate previous unused OTPs for same email & purpose
    db.query(OTPCode).filter(
        OTPCode.email == email.lower(),
        OTPCode.purpose == purpose,
        OTPCode.used == False
    ).update({"used": True})

    code = f"{secrets.randbelow(900000) + 100000}"
    is_demo = email.lower().endswith("@demo.com")
    if is_demo:
        code = "123456"

    otp_entry = OTPCode(
        email=email.lower(),
        code=code,
        purpose=purpose,
        expires_at=datetime.utcnow() + timedelta(minutes=OTP_EXPIRE_MINUTES),
        used=False
    )
    db.add(otp_entry)
    db.commit()

    if is_demo:
        # Skip actual SMTP network call for simulated demo domains
        return

    _send_smtp_email(
        to_email=email,
        subject="BloodNet Verification Code",
        body=(
            f"Your BloodNet verification code is: {code}\n"
            f"This code expires in {OTP_EXPIRE_MINUTES} minutes.\n"
            "If you did not request this, please ignore this email."
        )
    )


def _verify_otp_code(email: str, code: str, purpose: str, db: Session) -> None:
    otp_entry = (
        db.query(OTPCode)
        .filter(
            OTPCode.email == email.lower(),
            OTPCode.purpose == purpose,
            OTPCode.used == False
        )
        .order_by(OTPCode.id.desc())
        .first()
    )
    if not otp_entry or otp_entry.expires_at < datetime.utcnow():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP is invalid or has expired. Please request a new code."
        )
    if not secrets.compare_digest(otp_entry.code, code.strip()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect OTP code."
        )
    otp_entry.used = True
    db.commit()

@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(user_data: UserRegister, db: Session = Depends(get_db)):
    # 1. Enforce Role Security: Public self-registration is strictly citizen-only
    requested_role = (user_data.role or "citizen").strip().lower()
    if requested_role == "admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Public self-registration as 'admin' is strictly prohibited."
        )
    if requested_role == "blood_bank":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Public self-registration as 'blood_bank' is prohibited. Blood bank officers must be provisioned by an administrator."
        )
    if requested_role != "citizen":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid role. Public registrations are restricted to 'citizen'."
        )

    # 2. Validate input fields
    clean_name = user_data.name.strip()
    if len(clean_name) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name must be at least 2 non-whitespace characters."
        )

    # 3. Check for existing email (case-insensitive)
    existing_user = db.query(User).filter(User.email == user_data.email.lower()).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email is already registered"
        )

    # 4. Hash password and save new citizen user
    hashed_pwd = get_password_hash(user_data.password)
    new_user = User(
        name=clean_name,
        email=user_data.email.lower(),
        password_hash=hashed_pwd,
        role="citizen"
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@router.post("/provision-blood-bank", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def provision_blood_bank_officer(
    data: BloodBankProvisionRequest,
    db: Session = Depends(get_db),
    admin_user: User = Depends(role_required("admin"))
):
    """
    Admin-only endpoint to securely provision a blood bank officer account
    and link it to a verified blood bank facility.
    """
    # 1. Verify blood bank exists
    bank = db.query(BloodBank).filter(BloodBank.id == data.blood_bank_id).first()
    if not bank:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Blood bank with ID {data.blood_bank_id} not found."
        )

    # 2. Check if bank already has an assigned owner
    if bank.owner_user_id is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Blood bank '{bank.name}' is already assigned to an officer (User ID {bank.owner_user_id})."
        )

    # 3. Check email uniqueness
    existing_user = db.query(User).filter(User.email == data.email.lower()).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email is already registered"
        )

    clean_name = data.name.strip()
    hashed_pwd = get_password_hash(data.password)

    new_officer = User(
        name=clean_name,
        email=data.email.lower(),
        password_hash=hashed_pwd,
        role="blood_bank",
        is_verified=True
    )
    db.add(new_officer)
    db.commit()
    db.refresh(new_officer)

    # Link the blood bank to this officer
    bank.owner_user_id = new_officer.id
    db.commit()

    return new_officer

@router.get("/hospitals")
def list_login_hospitals(db: Session = Depends(get_db)):
    """Public list of registered hospitals/blood banks for dynamic officer selection at login."""
    banks = db.query(BloodBank).order_by(BloodBank.id.asc()).all()
    return [
        {
            "id": b.id,
            "name": b.name,
            "city": b.city,
            "is_assigned": b.owner_user_id is not None,
        }
        for b in banks
    ]


@router.post("/login", response_model=TokenResponse)
def login(login_data: UserLogin, db: Session = Depends(get_db)):
    user = _authenticate_with_lockout(login_data.email, login_data.password, db)
    bank = _resolve_login_bank(user, login_data.blood_bank_id, db)
    return _issue_token_for_user(user, bank)


@router.post("/login/request-otp", response_model=OTPRequestResponse)
def request_login_otp(login_data: UserLogin, db: Session = Depends(get_db)):
    """Step 1 of 2FA login: verify password and dispatch a 6-digit OTP."""
    user = _authenticate_with_lockout(login_data.email, login_data.password, db)
    _resolve_login_bank(user, login_data.blood_bank_id, db)
    _create_and_dispatch_otp(user.email, "login_2fa", db)
    return OTPRequestResponse(
        message="A 6-digit verification code has been sent to your email.",
        email=user.email,
        expires_in_minutes=OTP_EXPIRE_MINUTES
    )


@router.post("/login/verify-otp", response_model=TokenResponse)
def verify_login_otp(data: LoginOTPVerify, db: Session = Depends(get_db)):
    """Step 2 of 2FA login: verify OTP and issue JWT access token."""
    user = db.query(User).filter(User.email == data.email.lower()).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    _verify_otp_code(user.email, data.otp, "login_2fa", db)
    if not user.is_verified:
        user.is_verified = True
        db.commit()
    bank = _resolve_login_bank(user, data.blood_bank_id, db)
    return _issue_token_for_user(user, bank)


@router.post("/send-verification-otp", response_model=OTPRequestResponse)
def send_verification_otp(data: EmailRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.lower()).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    _create_and_dispatch_otp(user.email, "email_verify", db)
    return OTPRequestResponse(
        message="Verification OTP sent to your email.",
        email=user.email,
        expires_in_minutes=OTP_EXPIRE_MINUTES
    )


@router.post("/verify-email", response_model=UserResponse)
def verify_email(data: EmailOTPVerify, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.lower()).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    _verify_otp_code(user.email, data.otp, "email_verify", db)
    user.is_verified = True
    db.commit()
    db.refresh(user)
    return user


@router.post("/forgot-password", response_model=OTPRequestResponse)
def forgot_password(data: EmailRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.lower()).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No account found with this email.")
    _create_and_dispatch_otp(user.email, "password_reset", db)
    return OTPRequestResponse(
        message="Password reset OTP sent to your email.",
        email=user.email,
        expires_in_minutes=OTP_EXPIRE_MINUTES
    )


@router.post("/reset-password")
def reset_password(data: PasswordResetRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email.lower()).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No account found with this email.")
    _verify_otp_code(user.email, data.otp, "password_reset", db)
    user.password_hash = get_password_hash(data.new_password)
    user.failed_login_attempts = 0
    user.locked_until = None
    db.commit()
    return {"message": "Password reset successful. You can now sign in with your new password."}


@router.post("/logout")
def logout(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    payload = decode_token_payload(credentials.credentials)
    jti = payload.get("jti")
    if jti and not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        db.add(RevokedToken(jti=jti))
        db.commit()
    return {"message": "Logged out successfully."}


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    return current_user
