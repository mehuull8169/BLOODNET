from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, Query, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.auth import get_current_user
from app.matching import find_ranked_blood_banks, COMPATIBILITY_MAP

router = APIRouter(prefix="/search", tags=["Search"])

class SearchResultResponse(BaseModel):
    bank_id: int
    bank_name: str
    city: str
    phone: str
    lat: float
    lng: float
    distance_km: float
    blood_group_available: str
    units: int
    score: float
    updated_at: datetime
    icu_beds_available: int = 5
    oxygen_cylinders: int = 15
    ventilators_available: int = 4
    ambulances_available: int = 2

@router.get("", response_model=List[SearchResultResponse])
def search_blood(
    blood_group: str = Query(..., description="Requested blood group, e.g. A+, O-"),
    lat: float = Query(..., ge=-90.0, le=90.0, description="User latitude between -90 and 90"),
    lng: float = Query(..., ge=-180.0, le=180.0, description="User longitude between -180 and 180"),
    radius_km: float = Query(25.0, gt=0.0, le=500.0, description="Search radius in kilometers (max 500km)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Search for available blood stock within radius_km ranked by smart scoring formula:
    score = 0.40*compatibility + 0.30*proximity + 0.20*freshness + 0.10*stock_level
    Accessible by any logged-in user (citizen, blood_bank, admin).
    """
    clean_group = blood_group.strip().upper()
    if clean_group not in COMPATIBILITY_MAP:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid blood group '{blood_group}'. Allowed: {list(COMPATIBILITY_MAP.keys())}"
        )

    results = find_ranked_blood_banks(
        db=db,
        blood_group=clean_group,
        lat=lat,
        lng=lng,
        radius_km=radius_km
    )
    return results


@router.get("/compatibility-matrix")
def get_blood_compatibility_matrix():
    """
    Returns clinical transfusion cross-matching rules, universal donors,
    and antigen profiles for all 8 ABO/Rh blood groups.
    """
    return {
        "A+": {
            "can_receive_from": ["A+", "A-", "O+", "O-"],
            "can_donate_to": ["A+", "AB+"],
            "antigens": "A and Rh",
            "antibodies": "Anti-B",
            "type_classification": "Common (35.7% of population)",
            "urgency_rating": "Standard"
        },
        "O+": {
            "can_receive_from": ["O+", "O-"],
            "can_donate_to": ["O+", "A+", "B+", "AB+"],
            "antigens": "Rh only",
            "antibodies": "Anti-A and Anti-B",
            "type_classification": "High Demand (Universal Red Cell for Rh+)",
            "urgency_rating": "High Demand"
        },
        "B+": {
            "can_receive_from": ["B+", "B-", "O+", "O-"],
            "can_donate_to": ["B+", "AB+"],
            "antigens": "B and Rh",
            "antibodies": "Anti-A",
            "type_classification": "Common in India (32.1%)",
            "urgency_rating": "Standard"
        },
        "AB+": {
            "can_receive_from": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
            "can_donate_to": ["AB+"],
            "antigens": "A, B, and Rh",
            "antibodies": "None",
            "type_classification": "Universal Recipient (Can receive any red cells)",
            "urgency_rating": "Flexible"
        },
        "A-": {
            "can_receive_from": ["A-", "O-"],
            "can_donate_to": ["A+", "A-", "AB+", "AB-"],
            "antigens": "A only",
            "antibodies": "Anti-B (and Rh sensitized)",
            "type_classification": "Rare (Rh Negative)",
            "urgency_rating": "High Priority"
        },
        "O-": {
            "can_receive_from": ["O-"],
            "can_donate_to": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
            "antigens": "None (Universal Erythrocyte)",
            "antibodies": "Anti-A and Anti-B",
            "type_classification": "Universal Donor (Golden Standard for Trauma Resuscitation)",
            "urgency_rating": "CRITICAL EMERGENCY RESERVE"
        },
        "B-": {
            "can_receive_from": ["B-", "O-"],
            "can_donate_to": ["B+", "B-", "AB+", "AB-"],
            "antigens": "B only",
            "antibodies": "Anti-A",
            "type_classification": "Rare (1.8% of population)",
            "urgency_rating": "High Priority"
        },
        "AB-": {
            "can_receive_from": ["AB-", "A-", "B-", "O-"],
            "can_donate_to": ["AB+", "AB-"],
            "antigens": "A and B",
            "antibodies": "None (Plasma Universal Donor)",
            "type_classification": "Extremely Rare (0.6% of population)",
            "urgency_rating": "CRITICAL RARE"
        }
    }
