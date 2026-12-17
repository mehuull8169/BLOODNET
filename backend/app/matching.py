import math
from datetime import datetime
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.models import BloodBank, Inventory

# Scoring Weights
WEIGHTS = {
    "compatibility": 0.40,
    "proximity": 0.30,
    "freshness": 0.20,
    "stock_level": 0.10,
}

# Standard ABO / Rh Blood Compatibility Rules
COMPATIBILITY_MAP = {
    "A+": ["A+", "A-", "O+", "O-"],
    "A-": ["A-", "O-"],
    "B+": ["B+", "B-", "O+", "O-"],
    "B-": ["B-", "O-"],
    "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
    "AB-": ["A-", "B-", "AB-", "O-"],
    "O+": ["O+", "O-"],
    "O-": ["O-"],
}

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Compute great circle distance in kilometers between two GPS coordinates
    using the Haversine formula.
    """
    R = 6371.0  # Earth's radius in kilometers
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return R * c

def calculate_score(
    requested_group: str,
    available_group: str,
    distance_km: float,
    radius_km: float,
    hours_since_update: float,
    units: int
) -> float:
    """
    Compute ranking score:
    score = 0.40*compatibility + 0.30*proximity + 0.20*freshness + 0.10*stock_level
    """
    # 1. Compatibility
    if available_group == requested_group:
        compatibility = 1.0
    elif available_group in COMPATIBILITY_MAP.get(requested_group, []):
        compatibility = 0.7
    else:
        return 0.0  # Incompatible

    # 2. Proximity: max(0, 1 - distance / radius)
    proximity = max(0.0, 1.0 - (distance_km / radius_km)) if radius_km > 0 else 0.0

    # 3. Freshness: max(0, 1 - hours_since_update / 48)
    freshness = max(0.0, 1.0 - (max(0.0, hours_since_update) / 48.0))

    # 4. Stock level: min(units / 10, 1)
    stock_level = min(max(0, units) / 10.0, 1.0)

    total_score = (
        WEIGHTS["compatibility"] * compatibility
        + WEIGHTS["proximity"] * proximity
        + WEIGHTS["freshness"] * freshness
        + WEIGHTS["stock_level"] * stock_level
    )
    return round(total_score, 4)

def find_ranked_blood_banks(
    db: Session,
    blood_group: str,
    lat: float,
    lng: float,
    radius_km: float = 25.0,
    min_units: int = 1,
    min_icu_beds: int = 0,
    min_oxygen_cylinders: int = 0,
    require_ventilator: bool = False,
    require_ambulance: bool = False,
) -> List[Dict[str, Any]]:
    """
    Search all blood banks with available compatible stock >= min_units within radius_km
    (and required critical-care resources when specified), score each match using the
    ranking formula, and return results sorted by score desc.

    CLINICAL DISCLAIMER:
    This algorithmic matching engine is an emergency decision-support utility only.
    Final cross-matching, antibody screening, and clinical suitability must be verified
    by qualified medical transfusion personnel prior to administration.
    """
    compatible_groups = COMPATIBILITY_MAP.get(blood_group, [blood_group])
    now = datetime.utcnow()

    # Query banks and their inventory for compatible groups with units >= min_units
    records = (
        db.query(BloodBank, Inventory)
        .join(Inventory, BloodBank.id == Inventory.blood_bank_id)
        .filter(
            Inventory.blood_group.in_(compatible_groups),
            Inventory.units >= min_units
        )
        .all()
    )

    results = []
    for bank, inv in records:
        dist_km = haversine_distance(lat, lng, bank.lat, bank.lng)
        if dist_km > radius_km:
            continue

        if (getattr(bank, "icu_beds_available", 0) or 0) < min_icu_beds:
            continue
        if (getattr(bank, "oxygen_cylinders", 0) or 0) < min_oxygen_cylinders:
            continue
        if require_ventilator and (getattr(bank, "ventilators_available", 0) or 0) < 1:
            continue
        if require_ambulance and (getattr(bank, "ambulances_available", 0) or 0) < 1:
            continue

        hours_ago = (now - inv.updated_at).total_seconds() / 3600.0
        score = calculate_score(
            requested_group=blood_group,
            available_group=inv.blood_group,
            distance_km=dist_km,
            radius_km=radius_km,
            hours_since_update=hours_ago,
            units=inv.units
        )

        results.append({
            "bank_id": bank.id,
            "bank_name": bank.name,
            "city": bank.city,
            "phone": bank.phone,
            "lat": bank.lat,
            "lng": bank.lng,
            "distance_km": round(dist_km, 2),
            "blood_group_available": inv.blood_group,
            "units": inv.units,
            "score": score,
            "updated_at": inv.updated_at,
            "icu_beds_available": getattr(bank, "icu_beds_available", 5),
            "oxygen_cylinders": getattr(bank, "oxygen_cylinders", 15),
            "ventilators_available": getattr(bank, "ventilators_available", 4),
            "ambulances_available": getattr(bank, "ambulances_available", 2),
        })

    # Sort descending by score, tie-breaker: closer distance
    results.sort(key=lambda x: (x["score"], -x["distance_km"]), reverse=True)
    return results
