const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function escapeXml(unsafe) {
  if (unsafe === undefined || unsafe === null) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function p(text, options = {}) {
  const {
    style = 'Normal',
    bold = false,
    italic = false,
    color = null,
    size = null, // in half-pts
    align = null,
    spacingBefore = null,
    spacingAfter = null,
    indentLeft = null,
    hanging = null,
    shdFill = null
  } = options;

  let pPr = '';
  let pPrChildren = '';

  if (style && style !== 'Normal') {
    pPrChildren += `<w:pStyle w:val="${style}"/>`;
  }
  if (align) {
    pPrChildren += `<w:jc w:val="${align}"/>`;
  }
  if (spacingBefore !== null || spacingAfter !== null) {
    pPrChildren += `<w:spacing ${spacingBefore !== null ? `w:before="${spacingBefore}"` : ''} ${spacingAfter !== null ? `w:after="${spacingAfter}"` : ''}/>`;
  }
  if (indentLeft !== null || hanging !== null) {
    pPrChildren += `<w:ind ${indentLeft !== null ? `w:left="${indentLeft}"` : ''} ${hanging !== null ? `w:hanging="${hanging}"` : ''}/>`;
  }
  if (shdFill) {
    pPrChildren += `<w:shd w:val="clear" w:color="auto" w:fill="${shdFill}"/>`;
  }

  if (pPrChildren) {
    pPr = `<w:pPr>${pPrChildren}</w:pPr>`;
  }

  let rPr = '';
  let rPrChildren = '';
  if (bold) rPrChildren += '<w:b/>';
  if (italic) rPrChildren += '<w:i/>';
  if (color) rPrChildren += `<w:color w:val="${color}"/>`;
  if (size) rPrChildren += `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`;

  if (rPrChildren) {
    rPr = `<w:rPr>${rPrChildren}</w:rPr>`;
  }

  return `<w:p>${pPr}<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

function pMulti(runs, options = {}) {
  const {
    style = 'Normal',
    align = null,
    spacingBefore = null,
    spacingAfter = null,
    indentLeft = null,
    hanging = null,
    shdFill = null
  } = options;

  let pPr = '';
  let pPrChildren = '';

  if (style && style !== 'Normal') {
    pPrChildren += `<w:pStyle w:val="${style}"/>`;
  }
  if (align) {
    pPrChildren += `<w:jc w:val="${align}"/>`;
  }
  if (spacingBefore !== null || spacingAfter !== null) {
    pPrChildren += `<w:spacing ${spacingBefore !== null ? `w:before="${spacingBefore}"` : ''} ${spacingAfter !== null ? `w:after="${spacingAfter}"` : ''}/>`;
  }
  if (indentLeft !== null || hanging !== null) {
    pPrChildren += `<w:ind ${indentLeft !== null ? `w:left="${indentLeft}"` : ''} ${hanging !== null ? `w:hanging="${hanging}"` : ''}/>`;
  }
  if (shdFill) {
    pPrChildren += `<w:shd w:val="clear" w:color="auto" w:fill="${shdFill}"/>`;
  }

  if (pPrChildren) {
    pPr = `<w:pPr>${pPrChildren}</w:pPr>`;
  }

  const runsXml = runs.map(r => {
    let rPr = '';
    let rPrChildren = '';
    if (r.bold) rPrChildren += '<w:b/>';
    if (r.italic) rPrChildren += '<w:i/>';
    if (r.color) rPrChildren += `<w:color w:val="${r.color}"/>`;
    if (r.size) rPrChildren += `<w:sz w:val="${r.size}"/><w:szCs w:val="${r.size}"/>`;
    if (r.font) rPrChildren += `<w:rFonts w:ascii="${r.font}" w:hAnsi="${r.font}"/>`;

    if (rPrChildren) {
      rPr = `<w:rPr>${rPrChildren}</w:rPr>`;
    }
    return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(r.text)}</w:t></w:r>`;
  }).join('');

  return `<w:p>${pPr}${runsXml}</w:p>`;
}

function heading1(text) {
  return p(text, { style: 'Heading1', bold: true, color: '1E3A8A', size: 36, spacingBefore: 360, spacingAfter: 140 });
}

function heading2(text) {
  return p(text, { style: 'Heading2', bold: true, color: '2563EB', size: 28, spacingBefore: 260, spacingAfter: 100 });
}

function heading3(text) {
  return p(text, { style: 'Heading3', bold: true, color: '1F2937', size: 24, spacingBefore: 180, spacingAfter: 80 });
}

