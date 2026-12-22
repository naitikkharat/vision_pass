import os
import sys
import json
from pathlib import Path
from datetime import datetime, date, timedelta
import cv2

# Add backend to sys.path
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app.database import Base, engine, SessionLocal
from app.config import settings
from app.models import (
    AdminUser, ShiftSchedule, Employee, FaceEnrollment, CameraConfig,
    AttendanceEvent, DailyAttendanceRecord, AuditLog
)
from app.services.auth_service import hash_password
from app.services.face_recognition_service import face_recognition_service
from app.services.attendance_calculation_service import AttendanceCalculationService
from scripts.generate_sample_video import generate_cctv_sample_video

def seed_database():
    print("[Seed] Initializing database schema...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # 1. Seed Video and Portraits
        print("[Seed] Generating synthetic CCTV footage and employee face portraits...")
        generate_cctv_sample_video()

        # 2. Seed Admin User
        admin = db.query(AdminUser).filter(AdminUser.username == "admin").first()
        if not admin:
            admin = AdminUser(
                username="admin",
                email="admin@company.com",
                full_name="System Administrator",
                hashed_password=hash_password("admin123"),
                role="SUPERADMIN",
                is_active=True
            )
            db.add(admin)
            db.commit()
            print("[Seed] Created Administrator: admin / admin123")

        # 3. Seed Shift Schedules
        shifts_data = [
            {
                "name": "General Shift",
                "code": "GENERAL",
                "start_time": "09:00:00",
                "end_time": "18:00:00",
                "grace_period_minutes": 15,
                "early_exit_threshold_minutes": 15,
                "working_days": "MON,TUE,WED,THU,FRI",
                "break_duration_minutes": 60,
                "is_overnight": False,
                "is_default": True
            },
            {
                "name": "Morning Shift",
                "code": "MORNING",
                "start_time": "08:00:00",
                "end_time": "16:30:00",
                "grace_period_minutes": 10,
                "early_exit_threshold_minutes": 10,
                "working_days": "MON,TUE,WED,THU,FRI",
                "break_duration_minutes": 45,
                "is_overnight": False,
                "is_default": False
            },
            {
                "name": "Night Shift (Overnight)",
                "code": "NIGHT",
                "start_time": "21:00:00",
                "end_time": "06:00:00",
                "grace_period_minutes": 15,
                "early_exit_threshold_minutes": 15,
                "working_days": "MON,TUE,WED,THU,FRI,SAT",
                "break_duration_minutes": 60,
                "is_overnight": True,
                "is_default": False
            }
        ]

        created_shifts = {}
        for s_info in shifts_data:
            existing_shift = db.query(ShiftSchedule).filter(ShiftSchedule.code == s_info["code"]).first()
            if not existing_shift:
                shift_obj = ShiftSchedule(**s_info)
                db.add(shift_obj)
                db.commit()
                db.refresh(shift_obj)
                created_shifts[s_info["code"]] = shift_obj
            else:
                created_shifts[s_info["code"]] = existing_shift

        general_shift_id = created_shifts["GENERAL"].id

        # 4. Seed Camera
        cam = db.query(CameraConfig).filter(CameraConfig.camera_id == "CAM_ENTRANCE_01").first()
        sample_vid = str(settings.VIDEO_DIR / "sample_entrance.mp4")
        if not cam:
            cam = CameraConfig(
                camera_id="CAM_ENTRANCE_01",
                name="Main Entrance CCTV",
                source_type="VIDEO_FILE",
                video_file_path=sample_vid,
                is_enabled=True,
                is_running=False,
                connection_status="DISCONNECTED",
                crossing_line=[100, 240, 540, 240],
                entry_direction="TOP_TO_BOTTOM",
                confidence_threshold=0.60,
                cooldown_seconds=15
            )
            db.add(cam)
            db.commit()
            print("[Seed] Created Camera: CAM_ENTRANCE_01")
        else:
            cam.video_file_path = sample_vid
            db.commit()

        # 5. Seed Employees & Biometrics
        employees_to_seed = [
            {
                "employee_code": "EMP001",
                "full_name": "Alice Johnson",
                "department": "Engineering",
                "email": "alice.j@company.com",
                "phone": "+1 555-0101",
                "portrait_file": "alice_portrait.jpg"
            },
            {
                "employee_code": "EMP002",
                "full_name": "Bob Smith",
                "department": "Product Design",
                "email": "bob.s@company.com",
                "phone": "+1 555-0102",
                "portrait_file": "bob_portrait.jpg"
            },
            {
                "employee_code": "EMP003",
                "full_name": "Carol White",
                "department": "Operations",
                "email": "carol.w@company.com",
                "phone": "+1 555-0103",
                "portrait_file": "carol_portrait.jpg"
            },
            {
                "employee_code": "EMP004",
                "full_name": "David Miller",
                "department": "Human Resources",
                "email": "david.m@company.com",
                "phone": "+1 555-0104",
                "portrait_file": None
            }
        ]

        for emp_meta in employees_to_seed:
            existing_emp = db.query(Employee).filter(Employee.employee_code == emp_meta["employee_code"]).first()
            if not existing_emp:
                emp = Employee(
                    employee_code=emp_meta["employee_code"],
                    full_name=emp_meta["full_name"],
                    department=emp_meta["department"],
                    email=emp_meta["email"],
                    phone=emp_meta["phone"],
                    is_active=True,
                    shift_schedule_id=general_shift_id
                )
                db.add(emp)
                db.commit()
                db.refresh(emp)
                print(f"[Seed] Created employee {emp.full_name} ({emp.employee_code})")

                # Enroll face biometric if portrait exists
                if emp_meta["portrait_file"]:
                    port_path = settings.FACE_DIR / emp_meta["portrait_file"]
                    if port_path.exists():
                        with open(port_path, "rb") as f:
                            img_bytes = f.read()
                        valid, msg, face_crop, emb, quality = face_recognition_service.validate_and_enroll_image(img_bytes)
                        if valid and emb:
                            enrollment = FaceEnrollment(
                                employee_id=emp.id,
                                embedding_json=json.dumps(emb),
                                photo_path=f"faces/{emp_meta['portrait_file']}",
                                quality_score=quality,
                                model_name="YuNet+SFace",
                                is_active=True
                            )
                            db.add(enrollment)
                            db.commit()
                            print(f"[Seed] Enrolled face biometric for {emp.full_name} (Quality score: {quality})")

        # 6. Seed Sample Attendance Events for Yesterday and Today
        today = date.today()
        yesterday = today - timedelta(days=1)

        emp_alice = db.query(Employee).filter(Employee.employee_code == "EMP001").first()
        emp_bob = db.query(Employee).filter(Employee.employee_code == "EMP002").first()
        emp_carol = db.query(Employee).filter(Employee.employee_code == "EMP003").first()

        # Yesterday's events (Completed full cycle with lunch break)
        if emp_alice and db.query(AttendanceEvent).filter(AttendanceEvent.employee_id == emp_alice.id).count() == 0:
            hist_events = [
                # Alice: 09:05 AM In (On-time), 01:00 PM Out, 01:45 PM In, 06:15 PM Out
                (emp_alice.id, "ENTRY", datetime.combine(yesterday, datetime.min.time()) + timedelta(hours=9, minutes=5)),
                (emp_alice.id, "EXIT", datetime.combine(yesterday, datetime.min.time()) + timedelta(hours=13, minutes=0)),
                (emp_alice.id, "ENTRY", datetime.combine(yesterday, datetime.min.time()) + timedelta(hours=13, minutes=45)),
                (emp_alice.id, "EXIT", datetime.combine(yesterday, datetime.min.time()) + timedelta(hours=18, minutes=15)),
                # Bob: 09:35 AM In (LATE by 20m after grace), 05:40 PM Out (EARLY departure by 5m)
                (emp_bob.id, "ENTRY", datetime.combine(yesterday, datetime.min.time()) + timedelta(hours=9, minutes=35)),
                (emp_bob.id, "EXIT", datetime.combine(yesterday, datetime.min.time()) + timedelta(hours=17, minutes=40)),
                # Carol: 08:55 AM In, no exit recorded (INCOMPLETE test case)
                (emp_carol.id, "ENTRY", datetime.combine(yesterday, datetime.min.time()) + timedelta(hours=8, minutes=55)),
            ]

            for e_emp_id, e_type, e_time in hist_events:
                ev = AttendanceEvent(
                    employee_id=e_emp_id,
                    camera_id="CAM_ENTRANCE_01",
                    event_type=e_type,
                    event_timestamp=e_time,
                    confidence=0.92,
                    processing_status="CONFIRMED"
                )
                db.add(ev)
            db.commit()

            # Run calculation service for yesterday
            calc = AttendanceCalculationService(db)
            calc.calculate_employee_day(emp_alice.id, yesterday)
            calc.calculate_employee_day(emp_bob.id, yesterday)
            calc.calculate_employee_day(emp_carol.id, yesterday)
            print("[Seed] Generated yesterday's attendance history and calculations.")

        # Seed initial audit log
        audit = AuditLog(
            action_type="SYSTEM_INIT",
            performed_by="SYSTEM",
            entity_type="Database",
            reason="System initialization and database seed completed successfully."
        )
        db.add(audit)
        db.commit()

        print("[Seed] Successfully completed database seeding!")
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
