import sys
from pathlib import Path
from datetime import datetime

backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.database import Base, get_db
from app.main import app
from app.models import User, BloodBank, Inventory, SOSRequest
from app.auth import get_password_hash

# Use isolated in-memory SQLite database for test suite (never touches app.db!)
TEST_DATABASE_URL = "sqlite:///:memory:"

engine_test = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)

@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=engine_test)
    yield
    Base.metadata.drop_all(bind=engine_test)

@pytest.fixture
def db_session():
    connection = engine_test.connect()
    transaction = connection.begin()
    session = TestingSessionLocal(bind=connection)

    yield session

    session.close()
    transaction.rollback()
    connection.close()

@pytest.fixture
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

@pytest.fixture
def seed_data(db_session):
    hashed_pwd = get_password_hash("demo123")

    # 1. Users
    admin = User(name="Test Admin", email="admin@test.com", password_hash=hashed_pwd, role="admin", is_verified=True)
    bank_officer_a = User(name="Officer A", email="bank_a@test.com", password_hash=hashed_pwd, role="blood_bank", is_verified=True)
    bank_officer_b = User(name="Officer B", email="bank_b@test.com", password_hash=hashed_pwd, role="blood_bank", is_verified=True)
    citizen = User(name="Test Citizen", email="citizen@test.com", password_hash=hashed_pwd, role="citizen", is_verified=True)

    db_session.add_all([admin, bank_officer_a, bank_officer_b, citizen])
    db_session.commit()

    # 2. Blood Banks (Mumbai coords: KEM ~18.9984, 72.8428; Nanavati ~19.0968, 72.8415)
    bank_a = BloodBank(
        name="Bank A Hospital",
        city="Mumbai",
        lat=18.9984,
        lng=72.8428,
        phone="+91-22-1111-2222",
        owner_user_id=bank_officer_a.id
    )
    bank_b = BloodBank(
        name="Bank B Hospital",
        city="Mumbai",
        lat=19.0968,
        lng=72.8415,
        phone="+91-22-3333-4444",
        owner_user_id=bank_officer_b.id
    )
    bank_unassigned = BloodBank(
        name="Unassigned Hospital",
        city="Mumbai",
        lat=19.0518,
        lng=72.8290,
        phone="+91-22-5555-6666",
        owner_user_id=None
    )

    db_session.add_all([bank_a, bank_b, bank_unassigned])
    db_session.commit()

    # 3. Inventory
    # Bank A has 10 units of A+, 2 units of O-
    inv_a1 = Inventory(blood_bank_id=bank_a.id, blood_group="A+", units=10, updated_at=datetime.utcnow())
    inv_a2 = Inventory(blood_bank_id=bank_a.id, blood_group="O-", units=2, updated_at=datetime.utcnow())

    # Bank B has 5 units of A+, 15 units of B+
    inv_b1 = Inventory(blood_bank_id=bank_b.id, blood_group="A+", units=5, updated_at=datetime.utcnow())
    inv_b2 = Inventory(blood_bank_id=bank_b.id, blood_group="B+", units=15, updated_at=datetime.utcnow())

    db_session.add_all([inv_a1, inv_a2, inv_b1, inv_b2])
    db_session.commit()

    return {
        "admin": admin,
        "bank_officer_a": bank_officer_a,
        "bank_officer_b": bank_officer_b,
        "citizen": citizen,
        "bank_a": bank_a,
        "bank_b": bank_b,
        "bank_unassigned": bank_unassigned,
        "inv_a1": inv_a1,
        "inv_a2": inv_a2,
        "inv_b1": inv_b1,
        "inv_b2": inv_b2,
    }
