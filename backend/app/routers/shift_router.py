from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ShiftSchedule, AdminUser
from app.schemas import ShiftCreate, ShiftUpdate, ShiftResponse
from app.repositories.shift_repository import ShiftRepository
from app.repositories.audit_repository import AuditRepository
from app.routers.auth_router import get_current_user

router = APIRouter(prefix="/shifts", tags=["Shifts"])

@router.get("", response_model=List[ShiftResponse])
def list_shifts(db: Session = Depends(get_db), current_user: AdminUser = Depends(get_current_user)):
    repo = ShiftRepository(db)
    return repo.get_all()

@router.post("", response_model=ShiftResponse, status_code=status.HTTP_201_CREATED)
def create_shift(
    shift_in: ShiftCreate,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = ShiftRepository(db)
    if repo.get_by_code(shift_in.code):
        raise HTTPException(status_code=400, detail=f"Shift code '{shift_in.code}' already exists.")

    shift = ShiftSchedule(**shift_in.model_dump())
    created = repo.create(shift)

    audit_repo = AuditRepository(db)
    audit_repo.log_action(
        action_type="SHIFT_CREATE",
        entity_type="ShiftSchedule",
        performed_by=current_user.username,
        entity_id=str(created.id),
        updated_values=shift_in.model_dump(),
        reason=f"Created shift schedule {created.name} ({created.code})"
    )

    return created

@router.put("/{shift_id}", response_model=ShiftResponse)
def update_shift(
    shift_id: int,
    shift_update: ShiftUpdate,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = ShiftRepository(db)
    shift = repo.get_by_id(shift_id)
    if not shift:
        raise HTTPException(status_code=404, detail="Shift not found")

    updated = repo.update(shift, shift_update.model_dump(exclude_unset=True))

    audit_repo = AuditRepository(db)
    audit_repo.log_action(
        action_type="SHIFT_UPDATE",
        entity_type="ShiftSchedule",
        performed_by=current_user.username,
        entity_id=str(shift_id),
        updated_values=shift_update.model_dump(exclude_unset=True),
        reason=f"Updated shift schedule {shift.code}"
    )

    return updated
