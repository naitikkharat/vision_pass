from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
import shutil

from app.database import get_db
from app.config import settings
from app.models import CameraConfig, AdminUser
from app.schemas import CameraCreate, CameraUpdate, CameraResponse
from app.repositories.camera_repository import CameraRepository
from app.repositories.audit_repository import AuditRepository
from app.services.camera_manager import camera_manager
from app.routers.auth_router import get_current_user

router = APIRouter(prefix="/cameras", tags=["Cameras"])

@router.get("", response_model=List[CameraResponse])
def list_cameras(db: Session = Depends(get_db), current_user: AdminUser = Depends(get_current_user)):
    repo = CameraRepository(db)
    return repo.get_all()

@router.post("", response_model=CameraResponse, status_code=status.HTTP_201_CREATED)
def create_camera(
    cam_in: CameraCreate,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = CameraRepository(db)
    if repo.get_by_camera_id(cam_in.camera_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Camera ID '{cam_in.camera_id}' already exists."
        )

    camera = CameraConfig(**cam_in.model_dump())
    created = repo.create(camera)

    audit_repo = AuditRepository(db)
    audit_repo.log_action(
        action_type="CAMERA_CREATE",
        entity_type="CameraConfig",
        performed_by=current_user.username,
        entity_id=created.camera_id,
        updated_values=cam_in.model_dump(),
        reason=f"Configured camera {created.name} ({created.camera_id})"
    )

    if created.is_enabled:
        camera_manager.start_camera(created.camera_id)

    return created

@router.put("/{camera_id}", response_model=CameraResponse)
def update_camera(
    camera_id: str,
    cam_update: CameraUpdate,
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = CameraRepository(db)
    cam = repo.get_by_camera_id(camera_id)
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found")

    orig_vals = {
        "name": cam.name,
        "crossing_line": cam.crossing_line,
        "entry_direction": cam.entry_direction,
        "confidence_threshold": cam.confidence_threshold,
        "cooldown_seconds": cam.cooldown_seconds
    }

    updated = repo.update(cam, cam_update.model_dump(exclude_unset=True))

    audit_repo = AuditRepository(db)
    audit_repo.log_action(
        action_type="CAMERA_UPDATE",
        entity_type="CameraConfig",
        performed_by=current_user.username,
        entity_id=camera_id,
        original_values=orig_vals,
        updated_values=cam_update.model_dump(exclude_unset=True),
        reason=f"Updated camera parameters for {camera_id}"
    )

    # Restart camera worker if running to pick up config updates
    if updated.is_running:
        camera_manager.restart_camera(camera_id)

    return updated

@router.post("/{camera_id}/start")
def start_camera(camera_id: str, db: Session = Depends(get_db), current_user: AdminUser = Depends(get_current_user)):
    repo = CameraRepository(db)
    cam = repo.get_by_camera_id(camera_id)
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found")

    camera_manager.start_camera(camera_id)
    return {"status": "success", "message": f"Camera {camera_id} started."}

@router.post("/{camera_id}/stop")
def stop_camera(camera_id: str, db: Session = Depends(get_db), current_user: AdminUser = Depends(get_current_user)):
    repo = CameraRepository(db)
    cam = repo.get_by_camera_id(camera_id)
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found")

    camera_manager.stop_camera(camera_id)
    return {"status": "success", "message": f"Camera {camera_id} stopped."}

@router.get("/{camera_id}/live_feed")
def live_feed(camera_id: str):
    """
    Returns MJPEG live video stream with detections and virtual crossing line.
    Publicly streamable by image tag or video container.
    """
    return StreamingResponse(
        camera_manager.generate_mjpeg_stream(camera_id),
        media_type="multipart/x-mixed-replace; boundary=frame"
    )

@router.post("/{camera_id}/upload-video")
async def upload_recorded_video(
    camera_id: str,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: AdminUser = Depends(get_current_user)
):
    repo = CameraRepository(db)
    cam = repo.get_by_camera_id(camera_id)
    if not cam:
        raise HTTPException(status_code=404, detail="Camera not found")

    save_path = settings.VIDEO_DIR / f"{camera_id}_{file.filename}"
    with open(save_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    cam.source_type = "VIDEO_FILE"
    cam.video_file_path = str(save_path)
    db.commit()

    camera_manager.restart_camera(camera_id)

    return {
        "status": "success",
        "message": f"Video uploaded and assigned to {camera_id}",
        "video_path": str(save_path)
    }

@router.get("/outages/history")
def get_outages(db: Session = Depends(get_db), current_user: AdminUser = Depends(get_current_user)):
    repo = CameraRepository(db)
    return repo.get_recent_outages()
