from datetime import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User, BloodBank, Inventory
from app.schemas import (
    InventoryResponse, InventoryCreate, InventoryUpdate,
    BloodBankResponse, BloodBankResourceUpdate
)
from app.auth import get_current_user, role_required, get_active_bank_for_user

router = APIRouter(prefix="/inventory", tags=["Inventory"])

VALID_BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]


def _get_officer_bank(db: Session, current_user: User) -> BloodBank:
    bank = get_active_bank_for_user(db, current_user)
    if not bank:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No blood bank registered for this user account. Sign in as bank@demo.com or assign a facility to this officer."
        )
    return bank

@router.get("", response_model=List[InventoryResponse])
def get_inventory(
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required("blood_bank"))
):
    """
    Blood bank role sees only their own bank's stock.
    Admin can oversee the primary municipal blood bank.
    """
    bank = _get_officer_bank(db, current_user)
    items = db.query(Inventory).filter(Inventory.blood_bank_id == bank.id).all()
    return items


@router.get("/resources", response_model=BloodBankResponse)
def get_bank_resources(
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required("blood_bank"))
):
    """Fetch emergency medical resources (ICU beds, oxygen, ventilators, ambulances) for the officer's bank."""
    return _get_officer_bank(db, current_user)


@router.put("/resources", response_model=BloodBankResponse)
def update_bank_resources(
    payload: BloodBankResourceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required("blood_bank"))
):
    """Persist emergency medical resource counts (ICU beds, oxygen, ventilators, ambulances) to the database."""
    bank = _get_officer_bank(db, current_user)

    if payload.icu_beds_total is not None:
        bank.icu_beds_total = payload.icu_beds_total
    if payload.icu_beds_available is not None:
        if payload.icu_beds_available > bank.icu_beds_total:
            bank.icu_beds_total = payload.icu_beds_available
        bank.icu_beds_available = payload.icu_beds_available
    if payload.oxygen_cylinders is not None:
        bank.oxygen_cylinders = payload.oxygen_cylinders
    if payload.ventilators_available is not None:
        bank.ventilators_available = payload.ventilators_available
    if payload.ambulances_available is not None:
        bank.ambulances_available = payload.ambulances_available

    db.commit()
    db.refresh(bank)
    return bank

@router.post("", response_model=InventoryResponse, status_code=status.HTTP_201_CREATED)
def create_or_update_inventory(
    item: InventoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required("blood_bank"))
):
    """
    Create or update stock entry for the logged-in blood bank officer's bank.
    Always updates updated_at.
    """
    if item.blood_group not in VALID_BLOOD_GROUPS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid blood group. Must be one of {VALID_BLOOD_GROUPS}"
        )

    if item.units < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stock units cannot be negative."
        )

    bank = _get_officer_bank(db, current_user)

    # Check if stock entry already exists for this blood group in this bank
    existing_item = db.query(Inventory).filter(
        Inventory.blood_bank_id == bank.id,
        Inventory.blood_group == item.blood_group
    ).first()

    now = datetime.utcnow()
    if existing_item:
        existing_item.units = item.units
        existing_item.updated_at = now
        db.commit()
        db.refresh(existing_item)
        return existing_item

    new_item = Inventory(
        blood_bank_id=bank.id,
        blood_group=item.blood_group,
        units=item.units,
        updated_at=now
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)
    return new_item

@router.put("/{inventory_id}", response_model=InventoryResponse)
def update_inventory_by_id(
    inventory_id: int,
    item: InventoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(role_required("blood_bank"))
):
    """
    Update stock units by inventory ID.
    Only allows editing stock belonging to the logged-in user's blood bank (or admin).
    Always updates updated_at timestamp.
    """
    if item.units < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stock units cannot be negative."
        )

    bank = _get_officer_bank(db, current_user)

    stock_item = db.query(Inventory).filter(Inventory.id == inventory_id).first()
    if not stock_item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory record not found"
        )

    if current_user.role != "admin" and stock_item.blood_bank_id != bank.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Cannot modify inventory of another blood bank"
        )

    stock_item.units = item.units
    stock_item.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(stock_item)
    return stock_item
