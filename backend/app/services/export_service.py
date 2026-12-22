import io
from datetime import date
from typing import List
import pandas as pd
from app.models import DailyAttendanceRecord, AttendanceEvent
from app.services.attendance_calculation_service import format_duration

class ExportService:
    @staticmethod
    def export_daily_summary_csv(records: List[DailyAttendanceRecord]) -> str:
        data = []
        for r in records:
            emp = r.employee
            data.append({
                "Date": r.record_date.strftime("%Y-%m-%d"),
                "Employee ID": emp.employee_code if emp else "",
                "Full Name": emp.full_name if emp else "",
                "Department": emp.department if emp else "",
                "First Arrival": r.first_arrival.strftime("%Y-%m-%d %H:%M:%S") if r.first_arrival else "-",
                "Final Departure": r.final_departure.strftime("%Y-%m-%d %H:%M:%S") if r.final_departure else "-",
                "Gross Elapsed": format_duration(r.gross_elapsed_seconds),
                "Net Time Inside": format_duration(r.net_time_inside_seconds),
                "Time Outside": format_duration(r.time_outside_seconds),
                "Total Entries": r.total_entries,
                "Total Exits": r.total_exits,
                "Late Arrival": "Yes" if r.is_late else "No",
                "Late Minutes": r.late_minutes,
                "Early Departure": "Yes" if r.is_early_departure else "No",
                "Early Minutes": r.early_departure_minutes,
                "Status": r.status,
                "Manually Corrected": "Yes" if r.is_manually_corrected else "No",
                "Correction Reason": r.correction_notes or ""
            })
        df = pd.DataFrame(data)
        return df.to_csv(index=False)

    @staticmethod
    def export_daily_summary_excel(records: List[DailyAttendanceRecord]) -> bytes:
        data = []
        for r in records:
            emp = r.employee
            data.append({
                "Date": r.record_date.strftime("%Y-%m-%d"),
                "Employee ID": emp.employee_code if emp else "",
                "Full Name": emp.full_name if emp else "",
                "Department": emp.department if emp else "",
                "First Arrival": r.first_arrival.strftime("%Y-%m-%d %H:%M:%S") if r.first_arrival else "-",
                "Final Departure": r.final_departure.strftime("%Y-%m-%d %H:%M:%S") if r.final_departure else "-",
                "Gross Elapsed": format_duration(r.gross_elapsed_seconds),
                "Net Time Inside": format_duration(r.net_time_inside_seconds),
                "Time Outside": format_duration(r.time_outside_seconds),
                "Total Entries": r.total_entries,
                "Total Exits": r.total_exits,
                "Late Arrival": "Yes" if r.is_late else "No",
                "Late Minutes": r.late_minutes,
                "Early Departure": "Yes" if r.is_early_departure else "No",
                "Early Minutes": r.early_departure_minutes,
                "Status": r.status,
                "Manually Corrected": "Yes" if r.is_manually_corrected else "No",
                "Correction Reason": r.correction_notes or ""
            })
        df = pd.DataFrame(data)
        buffer = io.BytesIO()
        with pd.ExcelWriter(buffer, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name='Daily Attendance Summary')
        return buffer.getvalue()

    @staticmethod
    def export_events_csv(events: List[AttendanceEvent]) -> str:
        data = []
        for e in events:
            emp = e.employee
            data.append({
                "Event UUID": e.event_uuid,
                "Timestamp": e.event_timestamp.strftime("%Y-%m-%d %H:%M:%S"),
                "Employee ID": emp.employee_code if emp else "Unknown",
                "Employee Name": emp.full_name if emp else "Unknown",
                "Event Type": e.event_type,
                "Camera ID": e.camera_id,
                "Match Confidence": f"{e.confidence:.2f}",
                "Track ID": e.track_id or "",
                "Status": e.processing_status
            })
        df = pd.DataFrame(data)
        return df.to_csv(index=False)

    @staticmethod
    def export_events_excel(events: List[AttendanceEvent]) -> bytes:
        data = []
        for e in events:
            emp = e.employee
            data.append({
                "Event UUID": e.event_uuid,
                "Timestamp": e.event_timestamp.strftime("%Y-%m-%d %H:%M:%S"),
                "Employee ID": emp.employee_code if emp else "Unknown",
                "Employee Name": emp.full_name if emp else "Unknown",
                "Event Type": e.event_type,
                "Camera ID": e.camera_id,
                "Match Confidence": f"{e.confidence:.2f}",
                "Track ID": e.track_id or "",
                "Status": e.processing_status
            })
        df = pd.DataFrame(data)
        buffer = io.BytesIO()
        with pd.ExcelWriter(buffer, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name='Attendance Events')
        return buffer.getvalue()

export_service = ExportService()
