from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser, PendingReview, AttendanceEvent
from app.schemas import PendingReviewResponse, ResolveReviewRequest
from app.repositories.audit_repository import ReviewRepository, AuditRepository
from app.repositories.attendance_repository import AttendanceRepository
from app.services.attendance_calculation_service import AttendanceCalculationService
from app.routers.auth_router import get_current_user

router = APIRouter(prefix="/reviews", tags=["Manual Review Queue"])

@router.get("", response_model=List[PendingReviewResponse])
def list_pending_reviews(
    status: str = "PENDING",
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = ReviewRepository(db)
    reviews = repo.get_pending_reviews(status=status)
    results = []
    for r in reviews:
        emp_name = None
        if r.suggested_employee_id:
            emp = r.db.query(AdminUser).filter().first() if False else None
        results.append(PendingReviewResponse(
            id=r.id,
            review_uuid=r.review_uuid,
            camera_id=r.camera_id,
            event_type=r.event_type,
            snapshot_path=r.snapshot_path,
            detected_at=r.detected_at,
            confidence=r.confidence,
            suggested_employee_id=r.suggested_employee_id,
            suggested_employee_name=emp_name,
            status=r.status,
            resolved_by=r.resolved_by,
            resolution_notes=r.resolution_notes,
            resolution_timestamp=r.resolution_timestamp
        ))
    return results

@router.post("/{review_id}/resolve")
def resolve_review(
    review_id: int,
    req: ResolveReviewRequest,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = ReviewRepository(db)
    review = repo.get_by_id(review_id)
    if not review:
        raise HTTPException(status_code=404, detail="Review item not found")

    action = req.action.upper()
    if action not in ["APPROVE", "ASSIGN", "REJECT", "UNRESOLVED"]:
        raise HTTPException(status_code=400, detail="Invalid action. Must be APPROVE, ASSIGN, REJECT, or UNRESOLVED.")

    # If assigning or approving with an employee:
    target_emp_id = req.assigned_employee_id or review.suggested_employee_id
    if action in ["APPROVE", "ASSIGN"] and target_emp_id:
        att_repo = AttendanceRepository(db)
        event_type = req.event_type or ("ENTRY" if review.event_type == "UNCERTAIN" else review.event_type)
        new_event = AttendanceEvent(
            employee_id=target_emp_id,
            camera_id=review.camera_id,
            event_type=event_type,
            event_timestamp=review.detected_at,
            confidence=review.confidence,
            snapshot_path=review.snapshot_path,
            processing_status="MANUALLY_CORRECTED"
        )
        att_repo.create(new_event)

        # Recalculate daily stats for employee
        calc_service = AttendanceCalculationService(db)
        calc_service.calculate_employee_day(target_emp_id, review.detected_at.date())

    updated_review = repo.resolve_review(
        review_id=review_id,
        status="APPROVED" if action in ["APPROVE", "ASSIGN"] else action,
        resolved_by=current_user.username,
        notes=req.notes,
        suggested_employee_id=target_emp_id
    )

    # Audit log
    audit_repo = AuditRepository(db)
    audit_repo.log_action(
        action_type="REVIEW_RESOLVED",
        entity_type="PendingReview",
        performed_by=current_user.username,
        entity_id=str(review_id),
        updated_values={"action": action, "employee_id": target_emp_id, "notes": req.notes},
        reason=f"Administrator resolved pending review #{review_id} as {action}: {req.notes}"
    )

    return {"status": "success", "message": f"Review #{review_id} resolved as {action}."}
