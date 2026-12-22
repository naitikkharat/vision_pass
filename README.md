# VisionPass AI: CCTV Employee Attendance Management System

An enterprise-grade, web-based employee attendance management system that uses CCTV cameras and pretrained deep learning models to recognize registered employees, track their movement across a virtual entrance line, and automatically record entry and exit times with full audit trails.

---

## 1. System Overview & Architecture

### Highlights
- **Face Detection & Embedding Engine**: OpenCV DNN **YuNet** face detector paired with **SFace** generating **128-dimensional numerical feature embeddings**. Employs cosine distance comparison with configurable confidence thresholds.
- **Centroid & Trajectory Movement Tracking**: Multi-person tracking across frames with Euclidean distance association, trajectory history, and dwell-time/cooldown suppression (prevents repeated counting while hovering near the entrance).
- **Interactive Virtual Crossing Line**: Customizable virtual detection line `[x1, y1, x2, y2]` with vector-based direction classification (`TOP_TO_BOTTOM` or `BOTTOM_TO_TOP` mapping to `ENTRY` vs `EXIT`).
- **Precision Attendance Calculations**:
  - **Gross Elapsed Time**: Elapsed duration between first confirmed entry and final confirmed exit.
  - **Net Time Inside**: Exact sum of valid entry-to-exit working intervals.
  - **Time Outside**: Sum of intervals between departure and subsequent re-entry (e.g. lunch breaks).
  - **Schedule & Shift Rules**: Automated lateness detection (against shift start + grace period) and early departure detection (against shift end - threshold).
  - **Incomplete Sequence Handling**: Explicitly flags missing exits as `INCOMPLETE` without fabricating missing timestamps.
- **Supervised Review Queue**: Segregated queue for unknown faces and low-confidence detections allowing authorized administrators to review captured snapshots and approve, assign, or reject.
- **Manual Attendance Correction**: Full edit suite requiring a mandatory audit reason, recording administrator identity, original values, and updated values in an immutable audit ledger.
- **Outage Monitoring & Auto-Reconnect**: Tracks stream loss, retries connections automatically, and logs outage durations.
- **Export Center**: One-click filtered CSV and Excel (`.xlsx`) downloads for payroll processing.

---

## 2. Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Frontend** | React 19 + Vite 8 | Single Page Application with interactive canvas and responsive cards |
| **Styling** | Tailwind CSS v4 | Curated dark-slate aesthetics, glassmorphism, Lucide icons |
| **Backend** | Python 3.13 + FastAPI | Asynchronous REST APIs, MJPEG streaming, background worker threads |
| **AI / Video Processing** | OpenCV 5.0.0 | YuNet face detector + SFace recognizer (128-D ONNX models) |
| **Database** | SQLite + SQLAlchemy 2.0 | Repository Pattern architecture (ready for PostgreSQL migration) |
| **Security & Auth** | JWT + bcrypt | Secure password hashing, Bearer tokens, immutable audit logs |
| **Reports** | pandas + openpyxl | Automated formatted `.csv` and `.xlsx` workbooks |

---

## 3. Project Structure

```
cam_att/
├── backend/
│   ├── app/
│   │   ├── config.py                  # Environment settings, thresholds, directory paths
│   │   ├── database.py                # SQLAlchemy engine, session maker, base model
│   │   ├── models/                    # Database models (Employee, Camera, Attendance, Shift, Audit, etc.)
│   │   ├── repositories/              # Clean Data Access Layer (Repository Pattern)
│   │   ├── schemas/                   # Pydantic validation schemas
│   │   ├── services/
│   │   │   ├── auth_service.py        # bcrypt hashing, JWT issuance and verification
│   │   │   ├── face_recognition_service.py # YuNet + SFace embedding extractor & quality evaluator
│   │   │   ├── person_tracker.py      # Centroid tracker, trajectory history, virtual line crossings
│   │   │   ├── attendance_calculation_service.py # Gross, Net, Outside time, lateness engine
│   │   │   ├── video_worker.py        # Multi-threaded background camera inference & MJPEG streamer
│   │   │   ├── camera_manager.py      # Camera lifecycle, auto-reconnect, and stream manager
│   │   │   └── export_service.py      # CSV and Excel report generators
│   │   ├── routers/                   # API routes (auth, employees, cameras, attendance, shifts, reviews, audit)
│   │   └── main.py                    # FastAPI application, CORS, lifespan startup/shutdown
│   ├── data/
│   │   └── attendance.db              # SQLite database file
│   ├── models/                        # Pretrained ONNX weights (YuNet and SFace)
│   ├── storage/
│   │   ├── faces/                     # Enrolled employee face reference photos
│   │   ├── snapshots/                 # Captured crossing snapshot images
│   │   ├── videos/                    # Recorded CCTV footage (e.g. sample_entrance.mp4)
│   │   └── backups/                   # Automated database backups
│   ├── scripts/
│   │   ├── generate_sample_video.py   # Generates entrance CCTV footage with simulated employee crossings
│   │   ├── seed_database.py           # Seeds default admin, shifts, cameras, employees, and embeddings
│   │   ├── db_backup_restore.py       # Instant database backup and restore utility
│   │   └── run_test_suite.py          # Automated test suite runner
│   ├── tests/
│   │   └── test_attendance_system.py  # Unit tests covering calculations, crossings, and duplicate checks
│   └── requirements.txt               # Python package dependencies
├── frontend/
│   ├── src/
│   │   ├── api/client.js              # REST API client with JWT interception
│   │   ├── context/AuthContext.jsx    # React authentication provider
│   │   ├── components/                # Navbar, Sidebar, StatCard, Badge, Modal, VirtualLineCanvas
│   │   ├── pages/                     # Overview, LiveMonitoring, DailySummary, History, Employees, Shifts, etc.
│   │   ├── index.css                  # Modern Tailwind CSS v4 styling and glassmorphism tokens
│   │   └── App.jsx                    # Root view routing
│   ├── index.html                     # HTML5 entry with Inter font
│   ├── vite.config.js                 # Vite configuration with proxying to backend (:8000)
│   └── package.json                   # React and Tailwind dependencies
└── README.md                          # Full system documentation
```

