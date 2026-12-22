from typing import Optional, List
from datetime import datetime
from sqlalchemy.orm import Session
from app.models import CameraConfig, CameraOutage
from app.repositories.base_repository import BaseRepository

class CameraRepository(BaseRepository[CameraConfig]):
    def __init__(self, db: Session):
        super().__init__(CameraConfig, db)

    def get_by_camera_id(self, camera_id: str) -> Optional[CameraConfig]:
        return self.db.query(CameraConfig).filter(CameraConfig.camera_id == camera_id).first()

    def get_enabled_cameras(self) -> List[CameraConfig]:
        return self.db.query(CameraConfig).filter(CameraConfig.is_enabled == True).all()

    def update_connection_status(self, camera_id: str, status: str, last_error: Optional[str] = None):
        cam = self.get_by_camera_id(camera_id)
        if cam:
            cam.connection_status = status
            if status == "CONNECTED":
                cam.last_connected_at = datetime.utcnow()
                cam.last_error = None
            elif last_error:
                cam.last_error = last_error
            self.db.commit()
            self.db.refresh(cam)
        return cam

    def record_outage_start(self, camera_id: str, reason: str) -> CameraOutage:
        outage = CameraOutage(
            camera_id=camera_id,
            outage_start=datetime.utcnow(),
            reason=reason
        )
        self.db.add(outage)
        self.db.commit()
        self.db.refresh(outage)
        return outage

    def close_active_outage(self, camera_id: str):
        active_outage = (
            self.db.query(CameraOutage)
            .filter(CameraOutage.camera_id == camera_id, CameraOutage.outage_end == None)
            .order_by(CameraOutage.outage_start.desc())
            .first()
        )
        if active_outage:
            now = datetime.utcnow()
            active_outage.outage_end = now
            delta = (now - active_outage.outage_start).total_seconds()
            active_outage.duration_seconds = int(delta)
            self.db.commit()
            self.db.refresh(active_outage)
        return active_outage

    def get_recent_outages(self, limit: int = 50) -> List[CameraOutage]:
        return (
            self.db.query(CameraOutage)
            .order_by(CameraOutage.outage_start.desc())
            .limit(limit)
            .all()
        )
