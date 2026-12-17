import os
import pptx
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor

template_path = r"C:\Users\Mehul\.gemini\antigravity\brain\882dfd4f-040e-4d8e-8ad9-d54d6f808cb8\.user_uploaded\media_1795809153288_c9900693.pptx"
output_path = r"C:\Users\Mehul\Downloads\OJT BLOOD\OJT_Review3_DJSCE_Mehul_Jain.pptx"
artifact_output_path = r"C:\Users\Mehul\.gemini\antigravity\brain\882dfd4f-040e-4d8e-8ad9-d54d6f808cb8\OJT_Review3_DJSCE_Mehul_Jain.pptx"

prs = pptx.Presentation(template_path)

def set_text(shape, text, font_size=None, bold=None, color=None):
    tf = shape.text_frame
    tf.text = ""
    p = tf.paragraphs[0]
    p.text = text
    if font_size:
        p.font.size = Pt(font_size)
    if bold is not None:
        p.font.bold = bold
    if color:
        p.font.color.rgb = color

def set_paragraphs(shape, items, font_size=None, color=None):
    tf = shape.text_frame
    tf.text = ""
    for idx, item in enumerate(items):
        p = tf.add_paragraph() if idx > 0 else tf.paragraphs[0]
        p.text = item
        if font_size:
            p.font.size = Pt(font_size)
        if color:
            p.font.color.rgb = color

shapes_by_slide = {}
for i, slide in enumerate(prs.slides):
    shapes_by_slide[i + 1] = {s.name: s for s in slide.shapes if s.has_text_frame}

# --- Slide 1: Title ---
s1 = shapes_by_slide[1]
if "Review line" in s1:
    set_text(s1["Review line"], "OJT cum Project  |  Internal Review-3  |  B.Tech – Information Technology", font_size=13, bold=True)

# --- Slide 2: Overview ---
s2 = shapes_by_slide[2]
if "Focus heading" in s2:
    set_text(s2["Focus heading"], "Focus of Review-3", font_size=16, bold=True)
if "Focus list" in s2:
    set_paragraphs(s2["Focus list"], [
        "100% Delivery of Review-2 Roadmap (All planned items implemented)",
        "Production 2FA & Security: Gmail SMTP OTP & Brute-Force Lockout",
        "Multi-Resource Expansion: ICU Beds, Oxygen, Ventilators & Ambulances",
        "Interactive Leaflet GIS Heatmap & 1-Click Google Maps Driving Navigation",
        "Official Emergency Medical Allocation E-Pass (PDF/Print with QR Token)",
        "Real-Time Cold-Chain Transit Telemetry (3.7°C Storage Sensor & Dynamic ETA)",
        "Clinical Transfusion Compatibility Matrix (ABO/Rh Antigens Engine)",
        "Citizen Donor Network (90-day cooldown) & Citywide Health Audit CSV Export"
    ], font_size=10.5)

# --- Slide 3: Problem Statement ---
s3 = shapes_by_slide[3]
if "Problem 3 heading" in s3:
    set_text(s3["Problem 3 heading"], "Resource Silos & Lack of E-Passes", font_size=13, bold=True)
if "Problem 3 text" in s3:
    set_text(s3["Problem 3 text"], "Hospitals lack unified visibility into ICU beds and oxygen buffers. Furthermore, attendants lack official digitally verifiable emergency passes to claim allocated blood units without bureaucratic triage delay.", font_size=10)

# --- Slide 4: Motivation & Objectives ---
s4 = shapes_by_slide[4]
if "Motivation future scope" in s4:
    set_text(s4["Motivation future scope"], "Review-3 Achieved: Cold-Chain Fleet Tracking, Emergency E-Passes & Civic CSV Audit", font_size=9.5, bold=True)
if "Objective 1 heading" in s4:
    set_text(s4["Objective 1 heading"], "Multi-Resource Telemetry", font_size=12, bold=True)
if "Objective 1 text" in s4:
    set_text(s4["Objective 1 text"], "Unify live tracking of 8 blood groups, ICU beds, oxygen buffer, ventilators, and ambulances.", font_size=9.5)
if "Objective 2 heading" in s4:
    set_text(s4["Objective 2 heading"], "Immunology & GIS Navigation", font_size=12, bold=True)
if "Objective 2 text" in s4:
    set_text(s4["Objective 2 text"], "Clinical ABO/Rh cross-matching rules with instant Google Maps turn-by-turn driving routes.", font_size=9.5)
if "Objective 3 heading" in s4:
    set_text(s4["Objective 3 heading"], "Emergency E-Pass & Cold Chain", font_size=12, bold=True)
if "Objective 3 text" in s4:
    set_text(s4["Objective 3 text"], "Official QR-verifiable allocation slips and real-time 3.7°C cold-chain fleet radar tracking.", font_size=9.5)

