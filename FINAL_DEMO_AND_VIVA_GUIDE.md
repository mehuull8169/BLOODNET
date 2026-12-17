# Final Presentation Demo Script & Viva Guide

## 1. Pre-Presentation Checklist (Do 15 Minutes Before)
1. **Start Backend** (Terminal 1):
   ```powershell
   cd "c:\Users\Mehul\Downloads\OJT BLOOD\backend"
   .\venv\Scripts\Activate.ps1
   python seed.py
   uvicorn app.main:app --port 8000
   ```
2. **Start Frontend** (Terminal 2):
   ```powershell
   cd "c:\Users\Mehul\Downloads\OJT BLOOD\frontend"
   npm run dev
   ```
3. **Run Tests Live if Asked** (Terminal 3):
   ```powershell
   cd "c:\Users\Mehul\Downloads\OJT BLOOD\backend"
   .\venv\Scripts\python.exe -m pytest tests/ -v
   ```
   *(All **36 tests** run in-memory and never touch `app.db`.)*

---

## 2. 5-Minute Live Demo Flow
1. **Login Page (`http://localhost:5173/login`)**:
   - Point out 2FA Email OTP option, Dark/Light mode toggle, and click **Quick Demo Fill → Citizen** (`citizen@demo.com` / `demo123`), then Sign In.
2. **Find Blood & Resources (`/search`)**:
   - Select blood group `A+` (or `O-`). Show the **Smart Score %** and explain: `0.40 Compatibility + 0.30 Proximity + 0.20 Freshness + 0.10 Stock`.
   - Click **Compatibility Matrix** to show clinical ABO/Rh rules.
   - Toggle **Map** view to show Leaflet OpenStreetMap pins and Google Maps **Route** button.
3. **Raise SOS & E-Pass (`/sos`)**:
   - Submit an SOS request for `2 units` of `A+` (`High` urgency).
   - Show it immediately transitions to **Matched** (e.g., KEM Hospital Blood Bank) and has **Live Auto-Sync** (plus **Retry Smart Match** & **Cancel SOS** controls).
   - Click **Emergency E-Pass** to show the printable QR verification slip and click **Copy Token** (`EMG-2026-MUM-001`).
4. **Donors & Camps (`/community`)**:
   - Show Mumbai donation camps + Voluntary Donor registration with 90-day clinical cooldown check.
5. **Blood Bank Portal (`/stock`)**:
   - Logout → Click **Quick Demo Fill → Blood Bank** (`bank@demo.com`).
   - Point out the **Critical Hospital Dispatch Alert** banner + click **Sound Emergency Alert** (Web Audio API chime).
   - Paste or click **Verify Pass** in the **Emergency E-Pass Counter Verification** card to authenticate the patient's pass token against the DB before releasing units.
   - Adjust **ICU Beds / O₂ Cylinders** (`+`/`-`) and show it persists to the database.
   - Click **Mark as Fulfilled** on the incoming SOS → show stock deducts atomically (`-2 units`).
   - Optionally open **Donors & Camps** and click **+ Organize New Blood Camp** to publish a camp live.
6. **Admin Portal (`/admin`)**:
   - Logout → Click **Quick Demo Fill → Admin** (`admin@demo.com`).
   - Show live analytics, hospital capacity bars, **Citywide Emergency SOS Dispatch Monitor** table, **+ Add Blood Bank Facility**, officer provisioning dropdown, and **Export Audit Report (.CSV)**.

---

## 3. Likely Viva Questions & Crisp Answers
- **Q: Why use a weighted formula instead of sorting only by distance?**
  - *A:* The closest bank might have stale stock or only a partially compatible type (e.g., `O-` instead of `A+`) with 1 unit left. Our composite score balances clinical compatibility (40%), proximity (30%), data freshness (20%), and stock depth (10%).
- **Q: How do you prevent double-fulfillment or negative stock?**
  - *A:* `PATCH /sos/{id}/status` enforces a strict state machine (`matched → fulfilled` only once) inside an atomic SQLAlchemy transaction (`db.commit()` / `db.rollback()`), verifying sufficient units before deducting.
- **Q: Can anyone register as a Blood Bank or Admin?**
  - *A:* No. `POST /auth/register` strictly rejects `admin` and `blood_bank` roles (`400 Bad Request`). Blood bank officers can only be created by an authenticated Admin via `POST /auth/provision-blood-bank`.
- **Q: How do you test without corrupting demo data?**
  - *A:* `backend/tests/conftest.py` overrides `get_db` with an isolated in-memory SQLite database (`sqlite:///:memory:`), leaving `backend/app.db` untouched.
- **Q: Can this run on MySQL / in production?**
  - *A:* Yes. Changing `DATABASE_URL` in `backend/.env` to `mysql+pymysql://...` switches the ORM without changing any application code, and `docker-compose.yml` packages both services for containerized deployment.
