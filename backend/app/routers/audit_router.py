from typing import Optional, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminUser
from app.schemas import AuditLogResponse
from app.repositories.audit_repository import AuditRepository
from app.routers.auth_router import get_current_user

router = APIRouter(prefix="/audit", tags=["Audit Logs"])

@router.get("/logs")
def get_audit_logs(
    action_type: Optional[str] = None,
    entity_type: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    skip = (page - 1) * limit
    repo = AuditRepository(db)
    logs, total = repo.get_audit_logs(
        action_type=action_type,
        entity_type=entity_type,
        skip=skip,
        limit=limit
    )

    items = []
    for l in logs:
        items.append({
            "id": l.id,
            "action_type": l.action_type,
            "performed_by": l.performed_by,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "change_timestamp": l.change_timestamp,
            "original_values": l.original_values,
            "updated_values": l.updated_values,
            "reason": l.reason,
            "ip_address": l.ip_address
        })

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit
    }
