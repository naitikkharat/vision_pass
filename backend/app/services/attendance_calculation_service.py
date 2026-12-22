from datetime import datetime, date, time, timedelta
from typing import List, Optional, Dict, Any, Tuple
from sqlalchemy.orm import Session
from app.models import AttendanceEvent, DailyAttendanceRecord, Employee, ShiftSchedule
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.employee_repository import EmployeeRepository
from app.repositories.shift_repository import ShiftRepository

def format_duration(seconds: int) -> str:
    if seconds <= 0:
        return "0h 0m"
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    return f"{hours}h {minutes}m"

class AttendanceCalculationService:
    def __init__(self, db: Session):
        self.db = db
        self.attendance_repo = AttendanceRepository(db)
        self.employee_repo = EmployeeRepository(db)
        self.shift_repo = ShiftRepository(db)

    def calculate_employee_day(
        self,
        employee_id: int,
        target_date: date
    ) -> DailyAttendanceRecord:
        """
        Calculates all attendance metrics for an employee on a given day:
        - First arrival, final departure
        - Gross elapsed time
        - Net time inside
        - Time outside between departures and re-entries
        - Lateness and early departure
        - Incomplete record detection
        """
        employee = self.employee_repo.get_by_id(employee_id)
        if not employee:
            raise ValueError(f"Employee {employee_id} not found")

        # Resolve employee shift schedule
        shift = None
        if employee.shift_schedule_id:
            shift = self.shift_repo.get_by_id(employee.shift_schedule_id)
        if not shift:
            shift = self.shift_repo.get_default_shift()

        # Fetch events for target date
        events = self.attendance_repo.get_events_for_employee_and_date(employee_id, target_date)

        total_entries = sum(1 for e in events if e.event_type == "ENTRY")
        total_exits = sum(1 for e in events if e.event_type == "EXIT")

        if not events:
            # Check existing manual record if any
            existing = self.attendance_repo.get_daily_record(employee_id, target_date)
            if existing and existing.is_manually_corrected:
                return existing

            record_data = {
                "employee_id": employee_id,
                "record_date": target_date,
                "shift_id": shift.id if shift else None,
                "first_arrival": None,
                "final_departure": None,
                "gross_elapsed_seconds": 0,
                "net_time_inside_seconds": 0,
                "time_outside_seconds": 0,
                "total_entries": 0,
                "total_exits": 0,
                "is_late": False,
                "late_minutes": 0,
                "is_early_departure": False,
                "early_departure_minutes": 0,
                "status": "ABSENT",
                "is_manually_corrected": False
            }
            return self.attendance_repo.upsert_daily_record(record_data)

        # Pair events
        first_arrival: Optional[datetime] = None
        final_departure: Optional[datetime] = None

        inside_intervals: List[Tuple[datetime, datetime]] = []
        outside_intervals: List[Tuple[datetime, datetime]] = []

        current_entry: Optional[datetime] = None
        last_exit: Optional[datetime] = None
        has_sequence_anomaly = False

        for ev in events:
            if ev.event_type == "ENTRY":
                if first_arrival is None:
                    first_arrival = ev.event_timestamp

                if last_exit is not None:
                    # Interval outside between last exit and this entry
                    if ev.event_timestamp > last_exit:
                        outside_intervals.append((last_exit, ev.event_timestamp))

                if current_entry is not None:
                    # Two entries without exit in between
                    has_sequence_anomaly = True

                current_entry = ev.event_timestamp
                last_exit = None

            elif ev.event_type == "EXIT":
                if current_entry is not None:
                    # Completed entry-to-exit interval
                    if ev.event_timestamp > current_entry:
                        inside_intervals.append((current_entry, ev.event_timestamp))
                    last_exit = ev.event_timestamp
                    final_departure = ev.event_timestamp
                    current_entry = None
                else:
                    # Exit without preceding entry
                    has_sequence_anomaly = True
                    final_departure = ev.event_timestamp
                    last_exit = ev.event_timestamp

        # If current_entry is still open (unmatched entry), record is incomplete
        is_incomplete = False
        if current_entry is not None or has_sequence_anomaly or (total_entries != total_exits):
            is_incomplete = True

        # Compute durations
        net_inside_sec = int(sum((end - start).total_seconds() for start, end in inside_intervals))
        outside_sec = int(sum((end - start).total_seconds() for start, end in outside_intervals))

        gross_sec = 0
        if first_arrival and final_departure and final_departure > first_arrival:
            gross_sec = int((final_departure - first_arrival).total_seconds())
        elif first_arrival and not final_departure:
            # If no final exit, do not fabricate gross time
            gross_sec = 0

        # Lateness & Early Departure Calculations against shift
        is_late = False
        late_min = 0
        is_early_dep = False
        early_dep_min = 0

        if shift and first_arrival:
            try:
                shift_h, shift_m, shift_s = map(int, shift.start_time.split(":"))
                shift_start_dt = datetime.combine(target_date, time(shift_h, shift_m, shift_s))
                grace_limit_dt = shift_start_dt + timedelta(minutes=shift.grace_period_minutes)

                if first_arrival > grace_limit_dt:
                    is_late = True
                    late_min = max(0, int((first_arrival - shift_start_dt).total_seconds() / 60))
            except Exception:
                pass

        if shift and final_departure and not is_incomplete:
            try:
                end_h, end_m, end_s = map(int, shift.end_time.split(":"))
                shift_end_dt = datetime.combine(target_date, time(end_h, end_m, end_s))
                if shift.is_overnight and end_h < shift_h:
                    shift_end_dt += timedelta(days=1)

                early_threshold_dt = shift_end_dt - timedelta(minutes=shift.early_exit_threshold_minutes)

                if final_departure < early_threshold_dt:
                    is_early_dep = True
                    early_dep_min = max(0, int((shift_end_dt - final_departure).total_seconds() / 60))
            except Exception:
                pass

        # Status determination
        if is_incomplete:
            record_status = "INCOMPLETE"
        elif total_entries > 0:
            record_status = "PRESENT"
        else:
            record_status = "ABSENT"

        # Check if already manually corrected
        existing_record = self.attendance_repo.get_daily_record(employee_id, target_date)
        if existing_record and existing_record.is_manually_corrected:
            record_status = "CORRECTED"

        record_data = {
            "employee_id": employee_id,
            "record_date": target_date,
            "shift_id": shift.id if shift else None,
            "first_arrival": first_arrival,
            "final_departure": final_departure,
            "gross_elapsed_seconds": gross_sec,
            "net_time_inside_seconds": net_inside_sec,
            "time_outside_seconds": outside_sec,
            "total_entries": total_entries,
            "total_exits": total_exits,
            "is_late": is_late,
            "late_minutes": late_min,
            "is_early_departure": is_early_dep,
            "early_departure_minutes": early_dep_min,
            "status": record_status,
            "is_manually_corrected": existing_record.is_manually_corrected if existing_record else False,
            "correction_notes": existing_record.correction_notes if existing_record else None
        }

        return self.attendance_repo.upsert_daily_record(record_data)

    def recalculate_all_for_date(self, target_date: date):
        employees = self.employee_repo.get_active_employees()
        records = []
        for emp in employees:
            rec = self.calculate_employee_day(emp.id, target_date)
            records.append(rec)
        return records