# --- Slide 5: Existing Solutions ---
s5 = shapes_by_slide[5]
if "Research gap text" in s5:
    set_text(s5["Research gap text"], "Research gap resolved in Review-3: Established the first access-controlled platform that unifies blood stock, critical ICU/O2 resources, transit cold-chain radar, downloadable emergency passes, and civic audit reports.", font_size=10.5)

# --- Slide 6: Proposed Solution & Methodology ---
s6 = shapes_by_slide[6]
if "Layer 3 text" in s6:
    set_text(s6["Layer 3 text"], "Clinical cross-matching + multi-factor scoring (0.40 compatibility, 0.30 distance, 0.20 freshness, 0.10 units).", font_size=9.5)
if "Layer 4 text" in s6:
    set_text(s6["Layer 4 text"], "Fluid dark/light React UI, Leaflet GIS heatmap, Hospital Siren Audio, and Printable Emergency E-Pass.", font_size=9.5)
if "Planned enhancements chip" in s6:
    set_text(s6["Planned enhancements chip"], "Delivered: ICU/O2 Beds, Map Directions, E-Pass, Cold-Chain Transit", font_size=9, bold=True)

# --- Slide 7: Technology Stack ---
s7 = shapes_by_slide[7]
if "Tech future scope" in s7:
    set_text(s7["Tech future scope"], "Review-3 Integrations: Leaflet GIS OpenStreetMap, Web Audio API Siren, Gmail SMTP 2FA, CSV Telemetry Generator", font_size=9.5, bold=True)

# --- Slide 8: Work Completed Since Review-2 ---
s8 = shapes_by_slide[8]
if "Title 1" in s8:
    set_text(s8["Title 1"], "Work Completed for Review-3 (100% Roadmap Delivery)", font_size=20, bold=True)
if "Implemented heading" in s8:
    set_text(s8["Implemented heading"], "Review-3 Delivered Architecture", font_size=14, bold=True)
if "Implemented list" in s8:
    set_paragraphs(s8["Implemented list"], [
        "Production 2FA Auth: Gmail SMTP 6-digit OTP, 5-attempt brute-force lockout, and JWT token revocation.",
        "Emergency Medical Resources: Database and UI tracking ICU beds, oxygen, ventilators, and ambulances.",
        "Interactive GIS Map & Directions: Leaflet OpenStreetMap with Mumbai hospital pins and 1-click Google Maps driving routes.",
        "Official Emergency Medical Allocation E-Pass: Digitally cryptographed printable/PDF triage slip with QR code.",
        "Real-Time Cold-Chain Transit Telemetry: Cardiac ambulance fleet tracker (#MH-01) with live 3.7°C sensor & ETA.",
        "Clinical Cross-Matching Matrix: Medical ABO/Rh antigen & antibody compatibility engine with universal donor logic.",
        "Community & NGO Portal: Voluntary donor network with 90-day cooldown and blood donation camp registration.",
        "Admin Healthcare Telemetry & Export: Citywide analytics dashboard with 1-click CSV audit export for BMC/Health Dept."
    ], font_size=9.5)
if "Remaining / Future scope heading" in s8:
    set_text(s8["Remaining / Future scope heading"], "Final Review Milestones (Jan 2027)", font_size=13, bold=True)
if "Remaining / Future scope list" in s8:
    set_paragraphs(s8["Remaining / Future scope list"], [
        "Docker containerization & cloud hosting deployment",
        "Direct webhook integration with municipal hospital APIs",
        "Comprehensive final project report, user guide, and video viva defense"
    ], font_size=9.5)

# --- Slide 9: Implementation Details ---
s9 = shapes_by_slide[9]
if "Module 1 heading" in s9:
    set_text(s9["Module 1 heading"], "Production Auth & 2FA", font_size=13, bold=True)
if "Module 1 list" in s9:
    set_paragraphs(s9["Module 1 list"], [
        "Gmail SMTP OTP dispatch with expiry",
        "5-attempt brute-force lockout (423 Locked)",
        "RevokedToken table for logout security"
    ], font_size=9)
if "Module 2 heading" in s9:
    set_text(s9["Module 2 heading"], "Multi-Resource & Control Room", font_size=13, bold=True)
if "Module 2 list" in s9:
    set_paragraphs(s9["Module 2 list"], [
        "8 Blood groups + ICU & O2 buffer tracking",
        "Control room audio siren for incoming SOS",
        "Interactive +/- resource restock controls"
    ], font_size=9)
if "Module 3 heading" in s9:
    set_text(s9["Module 3 heading"], "Immunology & GIS Navigation", font_size=13, bold=True)
if "Module 3 list" in s9:
    set_paragraphs(s9["Module 3 list"], [
        "ABO/Rh cross-matching rules engine",
        "Leaflet OpenStreetMap hospital radar",
        "1-click Google Maps live driving routes"
    ], font_size=9)
if "Module 4 heading" in s9:
    set_text(s9["Module 4 heading"], "Emergency E-Pass & Cold Chain", font_size=13, bold=True)