function bullet(title, text) {
  return pMulti([
    { text: '•  ', bold: true, color: '2563EB', font: 'Calibri' },
    { text: title ? `${title}: ` : '', bold: true, color: '1F2937' },
    { text: text, color: '374151' }
  ], { indentLeft: 480, hanging: 240, spacingAfter: 80 });
}

function codeLine(text) {
  return p(text, {
    style: 'CodeBlock',
    spacingBefore: 40,
    spacingAfter: 40
  });
}

function callout(title, body) {
  return pMulti([
    { text: `${title}\n`, bold: true, color: '1E40AF', size: 24 },
    { text: body, color: '1E3A8A', size: 21 }
  ], {
    shdFill: 'EFF6FF',
    indentLeft: 360,
    spacingBefore: 180,
    spacingAfter: 200
  });
}

function table(headers, rows, colWidths = []) {
  let xml = '<w:tbl>';
  xml += '<w:tblPr>';
  xml += '<w:tblStyle w:val="TableGrid"/>';
  xml += '<w:tblW w:w="0" w:type="auto"/>';
  xml += '<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>';
  xml += '</w:tblPr>';

  if (colWidths.length > 0) {
    xml += '<w:tblGrid>';
    for (const w of colWidths) {
      xml += `<w:gridCol w:w="${w}"/>`;
    }
    xml += '</w:tblGrid>';
  }

  // Header row
  xml += '<w:tr><w:trPr><w:tblHeader/></w:trPr>';
  headers.forEach((h, i) => {
    const wAttr = colWidths[i] ? `<w:tcW w:w="${colWidths[i]}" w:type="dxa"/>` : '';
    xml += `<w:tc><w:tcPr>${wAttr}<w:shd w:val="clear" w:color="auto" w:fill="1E3A8A"/></w:tcPr>`;
    xml += p(h, { bold: true, color: 'FFFFFF', size: 21, spacingAfter: 60, spacingBefore: 60 });
    xml += '</w:tc>';
  });
  xml += '</w:tr>';

  // Data rows
  rows.forEach((row, rIdx) => {
    const fill = rIdx % 2 === 0 ? 'FFFFFF' : 'F8FAFC';
    xml += '<w:tr>';
    row.forEach((cell, cIdx) => {
      const wAttr = colWidths[cIdx] ? `<w:tcW w:w="${colWidths[cIdx]}" w:type="dxa"/>` : '';
      xml += `<w:tc><w:tcPr>${wAttr}<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/></w:tcPr>`;
      xml += p(cell, { color: '1F2937', size: 20, spacingAfter: 50, spacingBefore: 50 });
      xml += '</w:tc>';
    });
    xml += '</w:tr>';
  });

  xml += '</w:tbl>';
  return xml;
}

