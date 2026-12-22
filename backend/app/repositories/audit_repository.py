from typing import Optional, List, Tuple
from datetime import datetime
from sqlalchemy.orm import Session
from app.models import AuditLog, PendingReview, AdminUser
from app.repositories.base_repository import BaseRepository

class AuditRepository(BaseRepository[AuditLog]):
    def __init__(self, db: Session):
        super().__init__(AuditLog, db)

    def log_action(
        self,
        action_type: str,
        entity_type: str,
        performed_by: str = "ADMIN",
        entity_id: Optional[str] = None,
        original_values: Optional[dict] = None,
        updated_values: Optional[dict] = None,
        reason: Optional[str] = None,
        ip_address: Optional[str] = None
    ) -> AuditLog:
        log_entry = AuditLog(
            action_type=action_type,
            performed_by=performed_by,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id else None,
            original_values=original_values,
            updated_values=updated_values,
            reason=reason,
            ip_address=ip_address,
            change_timestamp=datetime.utcnow()
        )
        self.db.add(log_entry)
        self.db.commit()
        self.db.refresh(log_entry)
        return log_entry

    def get_audit_logs(
        self,
        action_type: Optional[str] = None,
        entity_type: Optional[str] = None,
        skip: int = 0,
        limit: int = 100
    ) -> Tuple[List[AuditLog], int]:
        query = self.db.query(AuditLog)
        if action_type:
            query = query.filter(AuditLog.action_type == action_type)
        if entity_type:
            query = query.filter(AuditLog.entity_type == entity_type)
        total = query.count()
        logs = query.order_by(AuditLog.change_timestamp.desc()).offset(skip).limit(limit).all()
        return logs, total

class ReviewRepository(BaseRepository[PendingReview]):
    def __init__(self, db: Session):
        super().__init__(PendingReview, db)

    def get_pending_reviews(self, status: str = "PENDING") -> List[PendingReview]:
        return (
            self.db.query(PendingReview)
            .filter(PendingReview.status == status)
            .order_by(PendingReview.detected_at.desc())
            .all()
        )

    def get_pending_count(self) -> int:
        return self.db.query(PendingReview).filter(PendingReview.status == "PENDING").count()

    def resolve_review(
        self,
        review_id: int,
        status: str,
        resolved_by: str,
        notes: str,
        suggested_employee_id: Optional[int] = None
    ) -> Optional[PendingReview]:
        review = self.get_by_id(review_id)
        if review:
            review.status = status
            review.resolved_by = resolved_by
            review.resolution_notes = notes
            review.resolution_timestamp = datetime.utcnow()
            if suggested_employee_id is not None:
                review.suggested_employee_id = suggested_employee_id
            self.db.commit()
            self.db.refresh(review)
        return review
