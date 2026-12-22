import uuid
from datetime import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, Date, ForeignKey, Text, JSON
)
from sqlalchemy.orm import relationship
from app.database import Base

def generate_uuid():
    return str(uuid.uuid4())

class AdminUser(Base):
    __tablename__ = "admin_users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    full_name = Column(String(100), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default="ADMIN")  # SUPERADMIN, ADMIN, VIEWER
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class ShiftSchedule(Base):
    __tablename__ = "shift_schedules"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    code = Column(String(20), unique=True, nullable=False)
    start_time = Column(String(8), nullable=False, default="09:00:00")  # HH:MM:SS
    end_time = Column(String(8), nullable=False, default="18:00:00")    # HH:MM:SS
    grace_period_minutes = Column(Integer, default=15)
    early_exit_threshold_minutes = Column(Integer, default=15)
    working_days = Column(String(50), default="MON,TUE,WED,THU,FRI")
    break_duration_minutes = Column(Integer, default=60)
    is_overnight = Column(Boolean, default=False)
    is_default = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    employees = relationship("Employee", back_populates="shift_schedule")

class Employee(Base):
    __tablename__ = "employees"

    id = Column(Integer, primary_key=True, index=True)
    employee_code = Column(String(50), unique=True, index=True, nullable=False)
    full_name = Column(String(100), nullable=False, index=True)
    department = Column(String(100), default="General")
    email = Column(String(100), nullable=True)
    phone = Column(String(20), nullable=True)
    is_active = Column(Boolean, default=True)
    shift_schedule_id = Column(Integer, ForeignKey("shift_schedules.id"), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    shift_schedule = relationship("ShiftSchedule", back_populates="employees")
    face_enrollments = relationship("FaceEnrollment", back_populates="employee", cascade="all, delete-orphan")
    attendance_events = relationship("AttendanceEvent", back_populates="employee")
    daily_records = relationship("DailyAttendanceRecord", back_populates="employee")

class FaceEnrollment(Base):
    __tablename__ = "face_enrollments"

    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=False, index=True)
    embedding_json = Column(Text, nullable=False)  # JSON-serialized list of floats
    photo_path = Column(String(255), nullable=True)
    quality_score = Column(Float, default=1.0)
    model_name = Column(String(50), default="SFace")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    employee = relationship("Employee", back_populates="face_enrollments")

class CameraConfig(Base):
    __tablename__ = "camera_configs"

    id = Column(Integer, primary_key=True, index=True)
    camera_id = Column(String(50), unique=True, index=True, nullable=False)
    name = Column(String(100), nullable=False)
    source_type = Column(String(20), default="VIDEO_FILE")  # VIDEO_FILE, RTSP_STREAM, WEBCAM
    video_file_path = Column(String(255), nullable=True)
    stream_url = Column(String(255), nullable=True)
    is_enabled = Column(Boolean, default=True)
    is_running = Column(Boolean, default=False)
    connection_status = Column(String(20), default="DISCONNECTED")  # CONNECTED, DISCONNECTED, ERROR, RECONNECTING
    # Virtual crossing line coordinates stored as JSON: [x1, y1, x2, y2]
    crossing_line = Column(JSON, default=lambda: [100, 240, 540, 240])
    # Direction: TOP_TO_BOTTOM = Entry, BOTTOM_TO_TOP = Exit (or configurable)
    entry_direction = Column(String(30), default="TOP_TO_BOTTOM")  # TOP_TO_BOTTOM, BOTTOM_TO_TOP, LEFT_TO_RIGHT, RIGHT_TO_LEFT
    confidence_threshold = Column(Float, default=0.60)
    cooldown_seconds = Column(Integer, default=15)
    last_connected_at = Column(DateTime, nullable=True)
    last_error = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class AttendanceEvent(Base):
    __tablename__ = "attendance_events"

    id = Column(Integer, primary_key=True, index=True)
    event_uuid = Column(String(36), unique=True, index=True, default=generate_uuid)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=True, index=True)
    camera_id = Column(String(50), nullable=False, index=True)
    event_type = Column(String(10), nullable=False, index=True)  # ENTRY or EXIT
    event_timestamp = Column(DateTime, nullable=False, index=True)
    confidence = Column(Float, default=1.0)
    track_id = Column(Integer, nullable=True)
    snapshot_path = Column(String(255), nullable=True)
    processing_status = Column(String(25), default="CONFIRMED")  # CONFIRMED, FLAGGED, MANUALLY_CORRECTED, REJECTED
    created_at = Column(DateTime, default=datetime.utcnow)

    employee = relationship("Employee", back_populates="attendance_events")

class DailyAttendanceRecord(Base):
    __tablename__ = "daily_attendance_records"

    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=False, index=True)
    record_date = Column(Date, nullable=False, index=True)
    shift_id = Column(Integer, ForeignKey("shift_schedules.id"), nullable=True)
    first_arrival = Column(DateTime, nullable=True)
    final_departure = Column(DateTime, nullable=True)
    gross_elapsed_seconds = Column(Integer, default=0)
    net_time_inside_seconds = Column(Integer, default=0)
    time_outside_seconds = Column(Integer, default=0)
    total_entries = Column(Integer, default=0)
    total_exits = Column(Integer, default=0)
    is_late = Column(Boolean, default=False)
    late_minutes = Column(Integer, default=0)
    is_early_departure = Column(Boolean, default=False)
    early_departure_minutes = Column(Integer, default=0)
    status = Column(String(25), default="PRESENT")  # PRESENT, ABSENT, INCOMPLETE, ON_LEAVE, CORRECTED
    is_manually_corrected = Column(Boolean, default=False)
    correction_notes = Column(Text, nullable=True)
    last_calculated_at = Column(DateTime, default=datetime.utcnow)

    employee = relationship("Employee", back_populates="daily_records")

class PendingReview(Base):
    __tablename__ = "pending_reviews"

    id = Column(Integer, primary_key=True, index=True)
    review_uuid = Column(String(36), unique=True, index=True, default=generate_uuid)
    camera_id = Column(String(50), nullable=False)
    event_type = Column(String(10), default="UNCERTAIN")  # ENTRY, EXIT, UNCERTAIN
    snapshot_path = Column(String(255), nullable=True)
    detected_at = Column(DateTime, default=datetime.utcnow)
    confidence = Column(Float, default=0.0)
    suggested_employee_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    status = Column(String(20), default="PENDING")  # PENDING, APPROVED, REJECTED, UNRESOLVED
    resolved_by = Column(String(50), nullable=True)
    resolution_notes = Column(Text, nullable=True)
    resolution_timestamp = Column(DateTime, nullable=True)

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    action_type = Column(String(50), nullable=False, index=True)
    performed_by = Column(String(100), default="SYSTEM")
    entity_type = Column(String(50), nullable=False)
    entity_id = Column(String(50), nullable=True)
    change_timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    original_values = Column(JSON, nullable=True)
    updated_values = Column(JSON, nullable=True)
    reason = Column(Text, nullable=True)
    ip_address = Column(String(45), nullable=True)

class CameraOutage(Base):
    __tablename__ = "camera_outages"

    id = Column(Integer, primary_key=True, index=True)
    camera_id = Column(String(50), nullable=False, index=True)
    outage_start = Column(DateTime, nullable=False)
    outage_end = Column(DateTime, nullable=True)
    duration_seconds = Column(Integer, nullable=True)
    reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