---

## 4. Quickstart: Installation & Running Locally

### Step 1: Backend Setup
```bash
# Navigate to the backend directory
cd backend

# Install Python requirements
pip install -r requirements.txt

# Run the seeding script (generates sample CCTV footage and enrolled employee faces)
python scripts/seed_database.py

# Start the FastAPI server
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
The backend API is now running on `http://127.0.0.1:8000`. API documentation is available at `http://127.0.0.1:8000/docs`.

### Step 2: Frontend Setup
```bash
# In a separate terminal, navigate to the frontend directory
cd frontend

# Install dependencies
npm install

# Start the Vite development server
npm run dev -- --host 127.0.0.1 --port 5173
```
Open your browser at `http://127.0.0.1:5173`.

---

## 5. Administrator Setup & Credentials

Default administrative login credentials pre-seeded in the database:
- **Username**: `admin`
- **Password**: `admin123`
- **Role**: `SUPERADMIN`

Administrators have exclusive permissions to:
1. Register and edit employees.
2. Enroll and delete sensitive face biometric data.
3. Configure camera sources, virtual crossing line coordinates, and direction mappings.
4. Review uncertain detections in the Manual Review queue.
5. Manually correct attendance records with an audit trail.
6. Export CSV and Excel reports.

---

## 6. Testing & Demonstration with Recorded CCTV Video

The application includes an end-to-end recorded video demonstration pipeline that requires no physical CCTV camera:

1. **Synthetic CCTV Video Generator**: `backend/scripts/generate_sample_video.py` renders a 640x480 office entrance CCTV video (`sample_entrance.mp4`) with walking human avatars and distinct face portraits:
   - **Alice Johnson (`EMP001`)**: Enters through the gate (crossing line -> `ENTRY`), spends time inside, then leaves (crossing line -> `EXIT`).
   - **Bob Smith (`EMP002`)**: Enters through the gate (`ENTRY`).
   - **Carol White (`EMP003`)**: Enters through the gate (`ENTRY`).
   - **Unknown Visitor**: Enters through the gate (unrecognized face -> triggers `Manual Review Queue`).
2. **Replay Duplicate Suppression**: Replaying recorded footage will **never** generate duplicate events. The system performs second-level exact matching and cooldown debounce checks before creating events.
3. **Custom Test Video Upload**: Administrators can upload their own `.mp4` or `.avi` footage directly in the **Camera Settings** tab.

---

## 7. Camera Configuration & Live CCTV Integration

### A. Recorded Video Source
- **Source Type**: `VIDEO_FILE`
- **Video Path**: `storage/videos/sample_entrance.mp4` (or any uploaded MP4 file).

### B. Live Network Camera Source (RTSP / CP Plus)
- **Source Type**: `RTSP_STREAM`
- **Stream URL**: Configurable RTSP stream string, e.g.:
  `rtsp://username:password@192.168.1.100:554/cam/realmonitor?channel=1&subtype=0`
- **Security**: Camera credentials are saved server-side only and are never exposed in frontend responses.
- **Auto-Reconnection**: If an RTSP camera stream drops, the worker automatically logs an outage start, retries every 5 seconds, closes the outage on recovery, and updates the dashboard status badge.

### C. Local Webcam
- **Source Type**: `WEBCAM`
- **Stream Index**: `0` or `1` for local laptop cameras.

---

## 8. Interactive Virtual Crossing Line Calibration

