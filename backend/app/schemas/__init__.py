from typing import Optional, List, Any
from datetime import datetime, date, time
from pydantic import BaseModel, EmailStr

# Auth Schemas
class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

# Shift Schemas
class ShiftBase(BaseModel):
    name: str
    code: str
    start_time: str = "09:00:00"
    end_time: str = "18:00:00"
    grace_period_minutes: int = 15
    early_exit_threshold_minutes: int = 15
    working_days: str = "MON,TUE,WED,THU,FRI"
    break_duration_minutes: int = 60
    is_overnight: bool = False
    is_default: bool = False

class ShiftCreate(ShiftBase):
    pass

class ShiftUpdate(BaseModel):
    name: Optional[str] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    grace_period_minutes: Optional[int] = None
    early_exit_threshold_minutes: Optional[int] = None
    working_days: Optional[str] = None
    break_duration_minutes: Optional[int] = None
    is_overnight: Optional[bool] = None
    is_default: Optional[bool] = None

class ShiftResponse(ShiftBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

# Employee Schemas
class FaceEnrollmentResponse(BaseModel):
    model_config = {"protected_namespaces": (), "from_attributes": True}
    id: int
    photo_path: Optional[str]
    quality_score: float
    model_name: str
    is_active: bool
    created_at: datetime

class EmployeeBase(BaseModel):
    employee_code: str
    full_name: str
    department: str = "General"
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    is_active: bool = True
    shift_schedule_id: Optional[int] = None
    notes: Optional[str] = None

class EmployeeCreate(EmployeeBase):
    pass

class EmployeeUpdate(BaseModel):
    full_name: Optional[str] = None
    department: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    is_active: Optional[bool] = None
    shift_schedule_id: Optional[int] = None
    notes: Optional[str] = None

class EmployeeResponse(EmployeeBase):
    id: int
    created_at: datetime
    updated_at: datetime
    face_enrollments: List[FaceEnrollmentResponse] = []
    shift_schedule: Optional[ShiftResponse] = None
    class Config:
        from_attributes = True

# Camera Schemas
class CameraBase(BaseModel):
    camera_id: str
    name: str
    source_type: str = "VIDEO_FILE"
    video_file_path: Optional[str] = None
    stream_url: Optional[str] = None
    is_enabled: bool = True
    crossing_line: List[int] = [100, 240, 540, 240]
    entry_direction: str = "TOP_TO_BOTTOM"
    confidence_threshold: float = 0.60
    cooldown_seconds: int = 15

class CameraCreate(CameraBase):
    pass

class CameraUpdate(BaseModel):
    name: Optional[str] = None
    source_type: Optional[str] = None
    video_file_path: Optional[str] = None
    stream_url: Optional[str] = None
    is_enabled: Optional[bool] = None
    crossing_line: Optional[List[int]] = None
    entry_direction: Optional[str] = None
    confidence_threshold: Optional[float] = None
    cooldown_seconds: Optional[int] = None

class CameraResponse(CameraBase):
    id: int
    is_running: bool
    connection_status: str
    last_connected_at: Optional[datetime]
    last_error: Optional[str]
    created_at: datetime
    updated_at: datetime
    class Config:
        from_attributes = True

# Attendance Schemas
class AttendanceEventResponse(BaseModel):
    id: int
    event_uuid: str
    employee_id: Optional[int]
    employee_name: Optional[str] = None
    employee_code: Optional[str] = None
    camera_id: str
    event_type: str
    event_timestamp: datetime
    confidence: float
    track_id: Optional[int]
    snapshot_path: Optional[str]
    processing_status: str
    created_at: datetime
    class Config:
        from_attributes = True

class DailyAttendanceRecordResponse(BaseModel):
    id: int
    employee_id: int
    employee_code: str
    employee_name: str
    department: str
    record_date: date
    shift_name: Optional[str] = None
    first_arrival: Optional[datetime]
    final_departure: Optional[datetime]
    gross_elapsed_seconds: int
    net_time_inside_seconds: int
    time_outside_seconds: int
    gross_elapsed_formatted: str = "0h 0m"
    net_time_inside_formatted: str = "0h 0m"
    time_outside_formatted: str = "0h 0m"
    total_entries: int
    total_exits: int
    is_late: bool
    late_minutes: int
    is_early_departure: bool
    early_departure_minutes: int
    status: str
    is_manually_corrected: bool
    correction_notes: Optional[str]
    class Config:
        from_attributes = True

class ManualCorrectionRequest(BaseModel):
    employee_id: int
    record_date: date
    event_type: str  # ENTRY, EXIT, or RECORD_OVERRIDE
    event_time: Optional[datetime] = None
    first_arrival: Optional[datetime] = None
    final_departure: Optional[datetime] = None
    status: Optional[str] = None
    reason: str  # MANDATORY audit reason

# Review Queue Schemas
class PendingReviewResponse(BaseModel):
    id: int
    review_uuid: str
    camera_id: str
    event_type: str
    snapshot_path: Optional[str]
    detected_at: datetime
    confidence: float
    suggested_employee_id: Optional[int]
    suggested_employee_name: Optional[str] = None
    status: str
    resolved_by: Optional[str]
    resolution_notes: Optional[str]
    resolution_timestamp: Optional[datetime]
    class Config:
        from_attributes = True

class ResolveReviewRequest(BaseModel):
    action: str  # APPROVE, ASSIGN, REJECT, UNRESOLVED
    assigned_employee_id: Optional[int] = None
    event_type: Optional[str] = None  # ENTRY or EXIT if assigning
    notes: str

# Audit Log Schema
class AuditLogResponse(BaseModel):
    id: int
    action_type: str
    performed_by: str
    entity_type: str
    entity_id: Optional[str]
    change_timestamp: datetime
    original_values: Optional[Any]
    updated_values: Optional[Any]
    reason: Optional[str]
    ip_address: Optional[str]
    class Config:
        from_attributes = True
