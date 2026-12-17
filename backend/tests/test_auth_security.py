import pytest

def test_public_registration_blocks_admin(client):
    res = client.post("/auth/register", json={
        "name": "Attacker",
        "email": "attacker_admin@test.com",
        "password": "password123",
        "role": "admin"
    })
    assert res.status_code == 400
    assert "prohibited" in res.json()["detail"].lower()

def test_public_registration_blocks_blood_bank(client):
    res = client.post("/auth/register", json={
        "name": "Self Bank Officer",
        "email": "self_bank@test.com",
        "password": "password123",
        "role": "blood_bank"
    })
    assert res.status_code == 400
    assert "prohibited" in res.json()["detail"].lower()

def test_public_registration_creates_citizen(client):
    res = client.post("/auth/register", json={
        "name": "Regular Citizen",
        "email": "new_citizen@test.com",
        "password": "password123",
        "role": "citizen"
    })
    assert res.status_code == 201
    data = res.json()
    assert data["role"] == "citizen"
    assert data["email"] == "new_citizen@test.com"

def test_duplicate_email_rejected(client, seed_data):
    res = client.post("/auth/register", json={
        "name": "Duplicate User",
        "email": "citizen@test.com",  # Already in seed_data
        "password": "password123",
        "role": "citizen"
    })
    assert res.status_code == 400
    assert "already registered" in res.json()["detail"].lower()

def test_short_password_rejected(client):
    res = client.post("/auth/register", json={
        "name": "Short Pass User",
        "email": "short_pass@test.com",
        "password": "123",  # Under 6 chars
        "role": "citizen"
    })
    assert res.status_code == 422  # Pydantic validation error

def test_login_invalid_credentials(client, seed_data):
    res = client.post("/auth/login", json={
        "email": "citizen@test.com",
        "password": "wrong_password"
    })
    assert res.status_code == 401
    assert "invalid" in res.json()["detail"].lower()

