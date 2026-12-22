from typing import Optional, List, Tuple
from datetime import datetime, date, timedelta
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, or_
from app.models import AttendanceEvent, DailyAttendanceRecord, Employee
from app.repositories.base_repository import BaseRepository

class AttendanceRepository(BaseRepository[AttendanceEvent]):
    def __init__(self, db: Session):
        super().__init__(AttendanceEvent, db)

    def is_duplicate_event(
        self,
        employee_id: int,
        camera_id: str,
        event_type: str,
        timestamp: datetime,
        cooldown_seconds: int = 15
    ) -> bool:
        """
        Check if a duplicate event exists for this employee within cooldown_seconds
        or at the exact same second from repeated footage.
        """
        # Exact match check (prevents replay duplication)
        exact_match = (
            self.db.query(AttendanceEvent)
            .filter(
                AttendanceEvent.employee_id == employee_id,
                AttendanceEvent.camera_id == camera_id,
                AttendanceEvent.event_type == event_type,
                AttendanceEvent.event_timestamp == timestamp
            )
            .first()
        )
        if exact_match:
            return True

        # Cooldown period check
        time_lower = timestamp - timedelta(seconds=cooldown_seconds)
        time_upper = timestamp + timedelta(seconds=cooldown_seconds)
        
        recent_event = (
            self.db.query(AttendanceEvent)
            .filter(
                AttendanceEvent.employee_id == employee_id,
                AttendanceEvent.camera_id == camera_id,
                AttendanceEvent.event_type == event_type,
                AttendanceEvent.event_timestamp.between(time_lower, time_upper)
            )
            .first()
        )
        return recent_event is not None

    def get_events_for_employee_and_date(
        self, employee_id: int, target_date: date
    ) -> List[AttendanceEvent]:
        start_of_day = datetime.combine(target_date, datetime.min.time())
        end_of_day = datetime.combine(target_date, datetime.max.time())
        return (
            self.db.query(AttendanceEvent)
            .filter(
                AttendanceEvent.employee_id == employee_id,
                AttendanceEvent.processing_status != "REJECTED",
                AttendanceEvent.event_timestamp.between(start_of_day, end_of_day)
            )
            .order_by(AttendanceEvent.event_timestamp.asc())
            .all()
        )

    def get_recent_live_events(self, limit: int = 25) -> List[AttendanceEvent]:
        return (
            self.db.query(AttendanceEvent)
            .order_by(AttendanceEvent.event_timestamp.desc())
            .limit(limit)
            .all()
        )

    def get_filtered_events(
        self,
        employee_id: Optional[int] = None,
        event_type: Optional[str] = None,
        camera_id: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        status: Optional[str] = None,
        skip: int = 0,
        limit: int = 100
    ) -> Tuple[List[AttendanceEvent], int]:
        query = self.db.query(AttendanceEvent)
        if employee_id:
            query = query.filter(AttendanceEvent.employee_id == employee_id)
        if event_type:
            query = query.filter(AttendanceEvent.event_type == event_type)
        if camera_id:
            query = query.filter(AttendanceEvent.camera_id == camera_id)
        if start_date:
            start_dt = datetime.combine(start_date, datetime.min.time())
            query = query.filter(AttendanceEvent.event_timestamp >= start_dt)
        if end_date:
            end_dt = datetime.combine(end_date, datetime.max.time())
            query = query.filter(AttendanceEvent.event_timestamp <= end_dt)
        if status:
            query = query.filter(AttendanceEvent.processing_status == status)

        total = query.count()
        events = query.order_by(AttendanceEvent.event_timestamp.desc()).offset(skip).limit(limit).all()
        return events, total

    # Daily Attendance Records
    def get_daily_record(self, employee_id: int, record_date: date) -> Optional[DailyAttendanceRecord]:
        return (
            self.db.query(DailyAttendanceRecord)
            .filter(
                DailyAttendanceRecord.employee_id == employee_id,
                DailyAttendanceRecord.record_date == record_date
            )
            .first()
        )

    def upsert_daily_record(self, record_data: dict) -> DailyAttendanceRecord:
        emp_id = record_data["employee_id"]
        rec_date = record_data["record_date"]
        existing = self.get_daily_record(emp_id, rec_date)
        if existing:
            for k, v in record_data.items():
                setattr(existing, k, v)
            existing.last_calculated_at = datetime.utcnow()
            self.db.commit()
            self.db.refresh(existing)
            return existing
        else:
            new_record = DailyAttendanceRecord(**record_data)
            self.db.add(new_record)
            self.db.commit()
            self.db.refresh(new_record)
            return new_record

    def get_daily_records_for_date(
        self,
        record_date: date,
        department: Optional[str] = None,
        status: Optional[str] = None
    ) -> List[DailyAttendanceRecord]:
        query = (
            self.db.query(DailyAttendanceRecord)
            .join(Employee)
            .filter(DailyAttendanceRecord.record_date == record_date)
        )
        if department:
            query = query.filter(Employee.department == department)
        if status:
            query = query.filter(DailyAttendanceRecord.status == status)
        return query.order_by(Employee.full_name.asc()).all()

    def get_daily_records_range(
        self,
        start_date: date,
        end_date: date,
        employee_id: Optional[int] = None
    ) -> List[DailyAttendanceRecord]:
        query = (
            self.db.query(DailyAttendanceRecord)
            .filter(DailyAttendanceRecord.record_date.between(start_date, end_date))
        )
        if employee_id:
            query = query.filter(DailyAttendanceRecord.employee_id == employee_id)
        return query.order_by(DailyAttendanceRecord.record_date.desc()).all()

    def get_today_stats(self, today: date) -> dict:
        """
        Calculates overview metrics for today:
        - active_employees
        - currently_inside
        - confirmed_entries_today
        - confirmed_exits_today
        - late_arrivals_today
        - incomplete_records_today
        """
        active_emp_count = self.db.query(Employee).filter(Employee.is_active == True).count()

        start_dt = datetime.combine(today, datetime.min.time())
        end_dt = datetime.combine(today, datetime.max.time())

        entries_today = (
            self.db.query(AttendanceEvent)
            .filter(
                AttendanceEvent.event_timestamp.between(start_dt, end_dt),
                AttendanceEvent.event_type == "ENTRY",
                AttendanceEvent.processing_status == "CONFIRMED"
            )
            .count()
        )

        exits_today = (
            self.db.query(AttendanceEvent)
            .filter(
                AttendanceEvent.event_timestamp.between(start_dt, end_dt),
                AttendanceEvent.event_type == "EXIT",
                AttendanceEvent.processing_status == "CONFIRMED"
            )
            .count()
        )

        daily_records = self.get_daily_records_for_date(today)
        late_count = sum(1 for r in daily_records if r.is_late)
        incomplete_count = sum(1 for r in daily_records if r.status == "INCOMPLETE")

        # Determine currently inside: for each active employee who had an event today,
        # their most recent event was an ENTRY.
        currently_inside = 0
        active_employees = self.db.query(Employee).filter(Employee.is_active == True).all()
        for emp in active_employees:
            last_event = (
                self.db.query(AttendanceEvent)
                .filter(
                    AttendanceEvent.employee_id == emp.id,
                    AttendanceEvent.event_timestamp.between(start_dt, end_dt),
                    AttendanceEvent.processing_status != "REJECTED"
                )
                .order_by(AttendanceEvent.event_timestamp.desc())
                .first()
            )
            if last_event and last_event.event_type == "ENTRY":
                currently_inside += 1

        return {
            "active_employees": active_emp_count,
            "currently_inside": currently_inside,
            "confirmed_entries_today": entries_today,
            "confirmed_exits_today": exits_today,
            "late_arrivals": late_count,
            "incomplete_records": incomplete_count
        }
