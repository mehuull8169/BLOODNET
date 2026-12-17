import pptx
from pptx.util import Pt

input_path = r"C:\Users\Mehul\Downloads\OJT BLOOD\OJT_Review3_DJSCE_Mehul_Jain.pptx"
output_path = r"C:\Users\Mehul\Downloads\OJT BLOOD\OJT_Final_Presentation_DJSCE_Mehul_Jain.pptx"

prs = pptx.Presentation(input_path)


def set_text(shape, text, font_size=None, bold=None):
    tf = shape.text_frame
    tf.text = ""
    p = tf.paragraphs[0]
    p.text = text
    if font_size:
        p.font.size = Pt(font_size)
    if bold is not None:
        p.font.bold = bold


def set_paragraphs(shape, items, font_size=None):
    tf = shape.text_frame
    tf.text = ""
    for idx, item in enumerate(items):
        p = tf.add_paragraph() if idx > 0 else tf.paragraphs[0]
        p.text = item
        if font_size:
            p.font.size = Pt(font_size)


shapes_by_slide = {}
for i, slide in enumerate(prs.slides):
    shapes_by_slide[i + 1] = {s.name: s for s in slide.shapes if s.has_text_frame}

# Slide 1: Title
s1 = shapes_by_slide[1]
if "Review line" in s1:
    set_text(
        s1["Review line"],
        "OJT cum Project  |  Final Project Presentation  |  B.Tech – Information Technology",
        font_size=13,
        bold=True,
    )

# Slide 2: Overview
s2 = shapes_by_slide[2]
if "Focus heading" in s2:
    set_text(s2["Focus heading"], "Focus of Final Defense", font_size=16, bold=True)
if "Focus list" in s2:
    set_paragraphs(
        s2["Focus list"],
        [
            "100% Complete & End-to-End Verified Production Prototype",
            "Production 2FA & Security: Gmail SMTP OTP, Lockout & Token Revocation",
            "DB-Persisted Multi-Resource Tracking: Blood, ICU, O2, Ventilators, Ambulances",
            "Interactive Leaflet GIS Map & 1-Click Google Maps Driving Navigation",
            "Official Emergency Allocation E-Pass + Hospital Counter Verification",
            "Clinical ABO/Rh Compatibility Matrix & Donor/Camp Creation Portal",
            "Docker Compose Multi-Container Setup & 36/36 Automated Pytest Suite",
            "Admin Telemetry, Hospital Onboarding, SOS Monitor & CSV Audit Export",
        ],
        font_size=10.5,
    )

# Slide 4: Motivation & Objectives
s4 = shapes_by_slide[4]
if "Motivation future scope" in s4:
    set_text(
        s4["Motivation future scope"],
        "Final Delivery: Dockerized, 36-Test Verified & Audit-Ready Emergency Network",
        font_size=9.5,
        bold=True,
    )

# Slide 5: Existing Solutions
s5 = shapes_by_slide[5]
if "Research gap text" in s5:
    set_text(
        s5["Research gap text"],
        "Research gap resolved: Established an access-controlled platform unifying live blood stock, DB-persisted ICU/O2 resources, GIS routing, printable emergency E-Passes, donor camps, and civic CSV audit reports.",
        font_size=10.5,
    )

# Slide 6: Proposed Solution
s6 = shapes_by_slide[6]
if "Layer 2 text" in s6:
    set_text(
        s6["Layer 2 text"],
        "SQLAlchemy ORM supporting SQLite (demo) & MySQL (production) with atomic rollbacks.",
        font_size=9.5,
    )
if "Planned enhancements chip" in s6:
    set_text(
        s6["Planned enhancements chip"],
        "Complete: DB-Persisted ICU/O2, Map Directions, E-Pass, Docker",
        font_size=9,
        bold=True,
    )

# Slide 7: Technology Stack
s7 = shapes_by_slide[7]
if "Tech future scope" in s7:
    set_text(
        s7["Tech future scope"],
        "Production Stack: Docker + Nginx + Leaflet GIS + Web Audio Siren + Gmail SMTP 2FA + 36 Pytest Suite",
        font_size=9.5,
        bold=True,
    )

# Slide 8: Work Completed
s8 = shapes_by_slide[8]
if "Title 1" in s8:
    set_text(s8["Title 1"], "   Project Completion Summary (100% Delivered)", font_size=20, bold=True)
