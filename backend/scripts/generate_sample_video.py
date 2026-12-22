import os
import math
from pathlib import Path
import numpy as np
import cv2

OUTPUT_DIR = Path(__file__).resolve().parent.parent / "storage"
VIDEO_DIR = OUTPUT_DIR / "videos"
FACE_DIR = OUTPUT_DIR / "faces"

VIDEO_DIR.mkdir(parents=True, exist_ok=True)
FACE_DIR.mkdir(parents=True, exist_ok=True)

def create_face_portrait(name: str, skin_color: tuple, hair_color: tuple, eye_color: tuple, glasses: bool = False) -> np.ndarray:
    """
    Creates a clean, recognizable 120x120 synthetic face portrait for testing and enrollment.
    """
    face = np.full((120, 120, 3), 240, dtype=np.uint8)
    
    # Head contour (oval)
    cv2.ellipse(face, (60, 65), (38, 48), 0, 0, 360, skin_color, -1)
    cv2.ellipse(face, (60, 65), (38, 48), 0, 0, 360, (skin_color[0]-30, skin_color[1]-30, skin_color[2]-30), 2)

    # Hair
    cv2.ellipse(face, (60, 36), (39, 24), 0, 180, 360, hair_color, -1)
    
    # Eyes
    cv2.circle(face, (46, 58), 6, (255, 255, 255), -1)
    cv2.circle(face, (74, 58), 6, (255, 255, 255), -1)
    cv2.circle(face, (46, 58), 3, eye_color, -1)
    cv2.circle(face, (74, 58), 3, eye_color, -1)

    # Eyebrows
    cv2.line(face, (40, 50), (52, 50), hair_color, 2)
    cv2.line(face, (68, 50), (80, 50), hair_color, 2)

    # Nose
    cv2.line(face, (60, 60), (60, 74), (160, 140, 120), 2)
    cv2.line(face, (56, 74), (64, 74), (160, 140, 120), 2)

    # Mouth (Smile)
    cv2.ellipse(face, (60, 84), (14, 8), 0, 0, 180, (70, 70, 180), 2)

    # Optional Glasses
    if glasses:
        cv2.rectangle(face, (38, 52), (54, 64), (40, 40, 40), 2)
        cv2.rectangle(face, (66, 52), (82, 64), (40, 40, 40), 2)
        cv2.line(face, (54, 58), (66, 58), (40, 40, 40), 2)

    return face