In the **Camera Settings** section of the dashboard:
1. The administrator is presented with an interactive canvas overlaid on the live camera frame.
2. Drag the cyan handle ($P_1$) and emerald handle ($P_2$) to place the virtual line across the entrance doorway.
3. Set **Entry Direction**:
   - `TOP_TO_BOTTOM`: Movement downward across the line is recorded as `ENTRY`; movement upward is recorded as `EXIT`.
   - `BOTTOM_TO_TOP`: Movement upward across the line is recorded as `ENTRY`; movement downward is `EXIT`.
   - `LEFT_TO_RIGHT`: Movement left-to-right is `ENTRY`; right-to-left is `EXIT`.
4. Adjust **Cooldown (Debounce)** (e.g. 15 seconds) to prevent repeated triggers while an employee stands near the door.
5. Adjust **Confidence Threshold** (default: 60%) to balance recognition sensitivity and security.

---

## 9. Attendance Calculations & Shift Rules

For each employee on a given workday:
- **First Arrival**: Earliest confirmed `ENTRY` of the day.
- **Final Departure**: Latest confirmed `EXIT` of the day.
- **Gross Elapsed Time**: Total time span between first entry and final exit:
  $$\text{Gross Time} = \text{Final Departure} - \text{First Arrival}$$
- **Net Time Inside**: Sum of valid $[t_{\text{entry}}, t_{\text{exit}}]$ intervals:
  $$\text{Net Inside} = \sum (t_{\text{exit}} - t_{\text{entry}})$$
- **Time Outside**: Sum of $[t_{\text{exit}}, t_{\text{next\_entry}}]$ break intervals:
  $$\text{Time Outside} = \sum (t_{\text{next\_entry}} - t_{\text{exit}})$$
- **Lateness**: If $\text{First Arrival} > \text{Shift Start} + \text{Grace Period}$.
- **Early Departure**: If $\text{Final Departure} < \text{Shift End} - \text{Early Exit Threshold}$.
- **Incomplete Records**: If an employee has an entry without a matching exit, the system marks the status as `INCOMPLETE` rather than inventing an exit time.

---

## 10. Manual Attendance Correction & Audit Ledger

1. Open **Daily Summary** and click **Correct** on any employee's record.
2. Select correction mode:
   - *Override Arrival / Departure Timestamps*
   - *Insert Missed Entry Event*
   - *Insert Missed Exit Event*
3. Provide a **Mandatory Reason for Correction** (minimum 5 characters).
4. The system updates the attendance record and logs an immutable entry in the `audit_logs` table containing:
   - Admin username
   - Timestamp (UTC)
   - Original record values
   - Updated values
   - Justification reason

---

## 11. Database Backup & Restore Utility

Use the automated script to backup and restore the database:

```bash
# Create an immediate database backup
python backend/scripts/db_backup_restore.py --backup

# Restore from a backup snapshot (automatically creates a safety copy of the current database before restoring)
python backend/scripts/db_backup_restore.py --restore backend/storage/backups/attendance_backup_YYYYMMDD_HHMMSS.db
```

---

## 12. Automated Test Suite & Validation

Run the comprehensive unit test suite:
```bash
python backend/scripts/run_test_suite.py
```

### Verified Test Cases:
1. `test_01_auth_and_password_hashing`: Verifies bcrypt hashing, password validation, and JWT decoding.
2. `test_02_attendance_calculations_normal_day`: Validates the prompt's reference example (09:10 In, 13:00 Out, 13:45 In, 18:15 Out) $\rightarrow$ exactly **9h 5m gross**, **8h 20m net inside**, and **45m outside**.
3. `test_03_late_arrival_and_early_departure`: Validates lateness calculation beyond grace period and early departure.
4. `test_04_incomplete_record_handling`: Ensures missing exits flag records as `INCOMPLETE` without fabricating timestamps.
5. `test_05_duplicate_event_suppression`: Ensures cooldown debounce and exact replay duplicate events are rejected.
6. `test_06_virtual_line_crossing_and_direction`: Validates 2D cross-product line traversal and direction classification.
7. `test_07_manual_correction_and_audit_logging`: Validates mandatory reasons and audit log entries for manual corrections.
8. `test_08_exports_generation`: Verifies CSV and Excel spreadsheet generation.

---

## 13. Known Limitations & Future Roadmap

1. **Lighting & Occlusion**: Strong backlighting, extreme oblique angles ($>45^\circ$), or face coverings (masks, caps) reduce recognition confidence. Uncertain detections are gracefully routed to the Manual Review queue.
2. **Simultaneous Crossings**: Centroid tracking handles multiple persons, but extreme physical occlusion where one person completely blocks another may require adding a dedicated multi-class YOLO-Pose/ByteTrack pipeline in Milestone 6.
3. **PostgreSQL Migration**: The database layer is isolated behind the Repository Pattern (`BaseRepository`, `EmployeeRepository`, etc.). Migrating to PostgreSQL simply requires updating the connection URI in `backend/app/config.py` (`postgresql://user:pass@host/db`).
4. **CP Plus Live RTSP Integration**: When physical CP Plus cameras are deployed, verify the sub-stream RTSP URL in camera settings (`/cam/realmonitor?channel=1&subtype=1`) for low latency on local laptops.
