import os
from pathlib import Path
from pydantic_settings import BaseSettings

BASE_DIR = Path(__file__).resolve().parent.parent

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI-Powered CCTV Employee Attendance System"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Secret Key for JWT
    SECRET_KEY: str = os.getenv("SECRET_KEY", "cctv_attendance_super_secret_jwt_key_2026_secure")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR}/data/attendance.db")
    
    # Directories
    STORAGE_DIR: Path = BASE_DIR / "storage"
    FACE_DIR: Path = BASE_DIR / "storage" / "faces"
    SNAPSHOT_DIR: Path = BASE_DIR / "storage" / "snapshots"
    VIDEO_DIR: Path = BASE_DIR / "storage" / "videos"
    EXPORT_DIR: Path = BASE_DIR / "storage" / "exports"
    MODEL_DIR: Path = BASE_DIR / "models"
    
    # Default Recognition Thresholds
    FACE_RECOGNITION_THRESHOLD: float = 0.363  # Cosine distance threshold for SFace (typical 0.363 for cosine, or cosine similarity > 0.63)
    FACE_DETECTION_SCORE_THRESHOLD: float = 0.70
    TRACKING_MAX_DISAPPEARED: int = 30
    DEFAULT_DEBOUNCE_SECONDS: int = 15  # Cooldown between repeated crossing detections for the same person
    
    # Timezone
    TIMEZONE: str = "Asia/Kolkata"

    class Config:
        env_file = ".env"

settings = Settings()

# Ensure directories exist
for path in [
    settings.STORAGE_DIR,
    settings.FACE_DIR,
    settings.SNAPSHOT_DIR,
    settings.VIDEO_DIR,
    settings.EXPORT_DIR,
    settings.MODEL_DIR,
    BASE_DIR / "data"
]:
    path.mkdir(parents=True, exist_ok=True)
