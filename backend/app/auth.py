import os
import uuid
from datetime import datetime, timedelta
from typing import Optional
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, RevokedToken, BloodBank

load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY", "college_ojt_blood_network_secret_key_2026")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "jti": uuid.uuid4().hex})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def decode_token_payload(token: str) -> dict:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials or token expired",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("sub") is None:
            raise credentials_exception
        return payload
    except JWTError:
        raise credentials_exception

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
) -> User:
    token = credentials.credentials
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials or token expired",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token_payload(token)
    jti = payload.get("jti")
    if jti and db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has been revoked. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id = payload.get("sub")
    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None:
        raise credentials_exception
    user._active_bank_id = payload.get("bank_id")
    return user


def get_active_bank_for_user(
    db: Session,
    current_user: User,
    preferred_bank_id: Optional[int] = None,
) -> Optional[BloodBank]:
    """Resolve the active blood bank from JWT bank_id (if authorized) or user ownership."""
    active_bank_id = getattr(current_user, "_active_bank_id", None)
    if active_bank_id is not None:
        bank = db.query(BloodBank).filter(BloodBank.id == int(active_bank_id)).first()
        if bank and (
            current_user.role == "admin"
            or current_user.email == "bank@demo.com"
            or bank.owner_user_id is None
            or bank.owner_user_id == current_user.id
        ):
            return bank

    bank = db.query(BloodBank).filter(BloodBank.owner_user_id == current_user.id).first()
    if not bank and current_user.role == "admin":
        if preferred_bank_id is not None:
            bank = db.query(BloodBank).filter(BloodBank.id == preferred_bank_id).first()
        if not bank:
            bank = db.query(BloodBank).first()
    return bank

def role_required(required_role: str):
    """
    Dependency factory to check if the authenticated user has the required role.
    If required_role is 'admin', only admin is allowed.
    If required_role is 'blood_bank', blood_bank or admin is allowed.
    """
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role != required_role and current_user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Forbidden: '{required_role}' role required"
            )
        return current_user
    return role_checker
