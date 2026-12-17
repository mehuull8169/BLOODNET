import sys
from pathlib import Path
from datetime import datetime, timedelta
import random

# Ensure app package is importable
backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.database import engine, SessionLocal, Base
from app.models import User, BloodBank, Inventory, SOSRequest
from app.auth import get_password_hash

BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]

MUMBAI_BANKS = [
    {
        "name": "KEM Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 18.9984,
        "lng": 72.8428,
        "phone": "+91-22-2410-7000",
        "is_demo_owner": True,
    },
    {
        "name": "Tata Memorial Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 19.0048,
        "lng": 72.8432,
        "phone": "+91-22-2417-7000",
        "is_demo_owner": False,
    },
    {
        "name": "Lilavati Hospital & Research Centre Blood Bank",
        "city": "Mumbai",
        "lat": 19.0518,
        "lng": 72.8290,
        "phone": "+91-22-2675-1000",
        "is_demo_owner": False,
    },
    {
        "name": "P. D. Hinduja Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 19.0330,
        "lng": 72.8384,
        "phone": "+91-22-2445-1515",
        "is_demo_owner": False,
    },
    {
        "name": "Bombay Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 18.9401,
        "lng": 72.8282,
        "phone": "+91-22-2206-7676",
        "is_demo_owner": False,
    },
    {
        "name": "Nanavati Max Super Speciality Hospital",
        "city": "Mumbai",
        "lat": 19.0968,
        "lng": 72.8415,
        "phone": "+91-22-2626-7500",
        "is_demo_owner": False,
    },
    {
        "name": "Kokilaben Dhirubhai Ambani Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 19.1314,
        "lng": 72.8255,
        "phone": "+91-22-4269-6969",
        "is_demo_owner": False,
    },
    {
        "name": "Fortis Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 19.1678,
        "lng": 72.9332,
        "phone": "+91-22-4365-4365",
        "is_demo_owner": False,
    },
    {
        "name": "Dr. L H Hiranandani Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 19.1197,
        "lng": 72.9056,
        "phone": "+91-22-2576-3300",
        "is_demo_owner": False,
    },
    {
        "name": "Saifee Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 18.9538,
        "lng": 72.8189,
        "phone": "+91-22-6757-0111",
        "is_demo_owner": False,
    },
    {
        "name": "Holy Family Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 19.0563,
        "lng": 72.8284,
        "phone": "+91-22-6267-0555",
        "is_demo_owner": False,
    },
    {
        "name": "Sion Hospital (LTMMC) Blood Bank",
        "city": "Mumbai",
        "lat": 19.0368,
        "lng": 72.8601,
        "phone": "+91-22-2407-6381",
        "is_demo_owner": False,
    },
    {
        "name": "Rajawadi Municipal Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 19.0760,
        "lng": 72.9100,
        "phone": "+91-22-2511-5066",
        "is_demo_owner": False,
    },
    {
        "name": "Cooper Hospital Blood Bank",
        "city": "Mumbai",
        "lat": 19.1084,
        "lng": 72.8360,
        "phone": "+91-22-2620-7254",
        "is_demo_owner": False,
    }
]

def seed():
    print("Creating all tables if not exist...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # Clear existing seed data cleanly
        print("Clearing previous records for clean seed...")
        db.query(SOSRequest).delete()
        db.query(Inventory).delete()
        db.query(BloodBank).delete()
        db.query(User).delete()
        db.commit()

        # 1. Create Demo Users with password 'demo123'
        hashed_password = get_password_hash("demo123")
        print("Creating demo users (password: demo123)...")

        admin_user = User(
            name="System Administrator",
            email="admin@demo.com",
            password_hash=hashed_password,
            role="admin",
            is_verified=True
        )
        bank_user = User(
            name="KEM Blood Bank Officer",
            email="bank@demo.com",
            password_hash=hashed_password,
            role="blood_bank",
            is_verified=True
        )
        citizen_user = User(
            name="Amit Sharma",
            email="citizen@demo.com",
            password_hash=hashed_password,
            role="citizen",
            is_verified=True
        )

        db.add_all([admin_user, bank_user, citizen_user])
        db.commit()
        db.refresh(bank_user)

        # 2. Create Blood Banks around Mumbai
        print(f"Creating {len(MUMBAI_BANKS)} blood banks around Mumbai...")
        now = datetime.utcnow()
        random.seed(42)  # Deterministic seed for reproducible testing

        for bank_data in MUMBAI_BANKS:
            bank = BloodBank(
                name=bank_data["name"],
                city=bank_data["city"],
                lat=bank_data["lat"],
                lng=bank_data["lng"],
                phone=bank_data["phone"],
                owner_user_id=bank_user.id if bank_data["is_demo_owner"] else None
            )
            db.add(bank)
            db.commit()
            db.refresh(bank)

            # 3. Create stock for all 8 blood groups with varied units and updated_at
            for bg in BLOOD_GROUPS:
                # Varied realistic stock units
                if bg in ["AB-", "O-"]:
                    units = random.randint(1, 6)   # Rare groups have lower stock
                elif bg in ["O+", "B+"]:
                    units = random.randint(8, 25)  # Common groups have higher stock
                else:
                    units = random.randint(4, 18)

                # Varied update timestamps within the last 40 hours
                hours_ago = random.randint(1, 40)
                updated_timestamp = now - timedelta(hours=hours_ago, minutes=random.randint(0, 59))

                inv = Inventory(
                    blood_bank_id=bank.id,
                    blood_group=bg,
                    units=units,
                    updated_at=updated_timestamp
                )
                db.add(inv)

            db.commit()

        total_users = db.query(User).count()
        total_banks = db.query(BloodBank).count()
        total_inventory = db.query(Inventory).count()

        print("\n--- SEED COMPLETE ---")
        print(f"Users created       : {total_users}")
        print(f"Blood banks created : {total_banks}")
        print(f"Stock records       : {total_inventory} (all 8 groups per bank)")
        print("\nDemo Credentials:")
        print("  - Admin      : admin@demo.com   / demo123 (Role: admin)")
        print("  - Blood Bank : bank@demo.com    / demo123 (Role: blood_bank, owns KEM Hospital Blood Bank)")
        print("  - Citizen    : citizen@demo.com / demo123 (Role: citizen)")

    except Exception as e:
        db.rollback()
        print(f"Error during seeding: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    seed()