function buildDocument() {
  const parts = [];

  // Document Header / Title
  parts.push(p('VISIONPASS AI: CCTV EMPLOYEE ATTENDANCE SYSTEM', {
    bold: true,
    size: 44,
    color: '1E3A8A',
    align: 'center',
    spacingBefore: 200,
    spacingAfter: 80
  }));

  parts.push(p('Complete Technical Architecture, Deep Learning Pipeline, Business Logic, and AI Agent Context Guide', {
    italic: true,
    size: 24,
    color: '4B5563',
    align: 'center',
    spacingAfter: 280
  }));

  // Notice Banner for AI Ingestion
  parts.push(callout(
    'PROMPT & CONTEXT INSTRUCTION FOR AI ASSISTANTS',
    'You are assisting with the VisionPass AI (cam_att) codebase. This document is a complete, authoritative specification of the system architecture, mathematical formulations, database schemas, computer vision pipelines, and business logic. When modifying or generating code, adhere strictly to the established patterns: FastAPI asynchronous routes, SQLAlchemy Repository Pattern, OpenCV YuNet/SFace inference pipelines, and React 19 / Tailwind CSS v4 frontend views.'
  ));

  // Section 1: Executive Summary
  parts.push(heading1('1. Executive Summary & Core Objectives'));
  parts.push(p('VisionPass AI is an enterprise-grade automated employee attendance management system designed to replace conventional fingerprint biometric readers and manual punch-cards with intelligent CCTV video stream analytics. It connects to live RTSP camera streams (such as CP Plus or Dahua cameras), local USB webcams, or pre-recorded MP4/AVI video files to track employee movements across entrance thresholds without requiring physical contact or slowing down employee movement.'));
  parts.push(p('The system automates the complete attendance lifecycle: detecting faces, extracting 128-dimensional biometric embeddings, matching individuals against enrolled employee records, tracking trajectories across customizable virtual lines, computing gross and net working hours, enforcing shift schedule rules (including grace periods and early departure detection), isolating uncertain detections in a human-supervised review queue, and maintaining an immutable audit log for manual corrections.'));

  // Section 2: Technology Stack
  parts.push(heading1('2. Technology Stack & Architectural Highlights'));
  parts.push(table(
    ['Layer', 'Technology', 'Role & Technical Implementation'],
    [
      ['Backend', 'Python 3.13 + FastAPI', 'Asynchronous REST APIs, background camera worker threads, MJPEG live video feeds, CORS middleware, lifespan events.'],
      ['Deep Learning (Detection)', 'OpenCV DNN YuNet', 'Pretrained ONNX face detector (face_detection_yunet_2023mar.onnx) with 70% confidence threshold and Haar cascade fallback.'],
      ['Deep Learning (Recognition)', 'OpenCV DNN SFace', 'Pretrained ONNX face recognizer (face_recognition_sface_2021dec.onnx) extracting 128-D normalized feature embeddings compared via Cosine Similarity.'],
      ['Tracking & Geometry', 'Centroid Tracker + Trajectory Math', 'Euclidean distance Hungarian-proxy tracking with 30-frame history and 2D signed-distance virtual crossing vector evaluation.'],
      ['Database & ORM', 'SQLite + SQLAlchemy 2.0', 'Clean Data Access Layer using the Repository Pattern (BaseRepository, EmployeeRepository, etc.), fully ready for PostgreSQL migration.'],
      ['Authentication & Security', 'JWT + Bcrypt (Passlib)', 'OAuth2 Bearer tokens (HS256, 24h expiration), salted password hashing, role-based authorization (SUPERADMIN, ADMIN, VIEWER).'],
      ['Reporting Engine', 'pandas + openpyxl', 'Automated formatted .csv and .xlsx workbook generation for payroll integration.'],
      ['Frontend', 'React 19 + Vite 8', 'Single Page Application with interactive HTML5 canvas line calibration, responsive cards, and real-time state synchronization.'],
      ['Styling & Icons', 'Tailwind CSS v4 + Lucide React', 'Dark-slate glassmorphism aesthetics with curated color tokens and responsive layouts.']
    ],
    [2400, 3600, 8000]
  ));

  // Section 3: Directory Structure
  parts.push(heading1('3. Complete Project Directory Structure'));
  parts.push(p('The repository is cleanly partitioned into a modular Python FastAPI backend and a React Vite frontend:'));
  const tree = [
    'cam_att/',
    '├── backend/',
    '│   ├── app/',
    '│   │   ├── config.py                  # Pydantic BaseSettings, paths, thresholds, JWT keys',
    '│   │   ├── database.py                # SQLAlchemy engine, sessionmaker, declarative Base',
    '│   │   ├── main.py                    # FastAPI entrypoint, CORS, startup lifespan, router registry',
    '│   │   ├── models/                    # Database models (AdminUser, ShiftSchedule, Employee, etc.)',
    '│   │   ├── repositories/              # Repository Pattern clean data access layer',
    '│   │   ├── schemas/                   # Pydantic validation schemas for requests and responses',
    '│   │   ├── services/                  # Business logic (Face recognition, Tracker, Calculations, etc.)',
    '│   │   └── routers/                   # API routes (auth, employees, cameras, attendance, shifts, etc.)',
    '│   ├── data/attendance.db             # SQLite database file',
    '│   ├── models/                        # Pretrained ONNX weights (YuNet face detection & SFace recognition)',
    '│   ├── storage/                       # Local file storage (faces, snapshots, videos, exports, backups)',
    '│   ├── scripts/                       # Seeding, sample video generation, backup/restore, and test runner',
    '│   ├── tests/test_attendance_system.py# Comprehensive unit and integration test suite',
    '│   └── requirements.txt               # Backend Python package dependencies',
    '├── frontend/',
    '│   ├── src/',
    '│   │   ├── api/client.js              # REST API client with JWT Bearer token auto-interception',
    '│   │   ├── context/AuthContext.jsx    # React authentication provider & session state',
    '│   │   ├── components/                # Reusable UI (Navbar, Sidebar, StatCard, Badge, Modal, Canvas)',
    '│   │   ├── pages/                     # Application pages (Overview, LiveAttendance, DailySummary, etc.)',
    '│   │   ├── App.jsx                    # Root view routing',
    '│   │   └── index.css                  # Tailwind CSS v4 design tokens',
    '│   ├── vite.config.js                 # Vite development proxy to backend (:8000)',
    '│   └── package.json                   # React and Tailwind dependencies',
    '└── README.md                          # Full project documentation'
  ];
  tree.forEach(line => parts.push(codeLine(line)));

  // Section 4: Database Schema & Entity Models
  parts.push(heading1('4. Database Schema & Data Models Specification'));
  parts.push(p('The database layer employs SQLAlchemy 2.0 with strict relationship mappings and foreign key cascades:'));

  parts.push(heading2('4.1 Administrative Users (admin_users)'));
  parts.push(bullet('id', 'Integer primary key'));
  parts.push(bullet('username', 'String(50), unique, indexed, mandatory'));
  parts.push(bullet('email', 'String(100), unique, indexed, mandatory'));
  parts.push(bullet('hashed_password', 'String(255) containing bcrypt hash'));
  parts.push(bullet('role', 'String(20): SUPERADMIN, ADMIN, or VIEWER'));
  parts.push(bullet('is_active', 'Boolean status flag (default True)'));

  parts.push(heading2('4.2 Shift Schedules (shift_schedules)'));
  parts.push(bullet('id', 'Integer primary key'));
  parts.push(bullet('name & code', 'Descriptive name and unique uppercase code (e.g., GENERAL)'));
  parts.push(bullet('start_time & end_time', 'HH:MM:SS format strings (e.g., 09:00:00 and 18:00:00)'));
  parts.push(bullet('grace_period_minutes', 'Minutes after shift start before employee is flagged late (default 15)'));
  parts.push(bullet('early_exit_threshold_minutes', 'Minutes before shift end before departure is flagged early (default 15)'));
  parts.push(bullet('working_days', 'Comma-separated string: MON,TUE,WED,THU,FRI'));
  parts.push(bullet('is_overnight & is_default', 'Flags for shifts that cross midnight and the system-wide default shift'));

  parts.push(heading2('4.3 Employees & Biometrics (employees, face_enrollments)'));
  parts.push(bullet('employees', 'id, employee_code (unique), full_name, department, email, phone, shift_schedule_id (FK), is_active.'));
  parts.push(bullet('face_enrollments', 'id, employee_id (FK with cascade delete), embedding_json (128-D float vector serialized to JSON string), photo_path, quality_score, model_name (SFace), is_active.'));

  parts.push(heading2('4.4 Camera Configurations (camera_configs)'));
  parts.push(bullet('camera_id', 'Unique alphanumeric identifier (e.g., CAM_ENTRANCE_01)'));
  parts.push(bullet('source_type', 'VIDEO_FILE, RTSP_STREAM, or WEBCAM'));
  parts.push(bullet('video_file_path & stream_url', 'Paths or RTSP URL credentials (never leaked to frontend)'));
  parts.push(bullet('crossing_line', 'JSON array storing [x1, y1, x2, y2] coordinates'));
  parts.push(bullet('entry_direction', 'TOP_TO_BOTTOM, BOTTOM_TO_TOP, LEFT_TO_RIGHT, or RIGHT_TO_LEFT'));
  parts.push(bullet('confidence_threshold & cooldown_seconds', 'Default 0.60 (60%) and 15 seconds debounce'));
  parts.push(bullet('connection_status', 'CONNECTED, DISCONNECTED, ERROR, or RECONNECTING'));

  parts.push(heading2('4.5 Attendance Events & Daily Summaries (attendance_events, daily_attendance_records)'));
  parts.push(bullet('attendance_events', 'Raw detection records: id, event_uuid, employee_id, camera_id, event_type (ENTRY or EXIT), event_timestamp, confidence, track_id, snapshot_path, processing_status (CONFIRMED, FLAGGED, MANUALLY_CORRECTED, REJECTED).'));
  parts.push(bullet('daily_attendance_records', 'Aggregated daily metrics: employee_id, record_date, shift_id, first_arrival, final_departure, gross_elapsed_seconds, net_time_inside_seconds, time_outside_seconds, total_entries, total_exits, is_late, late_minutes, is_early_departure, early_departure_minutes, status (PRESENT, ABSENT, INCOMPLETE, ON_LEAVE, CORRECTED), is_manually_corrected, correction_notes.'));

  parts.push(heading2('4.6 Supervised Reviews & Auditability (pending_reviews, audit_logs, camera_outages)'));
  parts.push(bullet('pending_reviews', 'Queue for unrecognized or low-confidence faces: review_uuid, camera_id, event_type, snapshot_path, detected_at, confidence, suggested_employee_id, status (PENDING, APPROVED, REJECTED), resolved_by, resolution_notes.'));
  parts.push(bullet('audit_logs', 'Immutable audit ledger: action_type, performed_by, entity_type, entity_id, change_timestamp, original_values (JSON), updated_values (JSON), reason (mandatory), ip_address.'));
  parts.push(bullet('camera_outages', 'Stream interruption logs: camera_id, outage_start, outage_end, duration_seconds, reason.'));

  // Section 5: Computer Vision & Attendance Engine Mechanics
  parts.push(heading1('5. Computer Vision & Attendance Engine Mechanics'));

  parts.push(heading2('5.1 Face Detection & Alignment'));
  parts.push(p('Video frames are resized to a target width of 640px to ensure real-time throughput. OpenCV DNN YuNet (FaceDetectorYN) detects face bounding boxes [x, y, w, h] and five facial landmarks (right eye, left eye, nose tip, right mouth corner, left mouth corner). Detections below score_threshold (0.70) are discarded. If YuNet fails on older hardware, a built-in Haar Cascade classifier acts as a resilient fallback.'));

  parts.push(heading2('5.2 128-Dimensional Face Feature Embedding & Cosine Similarity'));
  parts.push(p('OpenCV DNN SFace (FaceRecognizerSF) aligns the detected face using landmarks and extracts a 128-dimensional floating-point vector. The vector is normalized: v_norm = v / ||v||.'));
  parts.push(p('During recognition, live embeddings are compared against enrolled employee embeddings using Cosine Similarity:'));
  parts.push(p('Cosine Similarity = dot_product(u, v)'));
  parts.push(p('The employee yielding the highest similarity >= confidence_threshold (default 0.60) is selected. If no enrolled face exceeds the threshold, the detection is classified as UNKNOWN and routed to the Pending Review queue.'));

  parts.push(heading2('5.3 Centroid Tracking & 2D Virtual Line Traversal'));
  parts.push(p('The PersonTracker maintains active identities across frames:'));
  parts.push(bullet('Euclidean Distance Association', 'Matches frame detections with existing tracks using centroid distance matrices. If the distance exceeds max_distance (80 pixels), a new track is initialized.'));
  parts.push(bullet('Trajectory Deque', 'Maintains the last 30 centroid coordinates for each tracked individual.'));
  parts.push(bullet('Signed Distance Math', 'For a virtual crossing line from (x1, y1) to (x2, y2), the signed 2D cross-product distance D of a centroid (px, py) is calculated as:'));
  parts.push(codeLine('D = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1)'));
  parts.push(p('A crossing is confirmed when consecutive trajectory points span opposite signs (D_prev * D_curr < 0). The direction is mapped based on the camera configuration:'));
  parts.push(bullet('TOP_TO_BOTTOM', 'D_prev < 0 and D_curr > 0 => ENTRY; D_prev > 0 and D_curr < 0 => EXIT'));
  parts.push(bullet('BOTTOM_TO_TOP', 'D_prev < 0 and D_curr > 0 => EXIT; D_prev > 0 and D_curr < 0 => ENTRY'));
  parts.push(bullet('Cooldown Debounce', 'Multi-layer debounce (track-level, employee-level, and database duplicate checks within 15 seconds) suppresses repeated event triggers while hovering near the door or replaying recorded footage.'));

  parts.push(heading2('5.4 Precision Attendance Calculation Formulas'));
  parts.push(bullet('First Arrival & Final Departure', 'Earliest confirmed ENTRY and latest confirmed EXIT of the calendar day.'));
  parts.push(bullet('Gross Elapsed Time', 'Gross Time = Final Departure - First Arrival'));
  parts.push(bullet('Net Time Inside', 'Sum of all confirmed entry-to-exit working intervals: Net Inside = sum(t_exit_i - t_entry_i)'));
  parts.push(bullet('Time Outside', 'Sum of all break intervals between departure and subsequent re-entry: Time Outside = sum(t_next_entry_i - t_exit_i)'));
  parts.push(bullet('Lateness Calculation', 'If First Arrival > Shift Start + Grace Period Minutes (e.g. 09:15:00 for a 09:00:00 shift), the employee is flagged late and late_minutes = First Arrival - Shift Start.'));
  parts.push(bullet('Early Departure Calculation', 'If Final Departure < Shift End - Early Exit Threshold Minutes, the employee is flagged early and early_minutes = Shift End - Final Departure.'));
  parts.push(bullet('Incomplete Records', 'If an employee has an entry without a matching exit (or vice versa), the status is marked as INCOMPLETE. Gross elapsed time is set to 0 rather than inventing an arbitrary departure timestamp.'));

  // Section 6: REST API Surface Reference
  parts.push(heading1('6. REST API Surface Reference'));
  parts.push(table(
    ['Method', 'Endpoint Route', 'Description & Access Control'],
    [
      ['POST', '/api/v1/auth/login', 'Authenticates admin credentials, returns JWT Bearer token.'],
      ['GET', '/api/v1/auth/me', 'Returns the current authenticated user identity and role.'],
      ['GET', '/api/v1/employees', 'Lists all employees with shift and enrollment status.'],
      ['POST', '/api/v1/employees', 'Creates new employee record.'],
      ['POST', '/api/v1/employees/{id}/enroll-face', 'Uploads face image or accepts webcam capture; extracts and stores 128-D embedding.'],
      ['GET', '/api/v1/cameras', 'Lists all configured cameras with connection statuses.'],
      ['POST', '/api/v1/cameras/{id}/calibrate-line', 'Updates virtual crossing line coordinates and direction mapping.'],
      ['GET', '/api/v1/cameras/{id}/feed', 'Streams real-time MJPEG video with bounding boxes and line overlay.'],
      ['POST', '/api/v1/cameras/{id}/start | stop', 'Starts or stops background video worker thread.'],
      ['GET', '/api/v1/attendance/daily', 'Retrieves daily summary records for a specified date.'],
      ['POST', '/api/v1/attendance/manual-correct', 'Applies manual attendance correction with mandatory audit reason.'],
      ['GET', '/api/v1/reviews/pending', 'Lists unassigned/low-confidence face snapshots in the review queue.'],
      ['POST', '/api/v1/reviews/{uuid}/approve', 'Assigns pending snapshot to an employee and recalculates attendance.'],
      ['POST', '/api/v1/reviews/{uuid}/reject', 'Rejects uncertain detection as invalid.'],
      ['GET', '/api/v1/exports/attendance', 'Generates and downloads filtered CSV or Excel (.xlsx) workbooks.'],
      ['GET', '/api/v1/audit/logs', 'Returns immutable audit trail of all manual corrections and system actions.']
    ],
    [1600, 4800, 7600]
  ));

  // Section 7: Frontend Views & Component Architecture
  parts.push(heading1('7. Frontend Views & Component Architecture'));
  parts.push(bullet('Overview (/dashboard)', 'Executive dashboard displaying KPI stat cards (Total Present, Lateness count, Missing Exits, Active Cameras), live crossings feed, and camera status badges.'));
  parts.push(bullet('Live Monitoring (/live)', 'Real-time CCTV viewer streaming backend MJPEG frames with real-time bounding box annotations, centroid trajectories, and virtual line states.'));
  parts.push(bullet('Daily Summary (/daily)', 'Comprehensive employee attendance table for the selected date displaying arrival, departure, gross hours, net working time, break time outside, and status badges. Provides a "Correct" action button for manual adjustments.'));
  parts.push(bullet('Attendance History (/history)', 'Searchable multi-day historical ledger with filters for date range, employee code, department, and attendance status.'));
  parts.push(bullet('Employee Management (/employees)', 'Roster management with modal forms for employee onboarding and a biometric enrollment suite supporting drag-and-drop photo upload or direct webcam snapshots.'));
  parts.push(bullet('Camera Settings (/cameras)', 'Camera management dashboard with interactive HTML5 canvas overlay allowing administrators to drag endpoints (P1 and P2) to reposition the virtual line across entrance doorways and configure entry direction.'));
  parts.push(bullet('Shift Configuration (/shifts)', 'Shift editor for setting working hours, grace periods, early exit thresholds, and working day schedules.'));
  parts.push(bullet('Manual Review Queue (/reviews)', 'Inspection queue displaying cropped face snapshots of unrecognized or uncertain individuals for supervisor verification.'));
  parts.push(bullet('Audit Logs (/audit)', 'Compliance view displaying an immutable ledger of all administrative interventions with timestamp, user ID, original values, modified values, and justification notes.'));
  parts.push(bullet('Reports Export (/reports)', 'Payroll export suite generating formatted Excel (.xlsx) and CSV reports with custom date range filters.'));

  // Section 8: Quickstart, Seeding & Testing
  parts.push(heading1('8. Developer Quickstart, Database Seeding & Verification'));
  parts.push(p('The application includes an automated test and simulation suite:'));
  parts.push(codeLine('# 1. Setup Backend:'));
  parts.push(codeLine('cd backend'));
  parts.push(codeLine('pip install -r requirements.txt'));
  parts.push(codeLine('python scripts/seed_database.py'));
  parts.push(codeLine('python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload'));
  parts.push(p('Default Admin Credentials: Username: admin | Password: admin123 | Role: SUPERADMIN'));
  parts.push(codeLine('# 2. Setup Frontend:'));
  parts.push(codeLine('cd frontend'));
  parts.push(codeLine('npm install'));
  parts.push(codeLine('npm run dev -- --host 127.0.0.1 --port 5173'));
  parts.push(codeLine('# 3. Run Automated Test Suite:'));
  parts.push(codeLine('python backend/scripts/run_test_suite.py'));
  parts.push(p('Verified Unit Tests in test_attendance_system.py:'));
  parts.push(bullet('test_01_auth_and_password_hashing', 'bcrypt hashing, password validation, and JWT decoding.'));
  parts.push(bullet('test_02_attendance_calculations_normal_day', 'Validates reference benchmark (09:10 In, 13:00 Out, 13:45 In, 18:15 Out) => exactly 9h 5m gross, 8h 20m net inside, 45m outside.'));
  parts.push(bullet('test_03_late_arrival_and_early_departure', 'Validates lateness beyond grace period and early departure flags.'));
  parts.push(bullet('test_04_incomplete_record_handling', 'Ensures missing exits flag records as INCOMPLETE without fabricating timestamps.'));
  parts.push(bullet('test_05_duplicate_event_suppression', 'Ensures cooldown debounce and replay duplicate events are rejected.'));
  parts.push(bullet('test_06_virtual_line_crossing_and_direction', 'Validates 2D cross-product line traversal and direction classification.'));
  parts.push(bullet('test_07_manual_correction_and_audit_logging', 'Validates mandatory reasons and audit log entries for corrections.'));
  parts.push(bullet('test_08_exports_generation', 'Verifies formatted CSV and Excel spreadsheet generation.'));

  // Section 9: Guidelines for AI Agents
  parts.push(heading1('9. Engineering Rules & Extension Guidelines'));
  parts.push(bullet('Maintain Repository Pattern', 'Never write raw database queries inside routers or services. Always define or update methods in the appropriate repository (app/repositories/).'));
  parts.push(bullet('Never Fabricate Missing Timestamps', 'If an employee has an unmatched entry or exit, preserve the raw events and mark the record status as INCOMPLETE.'));
  parts.push(bullet('Enforce Mandatory Audit Reasons', 'All manual correction endpoints must require a non-empty reason (minimum 5 characters) and record an immutable entry in the audit_logs table.'));
  parts.push(bullet('Thread Safety in Camera Workers', 'The VideoWorker thread modifies latest_jpeg_frame; always use the self.lock mutex when reading or writing stream frames.'));
  parts.push(bullet('PostgreSQL Migration Ready', 'Avoid SQLite-specific functions or syntax; ensure all schema migrations and queries remain standard ANSI SQL compatible.'));

  return parts.join('\n');
}

