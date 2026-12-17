from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, UniqueConstraint, Boolean
from sqlalchemy.orm import relationship
from app.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    email = Column(String(120), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="citizen")  # admin, blood_bank, citizen
    is_verified = Column(Boolean, nullable=False, default=False)
    failed_login_attempts = Column(Integer, nullable=False, default=0)
    locked_until = Column(DateTime, nullable=True)

    # Citizen Voluntary Donor Attributes
    is_donor = Column(Boolean, nullable=False, default=False)
    blood_group = Column(String(10), nullable=True)
    city = Column(String(100), nullable=True, default="Mumbai")
    last_donation_date = Column(DateTime, nullable=True)
    phone = Column(String(20), nullable=True)

    # Relationships
    blood_banks = relationship("BloodBank", back_populates="owner")
    sos_requests = relationship("SOSRequest", back_populates="citizen", foreign_keys="SOSRequest.citizen_id")


class OTPCode(Base):
    __tablename__ = "otp_codes"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(120), index=True, nullable=False)
    code = Column(String(10), nullable=False)
    purpose = Column(String(30), nullable=False)  # login_2fa, email_verify, password_reset
    expires_at = Column(DateTime, nullable=False)
    used = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class RevokedToken(Base):
    __tablename__ = "revoked_tokens"

    id = Column(Integer, primary_key=True, index=True)
    jti = Column(String(64), unique=True, index=True, nullable=False)
    revoked_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class BloodBank(Base):
    __tablename__ = "blood_banks"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    city = Column(String(100), nullable=False)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    phone = Column(String(20), nullable=False)
    owner_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)

    # Emergency Medical Resources
    icu_beds_total = Column(Integer, nullable=False, default=20)
    icu_beds_available = Column(Integer, nullable=False, default=5)
    oxygen_cylinders = Column(Integer, nullable=False, default=15)
    ventilators_available = Column(Integer, nullable=False, default=4)
    ambulances_available = Column(Integer, nullable=False, default=2)

    # Relationships
    owner = relationship("User", back_populates="blood_banks")
    inventory = relationship("Inventory", back_populates="blood_bank", cascade="all, delete-orphan")
    matched_requests = relationship("SOSRequest", back_populates="matched_bank", foreign_keys="SOSRequest.matched_bank_id")


class Inventory(Base):
    __tablename__ = "inventory"
    __table_args__ = (
        UniqueConstraint("blood_bank_id", "blood_group", name="uq_bank_blood_group"),
    )

    id = Column(Integer, primary_key=True, index=True)
    blood_bank_id = Column(Integer, ForeignKey("blood_banks.id"), nullable=False)
    blood_group = Column(String(10), nullable=False)  # A+, A-, B+, B-, AB+, AB-, O+, O-
    units = Column(Integer, nullable=False, default=0)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    blood_bank = relationship("BloodBank", back_populates="inventory")


class SOSRequest(Base):
    __tablename__ = "sos_requests"

    id = Column(Integer, primary_key=True, index=True)
    citizen_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    blood_group = Column(String(10), nullable=False)
    units_needed = Column(Integer, nullable=False, default=1)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    urgency = Column(String(20), nullable=False, default="medium")  # low, medium, high
    status = Column(String(20), nullable=False, default="raised")   # raised, matched, fulfilled
    matched_bank_id = Column(Integer, ForeignKey("blood_banks.id"), nullable=True)
    icu_beds_needed = Column(Integer, nullable=False, default=0)
    oxygen_cylinders_needed = Column(Integer, nullable=False, default=0)
    ventilator_needed = Column(Boolean, nullable=False, default=False)
    ambulance_needed = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationships
    citizen = relationship("User", back_populates="sos_requests", foreign_keys=[citizen_id])
    matched_bank = relationship("BloodBank", back_populates="matched_requests", foreign_keys=[matched_bank_id])


class DonationCamp(Base):
    __tablename__ = "donation_camps"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(150), nullable=False)
    organizer = Column(String(150), nullable=False)  # NGO / Hospital / Trust
    venue = Column(String(200), nullable=False)
    city = Column(String(100), nullable=False, default="Mumbai")
    date_str = Column(String(50), nullable=False)
    time_str = Column(String(50), nullable=False)
    contact_phone = Column(String(20), nullable=False)
    target_units = Column(Integer, nullable=False, default=100)
    registered_donors_count = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
