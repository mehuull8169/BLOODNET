from datetime import datetime
from typing import Optional, List, Annotated
from pydantic import BaseModel, Field

try:
    import email_validator  # noqa: F401
    from pydantic import EmailStr
except ImportError:
    EmailStr = Annotated[str, Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]

# Auth Schemas
class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=100, description="Full name of user")
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100, description="Password (minimum 6 characters)")
    role: Optional[str] = "citizen"  # Public registration restricted to citizen

class BloodBankProvisionRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=100)
    blood_bank_id: int = Field(..., description="ID of the blood bank facility to associate with this officer")

class UserLogin(BaseModel):
    email: EmailStr
    password: str
    blood_bank_id: Optional[int] = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: int
    name: str
    email: str
    blood_bank_id: Optional[int] = None
    blood_bank_name: Optional[str] = None

class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    role: str
    is_verified: bool = False

    class Config:
        from_attributes = True


class OTPRequestResponse(BaseModel):
    message: str
    email: str
    expires_in_minutes: int = 10


class LoginOTPVerify(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")
    blood_bank_id: Optional[int] = None


class EmailRequest(BaseModel):
    email: EmailStr


class EmailOTPVerify(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")


class PasswordResetRequest(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6, pattern=r"^\d{6}$")
    new_password: str = Field(..., min_length=6, max_length=100)

# Blood Bank Schemas
class BloodBankResponse(BaseModel):
    id: int
    name: str
    city: str
    lat: float
    lng: float
    phone: str
    owner_user_id: Optional[int] = None
    icu_beds_total: int = 20
    icu_beds_available: int = 5
    oxygen_cylinders: int = 15
    ventilators_available: int = 4
    ambulances_available: int = 2

    class Config:
        from_attributes = True


class BloodBankResourceUpdate(BaseModel):
    icu_beds_total: Optional[int] = Field(None, ge=0)
    icu_beds_available: Optional[int] = Field(None, ge=0)
    oxygen_cylinders: Optional[int] = Field(None, ge=0)
    ventilators_available: Optional[int] = Field(None, ge=0)
    ambulances_available: Optional[int] = Field(None, ge=0)


class BloodBankCreate(BaseModel):
    name: str = Field(..., min_length=3, max_length=150)
    city: str = Field("Mumbai", min_length=2, max_length=100)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lng: float = Field(..., ge=-180.0, le=180.0)
    phone: str = Field(..., min_length=6, max_length=20)
    icu_beds_total: int = Field(20, ge=0)
    icu_beds_available: int = Field(5, ge=0)
    oxygen_cylinders: int = Field(15, ge=0)
    ventilators_available: int = Field(4, ge=0)
    ambulances_available: int = Field(2, ge=0)

# Inventory Schemas
class InventoryBase(BaseModel):
    blood_group: str = Field(..., pattern=r"^(A|B|AB|O)[+-]$", description="Valid blood group: A+, A-, B+, B-, AB+, AB-, O+, O-")
    units: int = Field(..., ge=0, le=5000, description="Units in stock (must be non-negative)")

class InventoryCreate(InventoryBase):
    pass

class InventoryUpdate(BaseModel):
    units: int = Field(..., ge=0, le=5000, description="Updated stock units (must be non-negative)")

class InventoryResponse(InventoryBase):
    id: int
    blood_bank_id: int
    updated_at: datetime

    class Config:
        from_attributes = True

# SOS Request Schemas
class SOSCreate(BaseModel):
    blood_group: str = Field(..., pattern=r"^(A|B|AB|O)[+-]$", description="Requested blood group: A+, A-, B+, B-, AB+, AB-, O+, O-")
    units_needed: int = Field(..., ge=1, le=50, description="Units required (must be between 1 and 50)")
    lat: float = Field(..., ge=-90.0, le=90.0, description="Latitude between -90 and 90")
    lng: float = Field(..., ge=-180.0, le=180.0, description="Longitude between -180 and 180")
    urgency: Optional[str] = Field("medium", pattern=r"^(low|medium|high)$", description="Urgency: low, medium, or high")
    icu_beds_needed: int = Field(0, ge=0, le=10, description="Optional ICU beds needed")
    oxygen_cylinders_needed: int = Field(0, ge=0, le=20, description="Optional oxygen cylinders needed")
    ventilator_needed: bool = False
    ambulance_needed: bool = False

class SOSStatusUpdate(BaseModel):
    status: str = Field(..., pattern=r"^(raised|matched|fulfilled)$", description="Status must be raised, matched, or fulfilled")

class SOSResponse(BaseModel):
    id: int
    citizen_id: int
    blood_group: str
    units_needed: int
    lat: float
    lng: float
    urgency: str
    status: str
    matched_bank_id: Optional[int] = None
    icu_beds_needed: int = 0
    oxygen_cylinders_needed: int = 0
    ventilator_needed: bool = False
    ambulance_needed: bool = False
    created_at: datetime
    matched_bank: Optional[BloodBankResponse] = None

    class Config:
        from_attributes = True