function generateDocx(outputPath) {
  const tempDir = path.join(process.env.TEMP, 'visionpass_docx_' + Date.now());
  fs.mkdirSync(path.join(tempDir, '_rels'), { recursive: true });
  fs.mkdirSync(path.join(tempDir, 'word', '_rels'), { recursive: true });
  fs.mkdirSync(path.join(tempDir, 'docProps'), { recursive: true });

  // [Content_Types].xml
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;
  fs.writeFileSync(path.join(tempDir, '[Content_Types].xml'), contentTypes, 'utf8');

  // _rels/.rels
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;
  fs.writeFileSync(path.join(tempDir, '_rels', '.rels'), rootRels, 'utf8');

  // word/_rels/document.xml.rels
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
  fs.writeFileSync(path.join(tempDir, 'word', '_rels', 'document.xml.rels'), docRels, 'utf8');

  // docProps/core.xml
  const coreProps = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>VisionPass AI: CCTV Employee Attendance System Specification</dc:title>
  <dc:subject>Project Architecture, Deep Learning Pipeline, and AI Context Specification</dc:subject>
  <dc:creator>VisionPass AI Engineering Team</dc:creator>
  <cp:keywords>FastAPI, OpenCV, YuNet, SFace, CCTV, React, Attendance, Centroid Tracking</cp:keywords>
  <dcterms:created xsi:type="dcterms:W3CDTF">2026-11-05T10:30:00Z</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">2026-11-05T10:30:00Z</dcterms:modified>
</cp:coreProperties>`;
  fs.writeFileSync(path.join(tempDir, 'docProps', 'core.xml'), coreProps, 'utf8');

  // docProps/app.xml
  const appProps = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes">
  <Application>Microsoft Office Word</Application>
  <DocSecurity>0</DocSecurity>
  <ScaleCrop>false</ScaleCrop>
  <Company>VisionPass AI</Company>
</Properties>`;
  fs.writeFileSync(path.join(tempDir, 'docProps', 'app.xml'), appProps, 'utf8');

  // word/styles.xml
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
        <w:szCs w:val="22"/>
        <w:color w:val="1F2937"/>
        <w:lang w:val="en-US"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:after="140" w:line="276" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:next w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:keepNext/>
      <w:spacing w:before="360" w:after="160"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
      <w:b/>
      <w:color w:val="1E3A8A"/>
      <w:sz w:val="36"/>
      <w:szCs w:val="36"/>
    </w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:next w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:keepNext/>
      <w:spacing w:before="260" w:after="120"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>
      <w:b/>
      <w:color w:val="2563EB"/>
      <w:sz w:val="28"/>
      <w:szCs w:val="28"/>
    </w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="heading 3"/>
    <w:basedOn w:val="Normal"/>
    <w:next w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:keepNext/>
      <w:spacing w:before="180" w:after="80"/>
    </w:pPr>
    <w:rPr>
      <w:b/>
      <w:color w:val="1F2937"/>
      <w:sz w:val="24"/>
      <w:szCs w:val="24"/>
    </w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="CodeBlock">
    <w:name w:val="Code Block"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>
      <w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>
      <w:spacing w:before="60" w:after="60" w:line="240" w:lineRule="auto"/>
      <w:ind w:left="360" w:right="360"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>
      <w:sz w:val="19"/>
      <w:szCs w:val="19"/>
      <w:color w:val="0F172A"/>
    </w:rPr>
  </w:style>
  <w:style w:type="table" w:default="1" w:styleId="TableGrid">
    <w:name w:val="Table Grid"/>
    <w:tblPr>
      <w:tblBorders>
        <w:top w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
        <w:left w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
        <w:bottom w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
        <w:right w:val="single" w:sz="6" w:space="0" w:color="CBD5E1"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
      </w:tblBorders>
      <w:tblCellMar>
        <w:top w:w="120" w:type="dxa"/>
        <w:left w:w="160" w:type="dxa"/>
        <w:bottom w:w="120" w:type="dxa"/>
        <w:right w:w="160" w:type="dxa"/>
      </w:tblCellMar>
    </w:tblPr>
  </w:style>
</w:styles>`;
  fs.writeFileSync(path.join(tempDir, 'word', 'styles.xml'), styles, 'utf8');

  // word/document.xml
  const docBody = buildDocument();
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${docBody}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;
  fs.writeFileSync(path.join(tempDir, 'word', 'document.xml'), documentXml, 'utf8');

  if (fs.existsSync(outputPath)) {
    fs.unlinkSync(outputPath);
  }

  // Zip the directory into .docx using zip_docx.ps1 with strict forward slash normalization
  const zipScriptPath = path.resolve(__dirname, 'zip_docx.ps1');
  const psCmd = `powershell -NoProfile -ExecutionPolicy Bypass -File "${zipScriptPath}" -SourceDir "${tempDir}" -ZipFile "${outputPath}"`;
  execSync(psCmd);

  // Clean up temp
  fs.rmSync(tempDir, { recursive: true, force: true });
  console.log(`[Success] Word document generated successfully at: ${outputPath}`);
}

const targetPath = path.resolve(__dirname, '../../VisionPass_AI_Project_Documentation.docx');
generateDocx(targetPath);
