import csv
import io
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, DonationCamp, SOSRequest, BloodBank, Inventory
from app.schemas import BloodBankResponse, BloodBankCreate
from app.auth import get_current_user, role_required

router = APIRouter(tags=["Community & Camps"])

# Schemas
class DonorProfileUpdate(BaseModel):
    is_donor: bool
    blood_group: str = Field(..., pattern=r"^(A|B|AB|O)[+-]$")
    phone: Optional[str] = None
    city: Optional[str] = "Mumbai"
    last_donation_date: Optional[datetime] = None

class DonorResponse(BaseModel):
    id: int
    name: str
    blood_group: Optional[str] = None
    city: Optional[str] = None
    is_donor: bool
    is_eligible: bool = True

class CampCreate(BaseModel):
    title: str = Field(..., min_length=3)
    organizer: str
    venue: str
    city: str = "Mumbai"
    date_str: str
    time_str: str
    contact_phone: str
    target_units: int = 100

class CampResponse(CampCreate):
    id: int
    registered_donors_count: int
    created_at: datetime

    class Config:
        from_attributes = True

class AdminStatsResponse(BaseModel):
    total_citizens: int
    total_donors: int
    total_blood_banks: int
    total_sos_requests: int
    fulfilled_sos_requests: int
    active_sos_requests: int
    total_blood_units: int
    total_icu_beds: int
    total_icu_beds_capacity: int
    total_oxygen_cylinders: int
    total_ventilators: int
    total_ambulances: int


# --- DONOR PROFILE ENDPOINTS ---
@router.get("/donors/me")
def get_donor_profile(current_user: User = Depends(get_current_user)):
    eligible = True
    days_remaining = 0
    if current_user.last_donation_date:
        days_passed = (datetime.utcnow() - current_user.last_donation_date).days
        if days_passed < 90:
            eligible = False
            days_remaining = 90 - days_passed

    return {
        "id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "is_donor": current_user.is_donor,
        "blood_group": current_user.blood_group,
        "city": current_user.city or "Mumbai",
        "phone": current_user.phone,
        "last_donation_date": current_user.last_donation_date,
        "is_eligible": eligible,
        "days_remaining_cooldown": days_remaining,
    }

