import time
from typing import Dict, Optional, Generator
from app.services.video_worker import CameraVideoWorker
from app.database import SessionLocal
from app.repositories.camera_repository import CameraRepository

class CameraManager:
    def __init__(self):
        self.workers: Dict[str, CameraVideoWorker] = {}

    def get_or_create_worker(self, camera_id: str) -> CameraVideoWorker:
        if camera_id not in self.workers:
            self.workers[camera_id] = CameraVideoWorker(camera_id)
        return self.workers[camera_id]

    def start_camera(self, camera_id: str):
        worker = self.get_or_create_worker(camera_id)
        worker.start()
        db = SessionLocal()
        try:
            repo = CameraRepository(db)
            cam = repo.get_by_camera_id(camera_id)
            if cam:
                cam.is_running = True
                db.commit()
        finally:
            db.close()

    def stop_camera(self, camera_id: str):
        if camera_id in self.workers:
            self.workers[camera_id].stop()
            del self.workers[camera_id]
        db = SessionLocal()
        try:
            repo = CameraRepository(db)
            cam = repo.get_by_camera_id(camera_id)
            if cam:
                cam.is_running = False
                cam.connection_status = "DISCONNECTED"
                db.commit()
        finally:
            db.close()

    def restart_camera(self, camera_id: str):
        self.stop_camera(camera_id)
        time.sleep(0.5)
        self.start_camera(camera_id)

    def generate_mjpeg_stream(self, camera_id: str) -> Generator[bytes, None, None]:
        worker = self.get_or_create_worker(camera_id)
        if not worker.is_running:
            worker.start()

        while True:
            frame = worker.get_latest_frame()
            if frame is not None:
                yield (b'--frame\r\n'
                       b'Content-Type: image/jpeg\r\n\r\n' + frame + b'\r\n')
            time.sleep(0.04)  # ~25 FPS stream

    def auto_start_enabled_cameras(self):
        db = SessionLocal()
        try:
            repo = CameraRepository(db)
            enabled = repo.get_enabled_cameras()
            for cam in enabled:
                print(f"[CameraManager] Auto-starting camera {cam.camera_id} ({cam.name})...")
                self.start_camera(cam.camera_id)
        finally:
            db.close()

    def stop_all(self):
        for cid in list(self.workers.keys()):
            self.stop_camera(cid)

camera_manager = CameraManager()
