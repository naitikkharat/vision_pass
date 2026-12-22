from collections import deque
from datetime import datetime
from typing import List, Dict, Tuple, Optional, Any
import numpy as np

def calculate_signed_distance(pt: Tuple[int, int], line: List[int]) -> float:
    """
    Computes signed distance of point (px, py) to directed line (x1, y1) -> (x2, y2).
    Positive on one side, negative on the other side.
    """
    x1, y1, x2, y2 = line
    px, py = pt
    return (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1)

class TrackedPerson:
    def __init__(self, track_id: int, centroid: Tuple[int, int], bbox: Tuple[int, int, int, int]):
        self.track_id = track_id
        self.centroid = centroid
        self.bbox = bbox
        self.history = deque(maxlen=30)
        self.history.append(centroid)
        self.disappeared = 0
        self.employee_id: Optional[int] = None
        self.employee_name: Optional[str] = None
        self.identification_confidence: float = 0.0
        self.face_crops: List[np.ndarray] = []
        self.last_crossing_time: Optional[datetime] = None
        self.last_crossing_type: Optional[str] = None
        self.has_crossed = False

    def update(self, centroid: Tuple[int, int], bbox: Tuple[int, int, int, int]):
        self.centroid = centroid
        self.bbox = bbox
        self.history.append(centroid)
        self.disappeared = 0

    def update_identity(self, emp_id: Optional[int], emp_name: Optional[str], confidence: float, face_crop: Optional[np.ndarray] = None):
        if confidence > self.identification_confidence:
            self.employee_id = emp_id
            self.employee_name = emp_name
            self.identification_confidence = confidence
        if face_crop is not None and len(self.face_crops) < 3:
            self.face_crops.append(face_crop)

class PersonTracker:
    def __init__(self, max_disappeared: int = 30, max_distance: int = 80, cooldown_seconds: int = 15):
        self.next_track_id = 1
        self.tracks: Dict[int, TrackedPerson] = {}
        self.max_disappeared = max_disappeared
        self.max_distance = max_distance
        self.cooldown_seconds = cooldown_seconds
        # Cooldown map by employee_id to prevent multi-track duplicate crossings
        self.employee_last_event: Dict[int, Tuple[str, datetime]] = {}

    def update(
        self, detections: List[Dict[str, Any]]
    ) -> List[TrackedPerson]:
        """
        Updates tracked objects with new frame detections:
        detections: list of dicts with 'bbox': (x, y, w, h), 'face_crop': optional
        """
        if len(detections) == 0:
            for track_id in list(self.tracks.keys()):
                self.tracks[track_id].disappeared += 1
                if self.tracks[track_id].disappeared > self.max_disappeared:
                    del self.tracks[track_id]
            return list(self.tracks.values())

        # Extract current frame centroids
        input_centroids = []
        for det in detections:
            x, y, w, h = det['bbox']
            cx = int(x + w / 2.0)
            cy = int(y + h / 2.0)
            input_centroids.append((cx, cy))

        if len(self.tracks) == 0:
            for i, det in enumerate(detections):
                self._register_track(input_centroids[i], det['bbox'])
        else:
            track_ids = list(self.tracks.keys())
            track_centroids = [self.tracks[tid].centroid for tid in track_ids]

            # Compute distance matrix between track centroids and new input centroids
            D = np.zeros((len(track_centroids), len(input_centroids)), dtype=np.float32)
            for i, tc in enumerate(track_centroids):
                for j, ic in enumerate(input_centroids):
                    D[i, j] = np.hypot(tc[0] - ic[0], tc[1] - ic[1])

            # Pair up closest points
            rows = D.min(axis=1).argsort()
            cols = D.argmin(axis=1)[rows]

            used_rows = set()
            used_cols = set()

            for r, c in zip(rows, cols):
                if r in used_rows or c in used_cols:
                    continue
                if D[r, c] > self.max_distance:
                    continue

                tid = track_ids[r]
                self.tracks[tid].update(input_centroids[c], detections[c]['bbox'])
                used_rows.add(r)
                used_cols.add(c)

            # Check unmatched tracks
            unused_rows = set(range(len(track_centroids))) - used_rows
            for r in unused_rows:
                tid = track_ids[r]
                self.tracks[tid].disappeared += 1
                if self.tracks[tid].disappeared > self.max_disappeared:
                    del self.tracks[tid]

            # Register new tracks for unmatched detections
            unused_cols = set(range(len(input_centroids))) - used_cols
            for c in unused_cols:
                self._register_track(input_centroids[c], detections[c]['bbox'])

        return list(self.tracks.values())

    def _register_track(self, centroid: Tuple[int, int], bbox: Tuple[int, int, int, int]):
        self.tracks[self.next_track_id] = TrackedPerson(self.next_track_id, centroid, bbox)
        self.next_track_id += 1

    def check_virtual_line_crossings(
        self,
        line: List[int],
        entry_direction: str = "TOP_TO_BOTTOM"
    ) -> List[Dict[str, Any]]:
        """
        Examines trajectory of each track against virtual line [x1, y1, x2, y2].
        Returns list of newly confirmed crossing events:
        [{
            'track_id': int,
            'employee_id': Optional[int],
            'employee_name': Optional[str],
            'confidence': float,
            'event_type': 'ENTRY' | 'EXIT',
            'timestamp': datetime,
            'face_crop': Optional[np.ndarray],
            'centroid': (x, y)
        }]
        """
        now = datetime.utcnow()
        crossing_events = []

        for track_id, track in self.tracks.items():
            if len(track.history) < 3:
                continue

            # Need at least two trajectory segments across the line
            curr_pos = track.history[-1]
            prev_pos = track.history[-3]

            d_curr = calculate_signed_distance(curr_pos, line)
            d_prev = calculate_signed_distance(prev_pos, line)

            # Check if trajectory crossed the line plane
            if (d_prev < 0 and d_curr > 0) or (d_prev > 0 and d_curr < 0):
                # Debounce check for this specific track
                if track.last_crossing_time:
                    elapsed = (now - track.last_crossing_time).total_seconds()
                    if elapsed < self.cooldown_seconds:
                        continue

                # Determine direction:
                # If d_prev < 0 and d_curr > 0: Side A -> Side B
                # If d_prev > 0 and d_curr < 0: Side B -> Side A
                # We normalize direction based on entry_direction setting
                if entry_direction in ["TOP_TO_BOTTOM", "LEFT_TO_RIGHT"]:
                    event_type = "ENTRY" if (d_prev < 0 and d_curr > 0) else "EXIT"
                else:  # BOTTOM_TO_TOP or RIGHT_TO_LEFT
                    event_type = "EXIT" if (d_prev < 0 and d_curr > 0) else "ENTRY"

                # Check employee-level debounce (if employee was already recognized)
                if track.employee_id is not None:
                    last_event = self.employee_last_event.get(track.employee_id)
                    if last_event:
                        last_type, last_time = last_event
                        if (now - last_time).total_seconds() < self.cooldown_seconds:
                            continue

                track.last_crossing_time = now
                track.last_crossing_type = event_type
                track.has_crossed = True

                if track.employee_id is not None:
                    self.employee_last_event[track.employee_id] = (event_type, now)

                face_crop = track.face_crops[-1] if len(track.face_crops) > 0 else None

                crossing_events.append({
                    'track_id': track.track_id,
                    'employee_id': track.employee_id,
                    'employee_name': track.employee_name,
                    'confidence': track.identification_confidence,
                    'event_type': event_type,
                    'timestamp': now,
                    'face_crop': face_crop,
                    'centroid': curr_pos
                })

        return crossing_events
