import sys
from pathlib import Path

# Ensure backend root directory is in sys.path for clean router imports
backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from app.database import engine, Base
from app import models
from routers import auth, inventory, search, sos, camps


def _ensure_user_columns():
    """Add new auth security columns & emergency resources to existing SQLite database if missing."""
    inspector = inspect(engine)
    table_names = inspector.get_table_names()

    with engine.begin() as conn:
        if "users" in table_names:
            user_cols = {col["name"] for col in inspector.get_columns("users")}
            user_migrations = {
                "is_verified": "ALTER TABLE users ADD COLUMN is_verified BOOLEAN NOT NULL DEFAULT 0",
                "failed_login_attempts": "ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER NOT NULL DEFAULT 0",
                "locked_until": "ALTER TABLE users ADD COLUMN locked_until DATETIME",
                "is_donor": "ALTER TABLE users ADD COLUMN is_donor BOOLEAN NOT NULL DEFAULT 0",
                "blood_group": "ALTER TABLE users ADD COLUMN blood_group VARCHAR(10)",
                "city": "ALTER TABLE users ADD COLUMN city VARCHAR(100) DEFAULT 'Mumbai'",
                "last_donation_date": "ALTER TABLE users ADD COLUMN last_donation_date DATETIME",
                "phone": "ALTER TABLE users ADD COLUMN phone VARCHAR(20)",
            }
            for col_name, ddl in user_migrations.items():
                if col_name not in user_cols:
                    conn.execute(text(ddl))

            # Ensure all pre-existing demo accounts (bank@demo.com, admin@demo.com) are verified
            conn.execute(text("UPDATE users SET is_verified = 1 WHERE email IN ('bank@demo.com', 'admin@demo.com', 'citizen@demo.com')"))

        if "blood_banks" in table_names:
            bank_cols = {col["name"] for col in inspector.get_columns("blood_banks")}
            bank_migrations = {
                "icu_beds_total": "ALTER TABLE blood_banks ADD COLUMN icu_beds_total INTEGER NOT NULL DEFAULT 20",
                "icu_beds_available": "ALTER TABLE blood_banks ADD COLUMN icu_beds_available INTEGER NOT NULL DEFAULT 5",
                "oxygen_cylinders": "ALTER TABLE blood_banks ADD COLUMN oxygen_cylinders INTEGER NOT NULL DEFAULT 15",
                "ventilators_available": "ALTER TABLE blood_banks ADD COLUMN ventilators_available INTEGER NOT NULL DEFAULT 4",
                "ambulances_available": "ALTER TABLE blood_banks ADD COLUMN ambulances_available INTEGER NOT NULL DEFAULT 2",
            }
            for col_name, ddl in bank_migrations.items():
                if col_name not in bank_cols:
                    conn.execute(text(ddl))

        if "sos_requests" in table_names:
            sos_cols = {col["name"] for col in inspector.get_columns("sos_requests")}
            sos_migrations = {
                "icu_beds_needed": "ALTER TABLE sos_requests ADD COLUMN icu_beds_needed INTEGER NOT NULL DEFAULT 0",
                "oxygen_cylinders_needed": "ALTER TABLE sos_requests ADD COLUMN oxygen_cylinders_needed INTEGER NOT NULL DEFAULT 0",
                "ventilator_needed": "ALTER TABLE sos_requests ADD COLUMN ventilator_needed BOOLEAN NOT NULL DEFAULT 0",
                "ambulance_needed": "ALTER TABLE sos_requests ADD COLUMN ambulance_needed BOOLEAN NOT NULL DEFAULT 0",
            }
            for col_name, ddl in sos_migrations.items():
                if col_name not in sos_cols:
                    conn.execute(text(ddl))


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create all database tables on application startup
    Base.metadata.create_all(bind=engine)
    _ensure_user_columns()
    yield

# Initialize FastAPI application
app = FastAPI(
    title="Real-Time Blood & Emergency Medical Resource Availability Network",
    description="Backend API for real-time blood availability, smart scoring matching, and SOS coordination.",
    version="1.0.0",
    lifespan=lifespan
)

# Configure CORS for React Vite frontend (dev & Docker)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost",
        "http://127.0.0.1",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API Routers
app.include_router(auth.router)
app.include_router(inventory.router)
app.include_router(search.router)
app.include_router(sos.router)
app.include_router(camps.router)

@app.get("/")
def root():
    return {
        "status": "online",
        "project": "Real-Time Blood & Emergency Medical Resource Availability Network",
        "docs_url": "/docs"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}