def generate_cctv_sample_video():
    width, height = 640, 480
    fps = 25
    duration_sec = 16
    total_frames = fps * duration_sec
    video_path = VIDEO_DIR / "sample_entrance.mp4"

    # Create face portraits for 3 registered employees + 1 unknown visitor
    alice_face = create_face_portrait("Alice", (195, 215, 245), (30, 50, 90), (120, 70, 40), glasses=False)
    bob_face = create_face_portrait("Bob", (170, 190, 230), (20, 20, 20), (50, 50, 50), glasses=True)
    carol_face = create_face_portrait("Carol", (200, 220, 250), (40, 90, 140), (80, 130, 60), glasses=False)
    unknown_face = create_face_portrait("Unknown", (150, 175, 210), (10, 10, 10), (20, 20, 20), glasses=False)

    # Save portrait files for Alice, Bob, Carol to storage/faces/
    cv2.imwrite(str(FACE_DIR / "alice_portrait.jpg"), alice_face)
    cv2.imwrite(str(FACE_DIR / "bob_portrait.jpg"), bob_face)
    cv2.imwrite(str(FACE_DIR / "carol_portrait.jpg"), carol_face)
    cv2.imwrite(str(FACE_DIR / "unknown_portrait.jpg"), unknown_face)

    # Video Writer
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    out = cv2.VideoWriter(str(video_path), fourcc, fps, (width, height))

    if not out.isOpened():
        print(f"[Error] Could not open video writer for {video_path}")
        return

    print(f"[Video Generator] Generating {total_frames} frames of entrance CCTV footage...")

    # Person itineraries:
    # (name, face_img, body_color, start_frame, end_frame, start_y, end_y, x_pos)
    itineraries = [
        # Alice Johnson: Enters (Frames 15 to 110: y: 80 -> 380, crossing y=240 at frame 60)
        ("Alice", alice_face, (180, 80, 60), 15, 110, 80, 380, 220),
        # Bob Smith: Enters (Frames 60 to 160: y: 80 -> 380, crossing y=240 at frame 110)
        ("Bob", bob_face, (80, 140, 80), 70, 170, 80, 380, 380),
        # Carol White: Enters (Frames 130 to 230: y: 80 -> 380, crossing y=240 at frame 180)
        ("Carol", carol_face, (160, 100, 180), 140, 240, 80, 380, 300),
        # Alice Johnson: Exits (Frames 220 to 320: y: 380 -> 80, crossing y=240 at frame 270)
        ("Alice", alice_face, (180, 80, 60), 230, 330, 380, 80, 240),
        # Unknown Visitor: Enters (Frames 300 to 390: y: 80 -> 380, crossing y=240 at frame 345)
        ("Unknown", unknown_face, (90, 90, 90), 300, 395, 80, 380, 320),
    ]

    for f_idx in range(total_frames):
        # 1. Background scene: Office Entrance Hallway
        frame = np.full((height, width, 3), 225, dtype=np.uint8)
        
        # Floor perspective tiles
        for ty in range(120, height, 40):
            cv2.line(frame, (0, ty), (width, ty), (200, 200, 200), 1)
        for tx in range(0, width, 60):
            cv2.line(frame, (tx, 120), (tx + (tx - 320) // 2, height), (210, 210, 210), 1)

        # Entrance doorway wall and glass doors
        cv2.rectangle(frame, (0, 0), (width, 120), (160, 170, 180), -1)
        cv2.rectangle(frame, (160, 20), (480, 120), (220, 240, 250), -1)
        cv2.rectangle(frame, (160, 20), (480, 120), (100, 110, 120), 3)
        cv2.line(frame, (320, 20), (320, 120), (100, 110, 120), 2)
        
        # Signboard above door
        cv2.rectangle(frame, (230, 5), (410, 25), (40, 60, 90), -1)
        cv2.putText(frame, "CORPORATE ENTRANCE", (240, 19), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255, 255, 255), 1)

        # Reception desk on left
        cv2.rectangle(frame, (20, 200), (120, 320), (120, 90, 60), -1)
        cv2.putText(frame, "RECEPTION", (30, 260), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (240, 240, 240), 1)

        # Timestamp in top-right
        simulated_time_sec = f_idx / fps
        cv2.putText(frame, f"CCTV 01 - LIVE ENTRANCE | T+{simulated_time_sec:04.1f}s", (10, 470),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, (80, 80, 80), 1)

        # Render walking persons
        for (name, face_img, body_color, s_frame, e_frame, start_y, end_y, x_pos) in itineraries:
            if s_frame <= f_idx <= e_frame:
                progress = (f_idx - s_frame) / float(e_frame - s_frame)
                curr_y = int(start_y + (end_y - start_y) * progress)
                
                # Bobbing movement for natural walking gait
                bounce = int(4 * abs(math.sin(progress * 16 * math.pi)))
                curr_y += bounce

                # Render person body (shoulders, torso)
                body_w = 46
                body_h = 60
                bx = x_pos - body_w // 2
                by = curr_y + 36
                cv2.rectangle(frame, (bx, by), (bx + body_w, by + body_h), body_color, -1)
                cv2.rectangle(frame, (bx, by), (bx + body_w, by + body_h), (50, 50, 50), 1)

                # Render Face (resized to 48x48)
                face_resized = cv2.resize(face_img, (48, 48))
                fx = x_pos - 24
                fy = curr_y - 12
                if 0 <= fy < height - 48 and 0 <= fx < width - 48:
                    frame[fy:fy+48, fx:fx+48] = face_resized

        out.write(frame)

    out.release()
    print(f"[Video Generator] Successfully generated sample video: {video_path}")

if __name__ == "__main__":
    generate_cctv_sample_video()