@router.put("/donors/me")
def update_donor_profile(data: DonorProfileUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    current_user.is_donor = data.is_donor
    current_user.blood_group = data.blood_group
    if data.phone:
        current_user.phone = data.phone
    if data.city:
        current_user.city = data.city
    if data.last_donation_date:
        current_user.last_donation_date = data.last_donation_date

    db.commit()
    db.refresh(current_user)
    return {"message": "Donor profile updated successfully!", "is_donor": current_user.is_donor}

@router.get("/donors/nearby", response_model=List[DonorResponse])
def get_nearby_donors(blood_group: Optional[str] = None, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing_count = db.query(User).filter(User.is_donor == True).count()
    if existing_count == 0:
        # Seed realistic verified voluntary community donors across Mumbai
        seed_donors = [
            User(name="Aarav Sharma", email="aarav.donor@mumbai.org", password_hash="dummy", role="citizen", is_verified=True, is_donor=True, blood_group="O-", city="Dadar, Mumbai"),
            User(name="Pooja Mehta", email="pooja.mehta@mumbai.org", password_hash="dummy", role="citizen", is_verified=True, is_donor=True, blood_group="A+", city="Bandra, Mumbai"),
            User(name="Rohan Varma", email="rohan.v@mumbai.org", password_hash="dummy", role="citizen", is_verified=True, is_donor=True, blood_group="B+", city="Andheri West, Mumbai"),
            User(name="Neha Kulkarni", email="neha.k@mumbai.org", password_hash="dummy", role="citizen", is_verified=True, is_donor=True, blood_group="AB-", city="Vile Parle, Mumbai"),
            User(name="Vikram Patil", email="vikram.p@mumbai.org", password_hash="dummy", role="citizen", is_verified=True, is_donor=True, blood_group="O+", city="Sion, Mumbai"),
            User(name="Sneha Iyer", email="sneha.i@mumbai.org", password_hash="dummy", role="citizen", is_verified=True, is_donor=True, blood_group="A-", city="Goregaon, Mumbai"),
            User(name="Karan Desai", email="karan.d@mumbai.org", password_hash="dummy", role="citizen", is_verified=True, is_donor=True, blood_group="B-", city="Chembur, Mumbai"),
            User(name="Ananya Joshi", email="ananya.j@mumbai.org", password_hash="dummy", role="citizen", is_verified=True, is_donor=True, blood_group="AB+", city="Borivali, Mumbai"),
        ]
        db.add_all(seed_donors)
        db.commit()

    query = db.query(User).filter(User.is_donor == True)
    if blood_group:
        query = query.filter(User.blood_group == blood_group.strip().upper())
    users = query.limit(20).all()

    results = []
    for u in users:
        eligible = True
        if u.last_donation_date and (datetime.utcnow() - u.last_donation_date).days < 90:
            eligible = False
        results.append(DonorResponse(
            id=u.id,
            name=u.name,
            blood_group=u.blood_group,
            city=u.city or "Mumbai",
            is_donor=u.is_donor,
            is_eligible=eligible
        ))
    return results


# --- BLOOD CAMPS ENDPOINTS ---
@router.get("/camps", response_model=List[CampResponse])
def get_all_camps(db: Session = Depends(get_db)):
    camps = db.query(DonationCamp).order_by(DonationCamp.id.desc()).all()
    if not camps:
        # Seed initial realistic camps if empty
        seed_camps = [
            DonationCamp(
                title="SVKM Mega Blood Donation Drive 2026",
                organizer="DJSCE Rotaract & Lion's Club",
                venue="DJ Sanghvi College Quadrangle, Vile Parle West",
                city="Mumbai",
                date_str="Saturday, Dec 5, 2026",
                time_str="9:00 AM - 5:00 PM",
                contact_phone="+91-22-4233-5000",
                target_units=300,
                registered_donors_count=142
            ),
            DonationCamp(
                title="Dadar Community Health & Blood Drive",
                organizer="Tata Memorial Hospital & Red Cross",
                venue="Shivaji Park Gymkhana Grounds, Dadar",
                city="Mumbai",
                date_str="Sunday, Dec 13, 2026",
                time_str="8:30 AM - 4:00 PM",
                contact_phone="+91-22-2417-7000",
                target_units=250,
                registered_donors_count=98
            ),
            DonationCamp(
                title="Bandra Hope & Life Donation Drive",
                organizer="Lilavati Medical Trust & NGO BloodLife",
                venue="Bandra Reclamation Promenade",
                city="Mumbai",
                date_str="Sunday, Dec 20, 2026",
                time_str="10:00 AM - 6:00 PM",
                contact_phone="+91-22-2675-1000",
                target_units=200,
                registered_donors_count=65
            )
        ]
        db.add_all(seed_camps)
        db.commit()
        camps = db.query(DonationCamp).all()

    return camps

@router.post("/camps", response_model=CampResponse, status_code=status.HTTP_201_CREATED)
def create_donation_camp(
    camp_data: CampCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required("blood_bank"))
):
    """Publish a new blood donation camp (Blood Bank Officer or Admin)."""
    new_camp = DonationCamp(
        title=camp_data.title.strip(),
        organizer=camp_data.organizer.strip(),
        venue=camp_data.venue.strip(),
        city=camp_data.city.strip() or "Mumbai",
        date_str=camp_data.date_str.strip(),
        time_str=camp_data.time_str.strip(),
        contact_phone=camp_data.contact_phone.strip(),
        target_units=max(10, camp_data.target_units),
        registered_donors_count=0,
        created_at=datetime.utcnow(),
    )
    db.add(new_camp)
    db.commit()
    db.refresh(new_camp)
    return new_camp


@router.post("/camps/{camp_id}/register")
def register_for_camp(camp_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    camp = db.query(DonationCamp).filter(DonationCamp.id == camp_id).first()
    if not camp:
        raise HTTPException(status_code=404, detail="Camp not found")
    camp.registered_donors_count += 1
    db.commit()
    return {"message": f"Successfully registered for '{camp.title}'!", "registered_count": camp.registered_donors_count}


# --- ADMIN OVERVIEW & ANALYTICS ---
@router.get("/admin/analytics", response_model=AdminStatsResponse)
def get_admin_analytics(db: Session = Depends(get_db), admin_user: User = Depends(role_required("admin"))):
    total_citizens = db.query(User).filter(User.role == "citizen").count()
    total_donors = db.query(User).filter(User.is_donor == True).count()
    total_blood_banks = db.query(BloodBank).count()
    total_sos = db.query(SOSRequest).count()
    fulfilled_sos = db.query(SOSRequest).filter(SOSRequest.status == "fulfilled").count()
    active_sos = db.query(SOSRequest).filter(SOSRequest.status != "fulfilled").count()

    banks = db.query(BloodBank).all()
    total_icu = sum(getattr(b, "icu_beds_available", 0) for b in banks)
    total_icu_capacity = sum(getattr(b, "icu_beds_total", 0) for b in banks)
    total_o2 = sum(getattr(b, "oxygen_cylinders", 0) for b in banks)
    total_ventilators = sum(getattr(b, "ventilators_available", 0) for b in banks)
    total_ambulances = sum(getattr(b, "ambulances_available", 0) for b in banks)

    inventory_rows = db.query(Inventory).all()
    total_units = sum(i.units for i in inventory_rows)

    return AdminStatsResponse(
        total_citizens=total_citizens,
        total_donors=total_donors,
        total_blood_banks=total_blood_banks,
        total_sos_requests=total_sos,
        fulfilled_sos_requests=fulfilled_sos,
        active_sos_requests=active_sos,
        total_blood_units=total_units,
        total_icu_beds=total_icu,
        total_icu_beds_capacity=total_icu_capacity,
        total_oxygen_cylinders=total_o2,
        total_ventilators=total_ventilators,
        total_ambulances=total_ambulances,
    )


@router.get("/admin/banks", response_model=List[BloodBankResponse])
def list_all_blood_banks(
    db: Session = Depends(get_db),
    admin_user: User = Depends(role_required("admin"))
):
    """Return all registered blood bank facilities for admin oversight and officer provisioning."""
    return db.query(BloodBank).order_by(BloodBank.id.asc()).all()


@router.post("/admin/banks", response_model=BloodBankResponse, status_code=status.HTTP_201_CREATED)
def create_blood_bank_facility(
    bank_data: BloodBankCreate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(role_required("admin"))
):
    """Admin-only endpoint to onboard a new hospital/blood bank with initialized 8-group inventory."""
    new_bank = BloodBank(
        name=bank_data.name.strip(),
        city=bank_data.city.strip() or "Mumbai",
        lat=bank_data.lat,
        lng=bank_data.lng,
        phone=bank_data.phone.strip(),
        icu_beds_total=max(bank_data.icu_beds_total, bank_data.icu_beds_available),
        icu_beds_available=bank_data.icu_beds_available,
        oxygen_cylinders=bank_data.oxygen_cylinders,
        ventilators_available=bank_data.ventilators_available,
        ambulances_available=bank_data.ambulances_available,
    )
    db.add(new_bank)
    db.commit()
    db.refresh(new_bank)

    now = datetime.utcnow()
    for bg in ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]:
        db.add(Inventory(blood_bank_id=new_bank.id, blood_group=bg, units=0, updated_at=now))
    db.commit()

    return new_bank


@router.get("/admin/sos")
def list_all_sos_dispatches(
    db: Session = Depends(get_db),
    admin_user: User = Depends(role_required("admin"))
):
    """Return citywide emergency SOS requests for admin live monitoring."""
    rows = db.query(SOSRequest).order_by(SOSRequest.id.desc()).limit(25).all()
    results = []
    for s in rows:
        citizen = db.query(User).filter(User.id == s.citizen_id).first()
        results.append({
            "id": s.id,
            "citizen_name": citizen.name if citizen else f"User #{s.citizen_id}",
            "blood_group": s.blood_group,
            "units_needed": s.units_needed,
            "urgency": s.urgency,
            "status": s.status,
            "matched_bank_name": s.matched_bank.name if s.matched_bank else "Unassigned",
            "icu_beds_needed": s.icu_beds_needed,
            "oxygen_cylinders_needed": s.oxygen_cylinders_needed,
            "ventilator_needed": s.ventilator_needed,
            "ambulance_needed": s.ambulance_needed,
            "created_at": s.created_at,
        })
    return results


@router.get("/notifications/live")
def get_live_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Return live emergency notifications derived from recent SOS requests and low-stock reservoirs."""
    alerts = []

    recent_sos = db.query(SOSRequest).order_by(SOSRequest.id.desc()).limit(3).all()
    for s in recent_sos:
        bank_name = s.matched_bank.name if s.matched_bank else "Searching nearby banks"
        status_label = s.status.upper()
        alerts.append({
            "id": f"sos-{s.id}",
            "title": f"SOS #{s.id}: {s.units_needed}u {s.blood_group} ({status_label})",
            "desc": f"Urgency: {s.urgency.upper()} • {bank_name}",
            "time": s.created_at.strftime("%b %d, %H:%M") if s.created_at else "Recent",
            "unread": s.status != "fulfilled",
        })

    low_stock = (
        db.query(Inventory, BloodBank)
        .join(BloodBank, Inventory.blood_bank_id == BloodBank.id)
        .filter(Inventory.units <= 2)
        .order_by(Inventory.units.asc())
        .limit(2)
        .all()
    )
    for inv, bank in low_stock:
        alerts.append({
            "id": f"stock-{inv.id}",
            "title": f"Low Reserve: {inv.blood_group} ({inv.units} units)",
            "desc": f"{bank.name} needs replenishment",
            "time": inv.updated_at.strftime("%b %d, %H:%M") if inv.updated_at else "Live",
            "unread": True,
        })

    if not alerts:
        alerts.append({
            "id": "sys-ok",
            "title": "All Network Reservoirs Nominal",
            "desc": "14 Mumbai blood banks online & synchronized",
            "time": "Live",
            "unread": False,
        })

    return alerts[:5]


@router.get("/admin/export-csv")
def export_citywide_audit_csv(
    db: Session = Depends(get_db),
    admin_user: User = Depends(role_required("admin"))
):
    """
    Export full real-time healthcare capacity audit report in CSV format for BMC/Health Dept analysis.
    """
    output = io.StringIO()
    writer = csv.writer(output)

    # Header section
    writer.writerow(["=== BLOODNET HEALTHCARE TELEMETRY AUDIT REPORT ==="])
    writer.writerow(["Generated At", datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S UTC")])
    writer.writerow(["Jurisdiction", "Greater Mumbai Region (BMC / DHS)"])
    writer.writerow([])

    # Table 1: Hospitals & Resources
    writer.writerow([
        "Facility ID", "Facility Name", "City", "Contact Phone", "Latitude", "Longitude",
        "ICU Beds Available", "ICU Beds Total", "Oxygen Cylinders", "Ventilators", "Ambulances",
        "Total Blood Stock (Units)"
    ])

    banks = db.query(BloodBank).all()
    for b in banks:
        stock_sum = db.query(Inventory).filter(Inventory.blood_bank_id == b.id).all()
        total_units = sum(i.units for i in stock_sum)
        writer.writerow([
            b.id, b.name, b.city, b.phone, b.lat, b.lng,
            getattr(b, "icu_beds_available", 0), getattr(b, "icu_beds_total", 0),
            getattr(b, "oxygen_cylinders", 0), getattr(b, "ventilators_available", 0),
            getattr(b, "ambulances_available", 0), total_units
        ])

    writer.writerow([])
    # Table 2: Emergency SOS Audit Logs
    writer.writerow(["=== EMERGENCY SOS DISPATCH LOGS ==="])
    writer.writerow(["SOS ID", "Citizen ID", "Blood Group", "Units Needed", "Urgency", "Status", "Matched Bank ID", "Created At"])

    sos_logs = db.query(SOSRequest).order_by(SOSRequest.id.desc()).all()
    for s in sos_logs:
        writer.writerow([
            s.id, s.citizen_id, s.blood_group, s.units_needed, s.urgency, s.status,
            s.matched_bank_id or "Unassigned", s.created_at.strftime("%Y-%m-%d %H:%M:%S") if s.created_at else ""
        ])

    csv_content = output.getvalue()
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=bloodnet_mumbai_health_audit.csv"}
    )