def test_admin_provisions_blood_bank(client, seed_data):
    # 1. Login as admin
    admin_login = client.post("/auth/login", json={"email": "admin@test.com", "password": "demo123"})
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]

    # 2. Provision officer for bank_unassigned
    unassigned_id = seed_data["bank_unassigned"].id
    res = client.post(
        "/auth/provision-blood-bank",
        json={
            "name": "New Verified Officer",
            "email": "new_officer@test.com",
            "password": "securepassword123",
            "blood_bank_id": unassigned_id
        },
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert res.status_code == 201
    assert res.json()["role"] == "blood_bank"

    # 3. Verify newly provisioned officer can log in and access /inventory
    officer_login = client.post("/auth/login", json={"email": "new_officer@test.com", "password": "securepassword123"})
    assert officer_login.status_code == 200
    officer_token = officer_login.json()["access_token"]

    inv_res = client.get("/inventory", headers={"Authorization": f"Bearer {officer_token}"})
    assert inv_res.status_code == 200

def test_non_admin_cannot_provision_blood_bank(client, seed_data):
    # Citizen tries to call /auth/provision-blood-bank
    cit_login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    cit_token = cit_login.json()["access_token"]

    res = client.post(
        "/auth/provision-blood-bank",
        json={
            "name": "Illicit Officer",
            "email": "illicit@test.com",
            "password": "password123",
            "blood_bank_id": seed_data["bank_unassigned"].id
        },
        headers={"Authorization": f"Bearer {cit_token}"}
    )
    assert res.status_code == 403


def test_unverified_user_cannot_login_until_verified(client, db_session, monkeypatch):
    from app.models import OTPCode
    sent = {}
    monkeypatch.setattr("routers.auth._send_smtp_email", lambda to_email, subject, body: sent.update({"to": to_email}))

    reg_res = client.post("/auth/register", json={
        "name": "Unverified User",
        "email": "unverified@test.com",
        "password": "password123",
        "role": "citizen"
    })
    assert reg_res.status_code == 201
    assert reg_res.json()["is_verified"] is False

    # Login blocked before email verification
    blocked_login = client.post("/auth/login", json={
        "email": "unverified@test.com",
        "password": "password123"
    })
    assert blocked_login.status_code == 403

    # Request verification OTP (email dispatched via SMTP)
    otp_req = client.post("/auth/send-verification-otp", json={"email": "unverified@test.com"})
    assert otp_req.status_code == 200
    assert "demo_otp" not in otp_req.json()
    assert sent["to"] == "unverified@test.com"

    otp_row = db_session.query(OTPCode).filter(
        OTPCode.email == "unverified@test.com",
        OTPCode.purpose == "email_verify"
    ).first()
    verify_res = client.post("/auth/verify-email", json={
        "email": "unverified@test.com",
        "otp": otp_row.code
    })
    assert verify_res.status_code == 200
    assert verify_res.json()["is_verified"] is True

    # Now login succeeds
    ok_login = client.post("/auth/login", json={
        "email": "unverified@test.com",
        "password": "password123"
    })
    assert ok_login.status_code == 200


def test_two_factor_otp_login_flow(client, db_session, seed_data, monkeypatch):
    from app.models import OTPCode
    monkeypatch.setattr("routers.auth._send_smtp_email", lambda *args, **kwargs: None)

    req_res = client.post("/auth/login/request-otp", json={
        "email": "citizen@test.com",
        "password": "demo123"
    })
    assert req_res.status_code == 200
    assert "demo_otp" not in req_res.json()

    otp_row = db_session.query(OTPCode).filter(
        OTPCode.email == "citizen@test.com",
        OTPCode.purpose == "login_2fa",
        OTPCode.used == False
    ).order_by(OTPCode.id.desc()).first()
    assert otp_row is not None and len(otp_row.code) == 6

    verify_res = client.post("/auth/login/verify-otp", json={
        "email": "citizen@test.com",
        "otp": otp_row.code
    })
    assert verify_res.status_code == 200
    token = verify_res.json()["access_token"]

    me_res = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["is_verified"] is True


def test_forgot_and_reset_password_flow(client, db_session, seed_data, monkeypatch):
    from app.models import OTPCode
    monkeypatch.setattr("routers.auth._send_smtp_email", lambda *args, **kwargs: None)

    forgot_res = client.post("/auth/forgot-password", json={"email": "citizen@test.com"})
    assert forgot_res.status_code == 200
    assert "demo_otp" not in forgot_res.json()

    otp_row = db_session.query(OTPCode).filter(
        OTPCode.email == "citizen@test.com",
        OTPCode.purpose == "password_reset",
        OTPCode.used == False
    ).order_by(OTPCode.id.desc()).first()

    reset_res = client.post("/auth/reset-password", json={
        "email": "citizen@test.com",
        "otp": otp_row.code,
        "new_password": "newsecurepassword"
    })
    assert reset_res.status_code == 200

    # Old password fails, new password succeeds
    old_login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    assert old_login.status_code == 401
    new_login = client.post("/auth/login", json={"email": "citizen@test.com", "password": "newsecurepassword"})
    assert new_login.status_code == 200


def test_account_lockout_after_failed_attempts(client, seed_data):
    for i in range(4):
        res = client.post("/auth/login", json={"email": "citizen@test.com", "password": "wrong"})
        assert res.status_code == 401

    # 5th failed attempt locks the account
    lock_res = client.post("/auth/login", json={"email": "citizen@test.com", "password": "wrong"})
    assert lock_res.status_code == 423

    # Even valid password is blocked while locked
    blocked_res = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    assert blocked_res.status_code == 423


def test_logout_revokes_token(client, seed_data):
    login_res = client.post("/auth/login", json={"email": "citizen@test.com", "password": "demo123"})
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    assert client.get("/auth/me", headers=headers).status_code == 200
    logout_res = client.post("/auth/logout", headers=headers)
    assert logout_res.status_code == 200

    # Token is now revoked
    assert client.get("/auth/me", headers=headers).status_code == 401


def test_officer_dynamic_hospital_selection_at_login(client, seed_data):
    hospitals = client.get("/auth/hospitals")
    assert hospitals.status_code == 200
    assert any(h["name"] == "Unassigned Hospital" for h in hospitals.json())

    unassigned_id = seed_data["bank_unassigned"].id
    login_res = client.post("/auth/login", json={
        "email": "bank_a@test.com",
        "password": "demo123",
        "blood_bank_id": unassigned_id
    })
    assert login_res.status_code == 200
    data = login_res.json()
    assert data["blood_bank_id"] == unassigned_id
    assert data["blood_bank_name"] == "Unassigned Hospital"

    res = client.get("/inventory/resources", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert res.status_code == 200
    assert res.json()["name"] == "Unassigned Hospital"


def test_officer_cannot_hijack_other_assigned_hospital_at_login(client, seed_data):
    res = client.post("/auth/login", json={
        "email": "bank_a@test.com",
        "password": "demo123",
        "blood_bank_id": seed_data["bank_b"].id
    })
    assert res.status_code == 403
    assert "already assigned" in res.json()["detail"].lower()
