from typing import Optional, List
from sqlalchemy.orm import Session
from app.models import ShiftSchedule
from app.repositories.base_repository import BaseRepository

class ShiftRepository(BaseRepository[ShiftSchedule]):
    def __init__(self, db: Session):
        super().__init__(ShiftSchedule, db)

    def get_by_code(self, code: str) -> Optional[ShiftSchedule]:
        return self.db.query(ShiftSchedule).filter(ShiftSchedule.code == code).first()

    def get_default_shift(self) -> Optional[ShiftSchedule]:
        return self.db.query(ShiftSchedule).filter(ShiftSchedule.is_default == True).first()
