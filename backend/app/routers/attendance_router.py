from datetime import date, datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser, AttendanceEvent, DailyAttendanceRecord
from app.schemas import (
    AttendanceEventResponse,
    DailyAttendanceRecordResponse,
    ManualCorrectionRequest
)
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.employee_repository import EmployeeRepository
from app.repositories.camera_repository import CameraRepository
from app.repositories.audit_repository import AuditRepository, ReviewRepository
from app.services.attendance_calculation_service import AttendanceCalculationService, format_duration
from app.routers.auth_router import get_current_user

router = APIRouter(prefix="/attendance", tags=["Attendance"])

@router.get("/overview")
def get_overview_stats(
    target_date: Optional[date] = None,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    today = target_date or date.today()
    att_repo = AttendanceRepository(db)
    cam_repo = CameraRepository(db)
    review_repo = ReviewRepository(db)

    stats = att_repo.get_today_stats(today)
    pending_count = review_repo.get_pending_count()

    cameras = cam_repo.get_all()
    camera_statuses = [
        {
            "camera_id": c.camera_id,
            "name": c.name,
            "is_running": c.is_running,
            "status": c.connection_status,
            "last_connected_at": c.last_connected_at
        }
        for c in cameras
    ]

    stats["pending_reviews"] = pending_count
    stats["cameras"] = camera_statuses
    return stats

@router.get("/live", response_model=List[AttendanceEventResponse])
def get_live_events(
    limit: int = 25,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = AttendanceRepository(db)
    events = repo.get_recent_live_events(limit=limit)
    response_list = []
    for e in events:
        response_list.append(AttendanceEventResponse(
            id=e.id,
            event_uuid=e.event_uuid,
            employee_id=e.employee_id,
            employee_name=e.employee.full_name if e.employee else "Unknown",
            employee_code=e.employee.employee_code if e.employee else "N/A",
            camera_id=e.camera_id,
            event_type=e.event_type,
            event_timestamp=e.event_timestamp,
            confidence=e.confidence,
            track_id=e.track_id,
            snapshot_path=e.snapshot_path,
            processing_status=e.processing_status,
            created_at=e.created_at
        ))
    return response_list

@router.get("/daily-summary", response_model=List[DailyAttendanceRecordResponse])
def get_daily_summary(
    record_date: Optional[date] = None,
    department: Optional[str] = None,
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    target_date = record_date or date.today()
    calc_service = AttendanceCalculationService(db)
    calc_service.recalculate_all_for_date(target_date)

    repo = AttendanceRepository(db)
    records = repo.get_daily_records_for_date(target_date, department=department, status=status_filter)

    results = []
    for r in records:
        emp = r.employee
        results.append(DailyAttendanceRecordResponse(
            id=r.id,
            employee_id=r.employee_id,
            employee_code=emp.employee_code if emp else "N/A",
            employee_name=emp.full_name if emp else "Unknown",
            department=emp.department if emp else "General",
            record_date=r.record_date,
            shift_name=emp.shift_schedule.name if (emp and emp.shift_schedule) else "Default Shift",
            first_arrival=r.first_arrival,
            final_departure=r.final_departure,
            gross_elapsed_seconds=r.gross_elapsed_seconds,
            net_time_inside_seconds=r.net_time_inside_seconds,
            time_outside_seconds=r.time_outside_seconds,
            gross_elapsed_formatted=format_duration(r.gross_elapsed_seconds),
            net_time_inside_formatted=format_duration(r.net_time_inside_seconds),
            time_outside_formatted=format_duration(r.time_outside_seconds),
            total_entries=r.total_entries,
            total_exits=r.total_exits,
            is_late=r.is_late,
            late_minutes=r.late_minutes,
            is_early_departure=r.is_early_departure,
            early_departure_minutes=r.early_departure_minutes,
            status=r.status,
            is_manually_corrected=r.is_manually_corrected,
            correction_notes=r.correction_notes
        ))
    return results

@router.get("/events")
def get_events(
    employee_id: Optional[int] = None,
    event_type: Optional[str] = None,
    camera_id: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    status: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    skip = (page - 1) * limit
    repo = AttendanceRepository(db)
    events, total = repo.get_filtered_events(
        employee_id=employee_id,
        event_type=event_type,
        camera_id=camera_id,
        start_date=start_date,
        end_date=end_date,
        status=status,
        skip=skip,
        limit=limit
    )

    items = []
    for e in events:
        items.append({
            "id": e.id,
            "event_uuid": e.event_uuid,
            "employee_id": e.employee_id,
            "employee_name": e.employee.full_name if e.employee else "Unknown",
            "employee_code": e.employee.employee_code if e.employee else "N/A",
            "camera_id": e.camera_id,
            "event_type": e.event_type,
            "event_timestamp": e.event_timestamp,
            "confidence": e.confidence,
            "track_id": e.track_id,
            "snapshot_path": e.snapshot_path,
            "processing_status": e.processing_status,
            "created_at": e.created_at
        })

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit
    }

@router.post("/correct")
def manual_correction(
    correction: ManualCorrectionRequest,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    if not correction.reason or len(correction.reason.strip()) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A detailed mandatory reason (at least 5 characters) is required for attendance correction."
        )

    att_repo = AttendanceRepository(db)
    emp_repo = EmployeeRepository(db)
    audit_repo = AuditRepository(db)

    emp = emp_repo.get_by_id(correction.employee_id)
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    existing_record = att_repo.get_daily_record(correction.employee_id, correction.record_date)
    orig_vals = {}
    if existing_record:
        orig_vals = {
            "first_arrival": str(existing_record.first_arrival),
            "final_departure": str(existing_record.final_departure),
            "status": existing_record.status,
            "gross_seconds": existing_record.gross_elapsed_seconds,
            "net_seconds": existing_record.net_time_inside_seconds
        }

    # If adding a missing event
    if correction.event_type in ["ENTRY", "EXIT"] and correction.event_time:
        new_event = AttendanceEvent(
            employee_id=correction.employee_id,
            camera_id="MANUAL_ADMIN",
            event_type=correction.event_type,
            event_timestamp=correction.event_time,
            confidence=1.0,
            processing_status="MANUALLY_CORRECTED"
        )
        att_repo.create(new_event)

        # Recalculate record with newly added event
        calc_service = AttendanceCalculationService(db)
        updated_rec = calc_service.calculate_employee_day(correction.employee_id, correction.record_date)
        updated_rec.is_manually_corrected = True
        updated_rec.correction_notes = correction.reason
        db.commit()

    elif correction.event_type == "RECORD_OVERRIDE":
        # Direct override of arrival/departure/status
        record_data = {
            "employee_id": correction.employee_id,
            "record_date": correction.record_date,
            "first_arrival": correction.first_arrival,
            "final_departure": correction.final_departure,
            "status": correction.status or "CORRECTED",
            "is_manually_corrected": True,
            "correction_notes": correction.reason
        }
        if correction.first_arrival and correction.final_departure and correction.final_departure > correction.first_arrival:
            delta = int((correction.final_departure - correction.first_arrival).total_seconds())
            record_data["gross_elapsed_seconds"] = delta
            record_data["net_time_inside_seconds"] = delta
        att_repo.upsert_daily_record(record_data)

    # Immutable Audit Log Entry
    audit_repo.log_action(
        action_type="ATTENDANCE_CORRECTION",
        entity_type="DailyAttendanceRecord",
        performed_by=current_user.username,
        entity_id=f"{correction.employee_id}_{correction.record_date}",
        original_values=orig_vals,
        updated_values=correction.model_dump(),
        reason=correction.reason
    )

    return {"status": "success", "message": "Attendance record successfully corrected and logged to audit trail."}
