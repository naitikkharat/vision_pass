import unittest
import os
import sys
from pathlib import Path

# Add backend directory to path
backend_path = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_path))

from datetime import datetime, date, timedelta
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import (
    Employee, ShiftSchedule, AttendanceEvent, DailyAttendanceRecord,
    CameraConfig, AdminUser, AuditLog, PendingReview
)
from app.services.auth_service import hash_password, verify_password, create_access_token, decode_access_token
from app.services.attendance_calculation_service import AttendanceCalculationService, format_duration
from app.services.person_tracker import PersonTracker, calculate_signed_distance
from app.services.face_recognition_service import face_recognition_service
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.audit_repository import AuditRepository
from app.services.export_service import export_service

class AttendanceSystemTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Use in-memory SQLite for high-speed unit testing
        cls.engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        cls.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=cls.engine)
        Base.metadata.create_all(bind=cls.engine)

    def setUp(self):
        self.db = self.SessionLocal()
        # Create test shift
        self.shift = ShiftSchedule(
            name="Test General Shift",
            code="TEST_GEN",
            start_time="09:00:00",
            end_time="18:00:00",
            grace_period_minutes=15,
            early_exit_threshold_minutes=15,
            is_default=True
        )
        self.db.add(self.shift)
        self.db.commit()

        # Create test employee
        self.emp = Employee(
            employee_code="TEST_EMP_01",
            full_name="Test Alice",
            department="QA",
            shift_schedule_id=self.shift.id,
            is_active=True
        )
        self.db.add(self.emp)
        self.db.commit()

    def tearDown(self):
        self.db.query(AttendanceEvent).delete()
        self.db.query(DailyAttendanceRecord).delete()
        self.db.query(Employee).delete()
        self.db.query(ShiftSchedule).delete()
        self.db.query(AuditLog).delete()
        self.db.commit()
        self.db.close()

    def test_01_auth_and_password_hashing(self):
        pwd = "securepassword123"
        hashed = hash_password(pwd)
        self.assertTrue(verify_password(pwd, hashed))
        self.assertFalse(verify_password("wrongpassword", hashed))

        token = create_access_token({"sub": "admin_test", "role": "ADMIN"})
        decoded = decode_access_token(token)
        self.assertIsNotNone(decoded)
        self.assertEqual(decoded["sub"], "admin_test")

    def test_02_attendance_calculations_normal_day(self):
        """
        Tests the exact prompt example:
        - Entry: 09:10 AM
        - Exit: 01:00 PM
        - Re-entry: 01:45 PM
        - Final exit: 06:15 PM
        Expected:
        - Gross elapsed: 9 hours 5 minutes (32700 sec)
        - Net inside: 8 hours 20 minutes (30000 sec)
        - Time outside: 45 minutes (2700 sec)
        - Late: False (within 09:15 grace limit)
        - Early departure: False (exited after 18:00)
        """
        test_date = date(2026, 10, 1)
        events = [
            ("ENTRY", datetime(2026, 10, 1, 9, 10, 0)),
            ("EXIT", datetime(2026, 10, 1, 13, 0, 0)),
            ("ENTRY", datetime(2026, 10, 1, 13, 45, 0)),
            ("EXIT", datetime(2026, 10, 1, 18, 15, 0)),
        ]
        for ev_type, dt in events:
            ev = AttendanceEvent(
                employee_id=self.emp.id,
                camera_id="CAM_TEST",
                event_type=ev_type,
                event_timestamp=dt,
                confidence=0.95
            )
            self.db.add(ev)
        self.db.commit()

        calc = AttendanceCalculationService(self.db)
        record = calc.calculate_employee_day(self.emp.id, test_date)

        self.assertEqual(record.status, "PRESENT")
        self.assertEqual(record.gross_elapsed_seconds, 9 * 3600 + 5 * 60)
        self.assertEqual(record.net_time_inside_seconds, 8 * 3600 + 20 * 60)
        self.assertEqual(record.time_outside_seconds, 45 * 60)
        self.assertFalse(record.is_late)
        self.assertFalse(record.is_early_departure)
        self.assertEqual(format_duration(record.gross_elapsed_seconds), "9h 5m")
        self.assertEqual(format_duration(record.net_time_inside_seconds), "8h 20m")
        self.assertEqual(format_duration(record.time_outside_seconds), "0h 45m")

    def test_03_late_arrival_and_early_departure(self):
        """
        Arrival at 09:30 (shift is 09:00 with 15m grace -> late by 30 mins)
        Departure at 17:30 (shift ends 18:00 with 15m threshold -> early by 30 mins)
        """
        test_date = date(2026, 10, 2)
        self.db.add(AttendanceEvent(
            employee_id=self.emp.id, camera_id="CAM_TEST",
            event_type="ENTRY", event_timestamp=datetime(2026, 10, 2, 9, 30, 0), confidence=0.9
        ))
        self.db.add(AttendanceEvent(
            employee_id=self.emp.id, camera_id="CAM_TEST",
            event_type="EXIT", event_timestamp=datetime(2026, 10, 2, 17, 30, 0), confidence=0.9
        ))
        self.db.commit()

        calc = AttendanceCalculationService(self.db)
        record = calc.calculate_employee_day(self.emp.id, test_date)

        self.assertTrue(record.is_late)
        self.assertEqual(record.late_minutes, 30)
        self.assertTrue(record.is_early_departure)
        self.assertEqual(record.early_departure_minutes, 30)

    def test_04_incomplete_record_handling(self):
        """
        Employee enters but has no exit recorded.
        Must explicitly mark INCOMPLETE, not invent timestamps!
        """
        test_date = date(2026, 10, 3)
        self.db.add(AttendanceEvent(
            employee_id=self.emp.id, camera_id="CAM_TEST",
            event_type="ENTRY", event_timestamp=datetime(2026, 10, 3, 9, 0, 0), confidence=0.9
        ))
        self.db.commit()

        calc = AttendanceCalculationService(self.db)
        record = calc.calculate_employee_day(self.emp.id, test_date)

        self.assertEqual(record.status, "INCOMPLETE")
        self.assertIsNone(record.final_departure)
        self.assertEqual(record.gross_elapsed_seconds, 0)

    def test_05_duplicate_event_suppression(self):
        """
        Check that duplicate events within cooldown and exact replay are detected.
        """
        repo = AttendanceRepository(self.db)
        t0 = datetime(2026, 10, 4, 10, 0, 0)
        self.db.add(AttendanceEvent(
            employee_id=self.emp.id, camera_id="CAM_01",
            event_type="ENTRY", event_timestamp=t0, confidence=0.9
        ))
        self.db.commit()

        # Exact timestamp duplicate
        self.assertTrue(repo.is_duplicate_event(self.emp.id, "CAM_01", "ENTRY", t0, cooldown_seconds=15))

        # Within cooldown (e.g. 5 seconds later)
        t_soon = t0 + timedelta(seconds=5)
        self.assertTrue(repo.is_duplicate_event(self.emp.id, "CAM_01", "ENTRY", t_soon, cooldown_seconds=15))

        # Outside cooldown (e.g. 60 seconds later)
        t_later = t0 + timedelta(seconds=60)
        self.assertFalse(repo.is_duplicate_event(self.emp.id, "CAM_01", "ENTRY", t_later, cooldown_seconds=15))

    def test_06_virtual_line_crossing_and_direction(self):
        """
        Tests virtual line traversal mathematics:
        Crossing from Top to Bottom should be ENTRY.
        Crossing from Bottom to Top should be EXIT.
        """
        line = [100, 200, 500, 200]  # Horizontal line at y=200
        # Point above line
        p_above = (300, 150)
        # Point below line
        p_below = (300, 250)

        d_above = calculate_signed_distance(p_above, line)
        d_below = calculate_signed_distance(p_below, line)

        # Opposite signs indicate opposite sides of the line
        self.assertTrue((d_above < 0 and d_below > 0) or (d_above > 0 and d_below < 0))

        # Test PersonTracker crossing check
        tracker = PersonTracker(cooldown_seconds=10)
        # Register track moving down
        tracker.update([{'bbox': (280, 140, 40, 40)}])
        track_id = list(tracker.tracks.keys())[0]
        # Simulate walking down
        tracker.update([{'bbox': (280, 180, 40, 40)}])
        tracker.update([{'bbox': (280, 240, 40, 40)}])
        
        events = tracker.check_virtual_line_crossings(line, entry_direction="TOP_TO_BOTTOM")
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0]["event_type"], "ENTRY")

    def test_07_manual_correction_and_audit_logging(self):
        """
        Tests manual attendance correction requiring audit trail.
        """
        audit_repo = AuditRepository(self.db)
        audit_log = audit_repo.log_action(
            action_type="ATTENDANCE_CORRECTION",
            entity_type="DailyAttendanceRecord",
            performed_by="admin",
            entity_id=f"{self.emp.id}_2026-10-05",
            original_values={"status": "INCOMPLETE"},
            updated_values={"status": "CORRECTED", "final_departure": "18:00:00"},
            reason="Employee card was not recognized on departure gate due to backlighting."
        )

        self.assertIsNotNone(audit_log.id)
        self.assertEqual(audit_log.performed_by, "admin")
        self.assertIn("backlighting", audit_log.reason)

    def test_08_exports_generation(self):
        """
        Tests CSV and Excel generation for Daily Attendance records.
        """
        rec = DailyAttendanceRecord(
            employee_id=self.emp.id,
            record_date=date(2026, 10, 1),
            shift_id=self.shift.id,
            first_arrival=datetime(2026, 10, 1, 9, 0, 0),
            final_departure=datetime(2026, 10, 1, 18, 0, 0),
            gross_elapsed_seconds=32400,
            net_time_inside_seconds=32400,
            time_outside_seconds=0,
            total_entries=1,
            total_exits=1,
            status="PRESENT"
        )
        self.db.add(rec)
        self.db.commit()

        csv_out = export_service.export_daily_summary_csv([rec])
        self.assertIn("Test Alice", csv_out)
        self.assertIn("9h 0m", csv_out)

        excel_bytes = export_service.export_daily_summary_excel([rec])
        self.assertTrue(len(excel_bytes) > 100)

if __name__ == "__main__":
    unittest.main()
