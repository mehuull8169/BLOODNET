# Real-Time Blood & Emergency Medical Resource Availability Network (BloodNet)

A full-stack, real-time emergency healthcare coordination platform connecting blood seekers, hospitals, blood banks, and voluntary donors across Greater Mumbai. The system automates real-time blood and critical-care resource tracking, ranks facilities using a multi-factor smart matching engine, coordinates end-to-end SOS dispatches (`Raised` → `Matched` → `Fulfilled`), generates QR-verifiable Emergency Allocation E-Passes, and exports citywide health audit reports.

---

## 🌟 Key Features

1. **Role-Based Access Control (RBAC) & Production Security:**
   - **Citizen:** Search blood & ICU/O₂/ventilator/ambulance availability, inspect Leaflet GIS maps & Google Maps driving directions, raise instant SOS requests, download/print Emergency Allocation E-Passes, join the voluntary donor network (90-day clinical cooldown), and register for blood camps.
   - **Blood Bank Officer:** Update live stock across all 8 blood groups (`A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`), persist ICU beds, O₂ cylinders, ventilators, and ambulances in real time, receive audio emergency alerts, and atomically fulfill matched SOS requests.
   - **Administrator:** Monitor citywide analytics, provision verified blood bank officers to facilities, and export 1-click `.CSV` municipal healthcare audit reports.
   - **Security Hardening:** Bcrypt password hashing, JWT bearer auth with token revocation (`/auth/logout`), 6-digit SMTP 2FA OTP & password reset, and 5-attempt / 15-minute brute-force lockout (`423 Locked`).

2. **Smart Matching & Clinical Compatibility Engine:**
   - Evaluates all blood banks with compatible stock within a configurable radius (default 25 km).
   - Composite ranking formula:
     $$\text{Score} = 0.40 \times \text{Compatibility} + 0.30 \times \text{Proximity} + 0.20 \times \text{Freshness} + 0.10 \times \text{Stock Level}$$
   - Includes full ABO/Rh donor-recipient compatibility matrix, antigen/antibody profiles, and interactive Leaflet OpenStreetMap visualization.

3. **SOS Emergency Workflow, E-Pass & Cold-Chain Telemetry:**
   - **Raised:** Citizen submits urgency, units, and GPS coordinates.
   - **Matched:** Engine assigns the highest-scoring compatible blood bank within 25 km (or allows community donor broadcast alerts).
   - **Fulfilled:** Blood bank officer atomically deducts stock with SQLAlchemy transaction rollback protection.
   - **Emergency E-Pass & Transit Radar:** Printable/PDF triage slip with QR verification token and live 3.7°C cold-chain transit telemetry display.

4. **Dual Database & Docker Support:**
   - Runs out-of-the-box on SQLite (`sqlite:///./app.db`) for zero-setup demos, or MySQL (`mysql+pymysql://...`) via `.env`.
   - Includes Dockerfiles and `docker-compose.yml` for one-command containerized deployment.

---

## 📁 Project Folder Structure

```text
OJT BLOOD/
├── backend/
│   ├── app/
│   │   ├── auth.py              # Bcrypt hashing, JWT issuance, JTI revocation & RBAC
│   │   ├── database.py          # SQLAlchemy engine, session maker, get_db
│   │   ├── main.py              # FastAPI app, CORS, auto-migrations, /health
│   │   ├── matching.py          # Haversine distance, ABO/Rh compatibility & scoring
│   │   ├── models.py            # User, OTPCode, RevokedToken, BloodBank, Inventory, SOSRequest, DonationCamp
│   │   └── schemas.py           # Pydantic v2 validation schemas
│   ├── routers/
│   │   ├── auth.py              # /auth/* (register, login, 2FA OTP, reset, logout, provision)
│   │   ├── inventory.py         # /inventory & /inventory/resources (GET/POST/PUT)
│   │   ├── search.py            # /search & /search/compatibility-matrix
│   │   ├── sos.py               # /sos, /sos/mine, /sos/bank, /sos/verify-pass, /retry-match, /status, DELETE
│   │   └── camps.py             # /donors/*, /camps (GET/POST/register), /admin/*, /notifications/live
│   ├── tests/
│   │   ├── conftest.py                  # Isolated in-memory SQLite fixture (app.db preserved)
│   │   ├── test_auth_security.py        # 2FA OTP, lockout, token revocation & RBAC tests
│   │   ├── test_community_and_admin.py  # Resources, donors, camps, admin analytics & CSV export tests
│   │   ├── test_inventory_security.py   # Stock validation & cross-bank isolation tests
│   │   ├── test_matching.py             # Composite scoring & Haversine distance tests
│   │   └── test_sos_lifecycle.py        # SOS assignment, state machine & atomic deduction tests
│   ├── Dockerfile
│   ├── requirements.txt
│   └── seed.py                  # Seeds 14 Mumbai hospitals, 8-group stock & demo users
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── MapView.jsx      # Interactive Leaflet OpenStreetMap GIS pins & popups
│   │   │   └── Navbar.jsx       # Role-based navigation, live alerts bell & dark/light toggle
│   │   ├── pages/
│   │   │   ├── Admin.jsx        # Citywide analytics, officer provisioning & CSV audit export
│   │   │   ├── Auth.jsx         # Login, 2FA OTP, Register, Password Reset & Quick Demo Fill
│   │   │   ├── Community.jsx    # Voluntary donor eligibility (90-day cooldown) & blood camps
│   │   │   ├── Search.jsx       # Blood/ICU/O₂ search cards, map toggle & compatibility modal
│   │   │   ├── SOS.jsx          # Raise SOS, 3-step live tracker, Google Maps route & E-Pass modal
│   │   │   └── Stock.jsx        # 8-group inventory editor, live ICU/O₂/Vent/Ambulance controls & SOS fulfillment
│   │   ├── api.js               # Fetch API wrapper with JWT Bearer injection
│   │   └── App.jsx              # React Router & ProtectedRoute guards
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── docker-compose.yml
├── build_review3_pptx.py
└── README.md
```

---

## 🚀 Setup & Execution Guide

### Option A: Local Development (Recommended for Live Demo)

#### 1. Backend Setup
```powershell
cd backend
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload --port 8000
```
- API Base URL: `http://localhost:8000`
- Interactive Swagger Docs: `http://localhost:8000/docs`

#### 2. Run Automated Test Suite (36 Tests)
Tests run against an **isolated in-memory SQLite database** and never alter `app.db`:
```powershell
cd backend
.\venv\Scripts\python.exe -m pytest tests/ -v
```

#### 3. Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
- Web Application URL: `http://localhost:5173`

### Option B: Docker Compose (Containerized Production Stack)
```powershell
docker compose up --build
```
- Frontend (Nginx): `http://localhost:5173`
- Backend (FastAPI): `http://localhost:8000`

---

## 🔑 Demo Credentials

| Role | Email | Password | Description |
| :--- | :--- | :--- | :--- |
| **Citizen** | `citizen@demo.com` | `demo123` | Searches blood/ICU/O₂, detects GPS, raises SOS, downloads E-Pass |
| **Blood Bank** | `bank@demo.com` | `demo123` | Owns KEM Hospital Blood Bank, edits stock & resources, fulfills SOS |
| **Admin** | `admin@demo.com` | `demo123` | System Administrator, provisions officers, exports CSV audit |

*(Quick Demo Fill buttons are available on the Sign In page. When 2FA OTP is enabled on `@demo.com` accounts, the demo OTP code is `123456`.)*
