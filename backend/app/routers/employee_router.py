import json
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
import cv2

from app.database import get_db
from app.config import settings
from app.models import Employee, FaceEnrollment, AdminUser
from app.schemas import EmployeeCreate, EmployeeUpdate, EmployeeResponse
from app.repositories.employee_repository import EmployeeRepository
from app.repositories.audit_repository import AuditRepository
from app.services.face_recognition_service import face_recognition_service
from app.routers.auth_router import get_current_user

router = APIRouter(prefix="/employees", tags=["Employees"])

@router.get("", response_model=List[EmployeeResponse])
def list_employees(
    department: Optional[str] = None,
    active_only: bool = False,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = EmployeeRepository(db)
    employees = repo.get_all(limit=500)
    if active_only:
        employees = [e for e in employees if e.is_active]
    if department:
        employees = [e for e in employees if e.department == department]
    return employees

@router.post("", response_model=EmployeeResponse, status_code=status.HTTP_201_CREATED)
def create_employee(
    emp_in: EmployeeCreate,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = EmployeeRepository(db)
    if repo.get_by_code(emp_in.employee_code):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Employee code '{emp_in.employee_code}' already exists."
        )

    employee = Employee(**emp_in.model_dump())
    created = repo.create(employee)

    # Audit log
    audit_repo = AuditRepository(db)
    audit_repo.log_action(
        action_type="EMPLOYEE_CREATE",
        entity_type="Employee",
        performed_by=current_user.username,
        entity_id=str(created.id),
        updated_values=emp_in.model_dump(),
        reason=f"Registered new employee {created.full_name} ({created.employee_code})"
    )

    return created

@router.get("/{employee_id}", response_model=EmployeeResponse)
def get_employee(
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = EmployeeRepository(db)
    employee = repo.get_by_id(employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    return employee

@router.put("/{employee_id}", response_model=EmployeeResponse)
def update_employee(
    employee_id: int,
    emp_update: EmployeeUpdate,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = EmployeeRepository(db)
    employee = repo.get_by_id(employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    orig_vals = {
        "full_name": employee.full_name,
        "department": employee.department,
        "is_active": employee.is_active,
        "shift_schedule_id": employee.shift_schedule_id
    }

    updated = repo.update(employee, emp_update.model_dump(exclude_unset=True))

    audit_repo = AuditRepository(db)
    audit_repo.log_action(
        action_type="EMPLOYEE_UPDATE",
        entity_type="Employee",
        performed_by=current_user.username,
        entity_id=str(employee_id),
        original_values=orig_vals,
        updated_values=emp_update.model_dump(exclude_unset=True),
        reason=f"Updated details for employee {employee.employee_code}"
    )

    return updated

@router.post("/{employee_id}/enroll-face")
async def enroll_face(
    employee_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = EmployeeRepository(db)
    employee = repo.get_by_id(employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Empty image file received.")

    # Validate image and quality
    is_valid, msg, face_crop, embedding, quality_score = face_recognition_service.validate_and_enroll_image(content)
    if not is_valid:
        raise HTTPException(status_code=400, detail=msg)

    # Save face crop image
    photo_filename = f"face_emp_{employee_id}_{int(cv2.getTickCount())}.jpg"
    photo_path = settings.FACE_DIR / photo_filename
    cv2.imwrite(str(photo_path), face_crop)

    # Deactivate previous enrollments for this employee
    repo.deactivate_previous_enrollments(employee_id)

    # Save new enrollment
    enrollment = FaceEnrollment(
        employee_id=employee_id,
        embedding_json=json.dumps(embedding),
        photo_path=f"faces/{photo_filename}",
        quality_score=quality_score,
        model_name="YuNet+SFace",
        is_active=True
    )
    repo.add_face_enrollment(enrollment)

    # Audit log
    audit_repo = AuditRepository(db)
    audit_repo.log_action(
        action_type="FACE_ENROLL",
        entity_type="FaceEnrollment",
        performed_by=current_user.username,
        entity_id=str(employee_id),
        updated_values={"quality_score": quality_score, "photo": photo_filename},
        reason=f"Enrolled biometric face data for {employee.full_name} ({employee.employee_code})"
    )

    return {
        "status": "success",
        "message": "Face enrolled successfully",
        "quality_score": quality_score,
        "photo_path": f"faces/{photo_filename}"
    }

@router.delete("/{employee_id}/biometrics")
def delete_biometrics(
    employee_id: int,
    reason: str = Form("Employee biometric data retention deletion"),
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = EmployeeRepository(db)
    employee = repo.get_by_id(employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    repo.delete_face_biometrics(employee_id)

    audit_repo = AuditRepository(db)
    audit_repo.log_action(
        action_type="FACE_DELETE",
        entity_type="FaceEnrollment",
        performed_by=current_user.username,
        entity_id=str(employee_id),
        reason=f"Deleted biometrics for {employee.full_name} ({employee.employee_code}): {reason}"
    )

    return {"status": "success", "message": f"Biometrics permanently removed for {employee.full_name}"}
