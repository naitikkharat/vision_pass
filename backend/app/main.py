import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import engine, Base, SessionLocal
from app.models import AdminUser, ShiftSchedule, CameraConfig
from app.services.auth_service import seed_default_admin
from app.services.camera_manager import camera_manager

# Import routers
from app.routers.auth_router import router as auth_router
from app.routers.employee_router import router as employee_router
from app.routers.camera_router import router as camera_router
from app.routers.attendance_router import router as attendance_router
from app.routers.shift_router import router as shift_router
from app.routers.review_router import router as review_router
from app.routers.export_router import router as export_router
from app.routers.audit_router import router as audit_router

def init_defaults():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # 1. Seed Default Admin
        seed_default_admin(db)

        # 2. Seed Default Shift Schedule
        default_shift = db.query(ShiftSchedule).filter(ShiftSchedule.code == "GENERAL").first()
        if not default_shift:
            default_shift = ShiftSchedule(
                name="General Shift",
                code="GENERAL",
                start_time="09:00:00",
                end_time="18:00:00",
                grace_period_minutes=15,
                early_exit_threshold_minutes=15,
                working_days="MON,TUE,WED,THU,FRI",
                break_duration_minutes=60,
                is_overnight=False,
                is_default=True
            )
            db.add(default_shift)
            db.commit()
            print("[Init] Seeded Default Shift (09:00 - 18:00, 15m grace)")

        # 3. Seed Default Entrance Camera
        default_cam = db.query(CameraConfig).filter(CameraConfig.camera_id == "CAM_ENTRANCE_01").first()
        if not default_cam:
            sample_video_path = str(settings.VIDEO_DIR / "sample_entrance.mp4")
            default_cam = CameraConfig(
                camera_id="CAM_ENTRANCE_01",
                name="Main Entrance Gate CCTV",
                source_type="VIDEO_FILE",
                video_file_path=sample_video_path,
                is_enabled=True,
                is_running=False,
                connection_status="DISCONNECTED",
                crossing_line=[100, 240, 540, 240],
                entry_direction="TOP_TO_BOTTOM",
                confidence_threshold=0.60,
                cooldown_seconds=15
            )
            db.add(default_cam)
            db.commit()
            print("[Init] Seeded Default Camera: CAM_ENTRANCE_01")
    finally:
        db.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print(f"Starting {settings.PROJECT_NAME} v{settings.VERSION}...")
    init_defaults()
    # Auto-start cameras
    try:
        camera_manager.auto_start_enabled_cameras()
    except Exception as e:
        print(f"[Startup Warning] Could not auto-start cameras: {e}")
    yield
    # Shutdown
    print("Shutting down camera workers...")
    camera_manager.stop_all()

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    lifespan=lifespan
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files for face photos & snapshots
app.mount("/storage", StaticFiles(directory=str(settings.STORAGE_DIR)), name="storage")

# Include Routers
app.include_router(auth_router, prefix=settings.API_V1_STR)
app.include_router(employee_router, prefix=settings.API_V1_STR)
app.include_router(camera_router, prefix=settings.API_V1_STR)
app.include_router(attendance_router, prefix=settings.API_V1_STR)
app.include_router(shift_router, prefix=settings.API_V1_STR)
app.include_router(review_router, prefix=settings.API_V1_STR)
app.include_router(export_router, prefix=settings.API_V1_STR)
app.include_router(audit_router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "system": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "documentation": "/docs"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
