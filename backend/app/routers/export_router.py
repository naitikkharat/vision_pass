from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser
from app.repositories.attendance_repository import AttendanceRepository
from app.services.attendance_calculation_service import AttendanceCalculationService
from app.services.export_service import export_service
from app.routers.auth_router import get_current_user

router = APIRouter(prefix="/export", tags=["Exports & Reports"])

@router.get("/daily-summary/csv")
def export_daily_summary_csv(
    record_date: Optional[date] = None,
    department: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    target_date = record_date or date.today()
    calc_service = AttendanceCalculationService(db)
    calc_service.recalculate_all_for_date(target_date)

    repo = AttendanceRepository(db)
    records = repo.get_daily_records_for_date(target_date, department=department)

    csv_data = export_service.export_daily_summary_csv(records)
    filename = f"attendance_summary_{target_date.strftime('%Y%m%d')}.csv"
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/daily-summary/excel")
def export_daily_summary_excel(
    record_date: Optional[date] = None,
    department: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    target_date = record_date or date.today()
    calc_service = AttendanceCalculationService(db)
    calc_service.recalculate_all_for_date(target_date)

    repo = AttendanceRepository(db)
    records = repo.get_daily_records_for_date(target_date, department=department)

    xlsx_data = export_service.export_daily_summary_excel(records)
    filename = f"attendance_summary_{target_date.strftime('%Y%m%d')}.xlsx"
    return Response(
        content=xlsx_data,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/events/csv")
def export_events_csv(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    employee_id: Optional[int] = None,
    event_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = AttendanceRepository(db)
    events, _ = repo.get_filtered_events(
        employee_id=employee_id,
        event_type=event_type,
        start_date=start_date,
        end_date=end_date,
        skip=0,
        limit=5000
    )

    csv_data = export_service.export_events_csv(events)
    filename = f"attendance_events_{date.today().strftime('%Y%m%d')}.csv"
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/events/excel")
def export_events_excel(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    employee_id: Optional[int] = None,
    event_type: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = AttendanceRepository(db)
    events, _ = repo.get_filtered_events(
        employee_id=employee_id,
        event_type=event_type,
        start_date=start_date,
        end_date=end_date,
        skip=0,
        limit=5000
    )

    xlsx_data = export_service.export_events_excel(events)
    filename = f"attendance_events_{date.today().strftime('%Y%m%d')}.xlsx"
    return Response(
        content=xlsx_data,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
