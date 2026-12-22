import os
import time
import threading
from datetime import datetime
from typing import Optional, List, Dict, Any
import numpy as np
import cv2

from app.config import settings
from app.database import SessionLocal
from app.models import CameraConfig, AttendanceEvent, PendingReview, Employee, FaceEnrollment
from app.repositories.attendance_repository import AttendanceRepository
from app.repositories.camera_repository import CameraRepository
from app.repositories.employee_repository import EmployeeRepository
from app.repositories.audit_repository import ReviewRepository
from app.services.face_recognition_service import face_recognition_service
from app.services.person_tracker import PersonTracker, TrackedPerson
from app.services.attendance_calculation_service import AttendanceCalculationService
from app.services.lcd_service import lcd_service

class CameraVideoWorker:
    def __init__(self, camera_id: str):
        self.camera_id = camera_id
        self.is_running = False
        self.thread: Optional[threading.Thread] = None
        self.tracker: Optional[PersonTracker] = None
        self.latest_jpeg_frame: Optional[bytes] = None
        self.latest_frame_time: Optional[datetime] = None
        self.lock = threading.Lock()
        
        # Outage and reconnect state
        self.consecutive_failures = 0
        self.is_in_outage = False
        self.last_unknown_review_time = 0.0

    def start(self):
        if self.is_running:
            return
        self.is_running = True
        self.thread = threading.Thread(target=self._run_loop, daemon=True)
        self.thread.start()
        print(f"[Worker] Started video processing worker for camera {self.camera_id}")

    def stop(self):
        self.is_running = False
        if self.thread and self.thread.is_alive():
            self.thread.join(timeout=2.0)
        print(f"[Worker] Stopped video processing worker for camera {self.camera_id}")

    def get_latest_frame(self) -> Optional[bytes]:
        with self.lock:
            return self.latest_jpeg_frame

    def _load_enrolled_embeddings(self, db) -> List[Dict[str, Any]]:
        emp_repo = EmployeeRepository(db)
        enrollments = emp_repo.get_active_face_enrollments()
        db_enrolled = []
        for e in enrollments:
            try:
                import json
                emb_list = json.loads(e.embedding_json)
                db_enrolled.append({
                    "employee_id": e.employee_id,
                    "employee_name": e.employee.full_name if e.employee else "Unknown",
                    "embedding": emb_list
                })
            except Exception:
                continue
        return db_enrolled

    def _open_capture(self, cam_config: CameraConfig) -> Optional[cv2.VideoCapture]:
        cap = None
        source_type = cam_config.source_type
        if source_type == "VIDEO_FILE" and cam_config.video_file_path:
            v_path = cam_config.video_file_path
            if not os.path.isabs(v_path):
                v_path = str(settings.BASE_DIR / v_path)
            if os.path.exists(v_path):
                cap = cv2.VideoCapture(v_path)
        elif source_type == "RTSP_STREAM" and cam_config.stream_url:
            cap = cv2.VideoCapture(cam_config.stream_url)
            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
        elif source_type == "WEBCAM":
            try:
                idx = int(cam_config.stream_url) if cam_config.stream_url and cam_config.stream_url.isdigit() else 0
                cap = cv2.VideoCapture(idx)
            except Exception:
                cap = cv2.VideoCapture(0)
        
        return cap

    def _run_loop(self):
        retry_delay = 5.0
        while self.is_running:
            db = SessionLocal()
            try:
                cam_repo = CameraRepository(db)
                cam_config = cam_repo.get_by_camera_id(self.camera_id)
                if not cam_config or not cam_config.is_enabled:
                    cam_repo.update_connection_status(self.camera_id, "DISCONNECTED")
                    break

                self.tracker = PersonTracker(
                    max_disappeared=settings.TRACKING_MAX_DISAPPEARED,
                    cooldown_seconds=cam_config.cooldown_seconds
                )

                cap = self._open_capture(cam_config)
                if cap is None or not cap.isOpened():
                    self.consecutive_failures += 1
                    if not self.is_in_outage:
                        cam_repo.record_outage_start(self.camera_id, f"Failed to connect to source: {cam_config.source_type}")
                        self.is_in_outage = True
                    cam_repo.update_connection_status(self.camera_id, "ERROR", "Cannot open video source")
                    db.close()
                    time.sleep(retry_delay)
                    continue

                # Successfully opened connection
                if self.is_in_outage:
                    cam_repo.close_active_outage(self.camera_id)
                    self.is_in_outage = False
                cam_repo.update_connection_status(self.camera_id, "CONNECTED")
                self.consecutive_failures = 0

                fps = cap.get(cv2.CAP_PROP_FPS)
                frame_delay = (1.0 / fps) if (fps and 1.0 <= fps <= 60.0) else 0.033

                enrolled_faces = self._load_enrolled_embeddings(db)
                last_db_refresh = time.time()
                frame_idx = 0

                while self.is_running:
                    ret, frame = cap.read()
                    if not ret:
                        # If video file, loop or end
                        if cam_config.source_type == "VIDEO_FILE":
                            cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                            time.sleep(0.1)
                            continue
                        else:
                            # Stream disconnected
                            if not self.is_in_outage:
                                cam_repo.record_outage_start(self.camera_id, "Stream disconnected or frame dropped")
                                self.is_in_outage = True
                            cam_repo.update_connection_status(self.camera_id, "RECONNECTING", "Stream lost")
                            break

                    frame_idx += 1
                    # Periodic refresh of enrolled faces
                    if time.time() - last_db_refresh > 10.0:
                        enrolled_faces = self._load_enrolled_embeddings(db)
                        last_db_refresh = time.time()

                    # Resize frame for processing if too large
                    h, w = frame.shape[:2]
                    target_w = 640
                    scale = target_w / float(w) if w > target_w else 1.0
                    if scale != 1.0:
                        proc_frame = cv2.resize(frame, (target_w, int(h * scale)))
                    else:
                        proc_frame = frame.copy()

                    # Process face detection & recognition every 2 frames for fast performance
                    detections = []
                    raw_faces = face_recognition_service.detect_faces(proc_frame)

                    for f_info in raw_faces:
                        emb, q_score = face_recognition_service.extract_embedding(proc_frame, f_info)
                        best_emp_id, conf, best_name = face_recognition_service.find_best_match(
                            emb, enrolled_faces, threshold=cam_config.confidence_threshold
                        )
                        bx, by, bw, bh = f_info['bbox']
                        face_crop = proc_frame[max(0, by):by+bh, max(0, bx):bx+bw]

                        detections.append({
                            'bbox': (bx, by, bw, bh),
                            'employee_id': best_emp_id,
                            'employee_name': best_name,
                            'confidence': conf,
                            'quality': q_score,
                            'face_crop': face_crop
                        })

                    # Update person tracker
                    active_tracks = self.tracker.update(detections)

                    # Update identities on tracks
                    for det in detections:
                        # find nearest track
                        cx, cy = det['bbox'][0] + det['bbox'][2]//2, det['bbox'][1] + det['bbox'][3]//2
                        for trk in active_tracks:
                            tcx, tcy = trk.centroid
                            if abs(tcx - cx) < 60 and abs(tcy - cy) < 60:
                                trk.update_identity(
                                    det['employee_id'],
                                    det['employee_name'],
                                    det['confidence'],
                                    det['face_crop']
                                )

                    # Check virtual crossing line
                    crossing_line = cam_config.crossing_line or [100, 240, 540, 240]
                    # Scale line if frame was scaled
                    scaled_line = [int(v * scale) for v in crossing_line] if scale != 1.0 else crossing_line

                    events = self.tracker.check_virtual_line_crossings(
                        scaled_line,
                        entry_direction=cam_config.entry_direction
                    )

                    # Handle crossing events
                    if events:
                        att_repo = AttendanceRepository(db)
                        calc_service = AttendanceCalculationService(db)
                        review_repo = ReviewRepository(db)

                        for ev in events:
                            emp_id = ev['employee_id']
                            conf = ev['confidence']
                            ev_type = ev['event_type']
                            ev_time = ev['timestamp']
                            face_crop = ev['face_crop']

                            if emp_id is not None and conf >= cam_config.confidence_threshold:
                                # Check duplicate event (within cooldown or identical replay)
                                is_dup = att_repo.is_duplicate_event(
                                    emp_id, self.camera_id, ev_type, ev_time, cam_config.cooldown_seconds
                                )
                                if not is_dup:
                                    snap_path = None
                                    if face_crop is not None and face_crop.size > 0:
                                        snap_filename = f"snap_{self.camera_id}_{int(ev_time.timestamp())}_{ev['track_id']}.jpg"
                                        snap_full = settings.SNAPSHOT_DIR / snap_filename
                                        cv2.imwrite(str(snap_full), face_crop)
                                        snap_path = f"snapshots/{snap_filename}"

                                    att_event = AttendanceEvent(
                                        employee_id=emp_id,
                                        camera_id=self.camera_id,
                                        event_type=ev_type,
                                        event_timestamp=ev_time,
                                        confidence=conf,
                                        track_id=ev['track_id'],
                                        snapshot_path=snap_path,
                                        processing_status="CONFIRMED"
                                    )
                                    att_repo.create(att_event)
                                    # Recalculate daily stats for this employee
                                    calc_service.calculate_employee_day(emp_id, ev_time.date())
                                    emp_display_name = ev.get('employee_name') or f"Employee #{emp_id}"
                                    lcd_service.send_notification_async(
                                        employee_name=emp_display_name,
                                        event_type=ev_type,
                                        timestamp_str=ev_time.strftime("%I:%M %p"),
                                    )
                                    print(f"[Attendance] CONFIRMED {ev_type} for Employee #{emp_id} ({ev.get('employee_name')}) at {ev_time.strftime('%H:%M:%S')}")
                            else:
                                # Uncertain or Unknown face -> Check cooldown before adding to Pending Review
                                now_ts = time.time()
                                if (now_ts - self.last_unknown_review_time) >= cam_config.cooldown_seconds:
                                    self.last_unknown_review_time = now_ts
                                    snap_path = None
                                    if face_crop is not None and face_crop.size > 0:
                                        snap_filename = f"snap_{self.camera_id}_{int(ev_time.timestamp())}_{ev['track_id']}.jpg"
                                        snap_full = settings.SNAPSHOT_DIR / snap_filename
                                        cv2.imwrite(str(snap_full), face_crop)
                                        snap_path = f"snapshots/{snap_filename}"

                                    pending_item = PendingReview(
                                        camera_id=self.camera_id,
                                        event_type=ev_type,
                                        snapshot_path=snap_path,
                                        detected_at=ev_time,
                                        confidence=conf,
                                        suggested_employee_id=emp_id,
                                        status="PENDING"
                                    )
                                    review_repo.create(pending_item)
                                    print(f"[Attendance] PENDING REVIEW: Unknown/Uncertain {ev_type} (conf={conf:.2f})")

                    # Draw visualizations on proc_frame for live dashboard stream
                    self._draw_overlay(proc_frame, scaled_line, active_tracks, cam_config)

                    # Encode to JPEG for MJPEG stream
                    _, jpeg = cv2.imencode('.jpg', proc_frame, [int(cv2.IMWRITE_JPEG_QUALITY), 75])
                    with self.lock:
                        self.latest_jpeg_frame = jpeg.tobytes()
                        self.latest_frame_time = datetime.utcnow()

                    time.sleep(frame_delay)

                cap.release()

            except Exception as e:
                print(f"[Worker Error] Camera {self.camera_id}: {e}")
                time.sleep(retry_delay)
            finally:
                db.close()

    def _draw_overlay(self, frame: np.ndarray, line: List[int], tracks: List[TrackedPerson], config: CameraConfig):
        # Draw virtual crossing line
        x1, y1, x2, y2 = line
        cv2.line(frame, (x1, y1), (x2, y2), (0, 255, 255), 3)
        # Draw arrow / label indicating ENTRY direction
        mid_x = (x1 + x2) // 2
        mid_y = (y1 + y2) // 2
        cv2.putText(frame, f"VIRTUAL LINE ({config.entry_direction})", (mid_x - 100, mid_y - 10),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 255), 2)

        # Draw active tracks
        for t in tracks:
            bx, by, bw, bh = t.bbox
            color = (0, 255, 0) if t.employee_id is not None else (0, 165, 255)
            cv2.rectangle(frame, (bx, by), (bx + bw, by + bh), color, 2)

            label = f"ID:{t.track_id}"
            if t.employee_name:
                label += f" | {t.employee_name} ({t.identification_confidence:.2f})"
            else:
                label += " | Unknown"

            cv2.rectangle(frame, (bx, by - 22), (bx + len(label) * 9, by), color, -1)
            cv2.putText(frame, label, (bx + 2, by - 6), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0), 1)

            # Draw trajectory path
            pts = list(t.history)
            for i in range(1, len(pts)):
                cv2.line(frame, pts[i - 1], pts[i], (255, 0, 0), 2)

        # Draw system banner on top
        cv2.rectangle(frame, (0, 0), (frame.shape[1], 28), (20, 20, 20), -1)
        status_text = f"CAM: {config.name} | STATUS: CONNECTED | COOLDOWN: {config.cooldown_seconds}s"
        cv2.putText(frame, status_text, (10, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (200, 255, 200), 1)