if "Implemented heading" in s8:
    set_text(s8["Implemented heading"], "Completed System Architecture", font_size=14, bold=True)
if "Implemented list" in s8:
    set_paragraphs(
        s8["Implemented list"],
        [
            "Production 2FA Auth: Gmail SMTP 6-digit OTP, 5-attempt lockout, and JWT revocation.",
            "DB-Persisted Emergency Resources: Live +/- tracking of ICU beds, O2, ventilators & ambulances.",
            "Interactive GIS Map & Directions: Leaflet OpenStreetMap pins and Google Maps driving routes.",
            "Official E-Pass & Counter Verification: QR slip + hospital pass token verifier & SOS retry/cancel.",
            "Cold-Chain Telemetry & Live Auto-Sync: Dynamic alerts bell + 10s real-time SOS status sync.",
            "Clinical Cross-Matching Matrix: ABO/Rh antigen & antibody rules with universal donor logic.",
            "Community & NGO Portal: Voluntary donor cooldown (90 days) + live Camp Creation & registration.",
            "Admin Control Plane: Facility onboarding, citywide SOS monitor, CSV export & Docker Compose.",
        ],
        font_size=9.5,
    )
if "Remaining / Future scope heading" in s8:
    set_text(s8["Remaining / Future scope heading"], "Deployment & Post-OJT Scope", font_size=13, bold=True)
if "Remaining / Future scope list" in s8:
    set_paragraphs(
        s8["Remaining / Future scope list"],
        [
            "Docker Compose stack ready (FastAPI backend + Nginx React frontend)",
            "Future: Direct HL7/FHIR webhook sync with municipal hospital EMRs",
            "Future: Native mobile push & WhatsApp Business API emergency alerts",
        ],
        font_size=9.5,
    )

# Slide 9: Implementation Details
s9 = shapes_by_slide[9]
if "Module 2 list" in s9:
    set_paragraphs(
        s9["Module 2 list"],
        [
            "8 Blood groups + DB-persisted ICU & O2 tracking",
            "Control room audio siren for incoming SOS",
            "Live +/- resource restock persisted to SQLite/MySQL",
        ],
        font_size=9,
    )

# Slide 12: Expected Deliverables
s12 = shapes_by_slide[12]
if "Future heading" in s12:
    set_text(s12["Future heading"], "Verification & Post-OJT Scope", font_size=13, bold=True)
if "Future list" in s12:
    set_paragraphs(
        s12["Future list"],
        [
            "Dockerfiles & docker-compose.yml included",
            "36/36 Pytest security, matching & audit tests passing",
            "Post-OJT: Municipal EMR webhooks & SMS gateway",
        ],
        font_size=9.5,
    )

# Slide 13: Timeline
s13 = shapes_by_slide[13]
if "Title 1" in s13:
    set_text(s13["Title 1"], "   Project Timeline & Final Status", font_size=20, bold=True)
if "Task label 1" in s13:
    set_text(s13["Task label 1"], "Oct 2026: Auth, RBAC, Inventory & Smart Matching Engine (Done)", font_size=10)
if "Task label 2" in s13:
    set_text(s13["Task label 2"], "Nov 2026: SOS State Machine, Atomic Deduction & 2FA Security (Done)", font_size=10)
if "Task label 3" in s13:
    set_text(s13["Task label 3"], "Dec 2026: GIS Map, E-Pass, Donor Camps, CSV Audit & Live Alerts (Done)", font_size=10)
if "Task label 4" in s13:
    set_text(s13["Task label 4"], "Final Release: E-Pass Verifier, Camp Creation, Docker & 36/36 Tests (Done)", font_size=10)
if "Timeline note" in s13:
    set_text(
        s13["Timeline note"],
        "100% Complete: Auth/2FA, Multi-Resource DB, E-Pass Verifier, Camp Creation, Docker & 36 passing tests.",
        font_size=10,
        bold=True,
    )

# Slide 16: Conclusion
s16 = shapes_by_slide[16]
if "Future scope text" in s16:
    set_text(s16["Future scope text"], "Post-OJT scope: live municipal EMR webhooks and SMS gateway", font_size=10)
if "Conclusion evidence" in s16:
    set_text(
        s16["Conclusion evidence"],
        "Validated on 14 seeded Mumbai hospitals with 36 passing automated tests & Docker deployment.",
        font_size=10,
        bold=True,
    )

prs.save(output_path)
print(f"Successfully generated Final presentation at: {output_path}")
