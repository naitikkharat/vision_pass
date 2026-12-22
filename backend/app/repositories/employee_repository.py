from typing import Optional, List
from sqlalchemy.orm import Session
from app.models import Employee, FaceEnrollment
from app.repositories.base_repository import BaseRepository

class EmployeeRepository(BaseRepository[Employee]):
    def __init__(self, db: Session):
        super().__init__(Employee, db)

    def get_by_code(self, employee_code: str) -> Optional[Employee]:
        return self.db.query(Employee).filter(Employee.employee_code == employee_code).first()

    def get_active_employees(self) -> List[Employee]:
        return self.db.query(Employee).filter(Employee.is_active == True).all()

    def add_face_enrollment(self, enrollment: FaceEnrollment) -> FaceEnrollment:
        self.db.add(enrollment)
        self.db.commit()
        self.db.refresh(enrollment)
        return enrollment

    def get_active_face_enrollments(self) -> List[FaceEnrollment]:
        return (
            self.db.query(FaceEnrollment)
            .join(Employee)
            .filter(Employee.is_active == True, FaceEnrollment.is_active == True)
            .all()
        )

    def deactivate_previous_enrollments(self, employee_id: int):
        self.db.query(FaceEnrollment).filter(
            FaceEnrollment.employee_id == employee_id
        ).update({"is_active": False})
        self.db.commit()

    def delete_face_biometrics(self, employee_id: int):
        self.db.query(FaceEnrollment).filter(
            FaceEnrollment.employee_id == employee_id
        ).delete()
        self.db.commit()