if "Module 4 list" in s9:
    set_paragraphs(s9["Module 4 list"], [
        "Printable/PDF E-Pass with QR verification",
        "3.7°C Cold-chain transit telemetry sensor",
        "Atomic inventory deduction upon fulfillment"
    ], font_size=9)

# --- Slide 10: Demonstration Flow ---
s10 = shapes_by_slide[10]
if "Safety text" in s10:
    set_text(s10["Safety text"], "Decision support augmented with Official Emergency E-Pass generation and 3.7°C cold-chain fleet radar.", font_size=9.5, bold=True)

# --- Slide 11: Challenges Faced & Solutions ---
s11 = shapes_by_slide[11]
if "Challenge 1" in s11:
    set_text(s11["Challenge 1"], "Demo OTP leaks & brute force", font_size=10, bold=True)
if "Solution 1" in s11:
    set_text(s11["Solution 1"], "Integrated real Gmail SMTP delivery and 5-attempt / 15-minute brute-force account lockout", font_size=9.5)
if "Challenge 2" in s11:
    set_text(s11["Challenge 2"], "Emergency resource visibility", font_size=10, bold=True)
if "Solution 2" in s11:
    set_text(s11["Solution 2"], "Expanded data models to monitor ICU beds, oxygen, ventilators, and ambulances in real-time", font_size=9.5)
if "Challenge 3" in s11:
    set_text(s11["Challenge 3"], "Hospital triage verification delay", font_size=10, bold=True)
if "Solution 3" in s11:
    set_text(s11["Solution 3"], "Implemented printable Emergency Allocation E-Pass with QR token for instant verification at hospital counter", font_size=9.5)
if "Challenge 4" in s11:
    set_text(s11["Challenge 4"], "Navigation & route planning", font_size=10, bold=True)
if "Solution 4" in s11:
    set_text(s11["Solution 4"], "Integrated Leaflet OpenStreetMap pins and 1-click Google Maps turn-by-turn driving directions", font_size=9.5)

# --- Slide 12: Expected Deliverables ---
s12 = shapes_by_slide[12]
if "Deliverable 1 text" in s12:
    set_text(s12["Deliverable 1 text"], "Fluid Widescreen React Web Application (Dark/Light mode)", font_size=9.5)
if "Deliverable 2 text" in s12:
    set_text(s12["Deliverable 2 text"], "FastAPI REST backend with SMTP 2FA & Brute-Force Lockout", font_size=9.5)
if "Deliverable 3 text" in s12:
    set_text(s12["Deliverable 3 text"], "Multi-Resource inventory (Blood, ICU Beds, O2, Ventilators, Ambulances)", font_size=9.5)
if "Deliverable 4 text" in s12:
    set_text(s12["Deliverable 4 text"], "Interactive Leaflet GIS Map + 1-Click Google Maps Driving Navigation", font_size=9.5)
if "Deliverable 5 text" in s12:
    set_text(s12["Deliverable 5 text"], "Emergency Allocation E-Pass (PDF/Print) & Cold-Chain Transit Telemetry", font_size=9.5)
if "Deliverable 6 text" in s12:
    set_text(s12["Deliverable 6 text"], "Admin Healthcare Telemetry Dashboard with 1-Click CSV Audit Export", font_size=9.5)

# --- Slide 14: Innovation ---
s14 = shapes_by_slide[14]
if "Innovation 1 heading" in s14:
    set_text(s14["Innovation 1 heading"], "Immunology & Weighted Matching", font_size=12, bold=True)
if "Innovation 1 text" in s14:
    set_text(s14["Innovation 1 text"], "Combines ABO/Rh transfusion cross-matching with distance, freshness, and stock weighting.", font_size=9.5)
if "Innovation 2 heading" in s14:
    set_text(s14["Innovation 2 heading"], "Cold-Chain Fleet Telemetry", font_size=12, bold=True)
if "Innovation 2 text" in s14:
    set_text(s14["Innovation 2 text"], "Monitors live blood storage temperature (3.7°C sensor) and transit speed during ambulance dispatch.", font_size=9.5)
if "Innovation 3 heading" in s14:
    set_text(s14["Innovation 3 heading"], "Emergency Allocation E-Pass", font_size=12, bold=True)
if "Innovation 3 text" in s14:
    set_text(s14["Innovation 3 text"], "Generates official QR-verifiable triage certificates for instant hospital counter clearance.", font_size=9.5)
if "Innovation 4 heading" in s14:
    set_text(s14["Innovation 4 heading"], "Civic Audit Telemetry", font_size=12, bold=True)
if "Innovation 4 text" in s14:
    set_text(s14["Innovation 4 text"], "1-Click CSV export for BMC and public health authorities to audit citywide bed and blood capacity.", font_size=9.5)

# Save to both destinations
prs.save(output_path)
prs.save(artifact_output_path)
print(f"Successfully generated Review-3 presentation at:\n1. {output_path}\n2. {artifact_output_path}")
