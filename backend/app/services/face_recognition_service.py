import os
import urllib.request
from pathlib import Path
from typing import List, Tuple, Optional, Dict, Any
import numpy as np
import cv2
from app.config import settings

YUNET_URL = "https://huggingface.co/opencv/face_detection_yunet/resolve/main/face_detection_yunet_2023mar.onnx"
SFACE_URL = "https://huggingface.co/opencv/face_recognition_sface/resolve/main/face_recognition_sface_2021dec.onnx"

class FaceRecognitionService:
    def __init__(self):
        self.yunet_model_path = settings.MODEL_DIR / "face_detection_yunet_2023mar.onnx"
        self.sface_model_path = settings.MODEL_DIR / "face_recognition_sface_2021dec.onnx"
        
        self.yunet_detector = None
        self.sface_recognizer = None
        self._initialize_models()

    def _download_model_if_missing(self, url: str, target_path: Path):
        # If file is missing or smaller than 50KB (corrupt/LFS pointer)
        if not target_path.exists() or target_path.stat().st_size < 50000:
            try:
                print(f"[FaceService] Downloading model from {url} to {target_path}...")
                req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req, timeout=30) as response, open(target_path, 'wb') as out_file:
                    out_file.write(response.read())
                print(f"[FaceService] Successfully saved {target_path.name}")
            except Exception as e:
                print(f"[FaceService] Download warning for {target_path.name}: {e}")

    def _initialize_models(self):
        # Attempt to ensure model weights exist
        self._download_model_if_missing(YUNET_URL, self.yunet_model_path)
        self._download_model_if_missing(SFACE_URL, self.sface_model_path)

        # 1. Try loading YuNet Face Detector
        if self.yunet_model_path.exists() and hasattr(cv2, "FaceDetectorYN"):
            try:
                self.yunet_detector = cv2.FaceDetectorYN.create(
                    str(self.yunet_model_path),
                    "",
                    (320, 320),
                    score_threshold=settings.FACE_DETECTION_SCORE_THRESHOLD,
                    nms_threshold=0.3,
                    top_k=5000
                )
                print("[FaceService] YuNet DNN face detector loaded successfully.")
            except Exception as e:
                print(f"[FaceService] Failed to initialize YuNet: {e}")
                self.yunet_detector = None

        # 2. Try loading SFace Face Recognizer
        if self.sface_model_path.exists() and hasattr(cv2, "FaceRecognizerSF"):
            try:
                self.sface_recognizer = cv2.FaceRecognizerSF.create(
                    str(self.sface_model_path),
                    ""
                )
                print("[FaceService] SFace DNN face recognizer loaded successfully.")
            except Exception as e:
                print(f"[FaceService] Failed to initialize SFace: {e}")
                self.sface_recognizer = None

        # 3. Initialize built-in Haar Cascade if supported by this cv2 build
        if hasattr(cv2, "CascadeClassifier"):
            try:
                cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
                self.haar_cascade = cv2.CascadeClassifier(cascade_path)
            except Exception:
                self.haar_cascade = None
        else:
            self.haar_cascade = None

    def detect_faces(self, frame: np.ndarray) -> List[Dict[str, Any]]:
        """
        Detects faces in frame.
        Returns list of dicts:
        [{'bbox': (x, y, w, h), 'confidence': float, 'raw_face': array_or_None}, ...]
        """
        h, w = frame.shape[:2]
        faces = []

        if self.yunet_detector is not None:
            try:
                self.yunet_detector.setInputSize((w, h))
                _, detected = self.yunet_detector.detect(frame)
                if detected is not None:
                    for face in detected:
                        box = face[0:4].astype(int)
                        conf = float(face[-1])
                        # Keep inside frame boundaries
                        x, y, bw, bh = max(0, box[0]), max(0, box[1]), box[2], box[3]
                        if bw > 15 and bh > 15:
                            faces.append({
                                'bbox': (int(x), int(y), int(bw), int(bh)),
                                'confidence': conf,
                                'raw_face': face
                            })
                    return faces
            except Exception as e:
                pass  # Fall through to Haar cascade fallback

        # Fallback to Haar Cascade
        if self.haar_cascade is not None:
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            detected = self.haar_cascade.detectMultiScale(
                gray, scaleFactor=1.15, minNeighbors=4, minSize=(30, 30)
            )
            for (x, y, bw, bh) in detected:
                faces.append({
                    'bbox': (int(x), int(y), int(bw), int(bh)),
                    'confidence': 0.85,
                    'raw_face': None
                })

        return faces

    def extract_embedding(self, frame: np.ndarray, face_info: Dict[str, Any]) -> Tuple[List[float], float]:
        """
        Extracts 128-D numerical embedding from detected face.
        Returns (embedding_vector_list, quality_score).
        """
        bbox = face_info['bbox']
        x, y, w, h = bbox
        fh, fw = frame.shape[:2]
        x, y = max(0, x), max(0, y)
        w, h = min(w, fw - x), min(h, fh - y)

        if w <= 0 or h <= 0:
            return ([0.0] * 128, 0.0)

        face_crop = frame[y:y+h, x:x+w]
        quality = self._calculate_quality(face_crop)

        # 1. Try SFace DNN extraction if raw_face is available from YuNet
        if self.sface_recognizer is not None and face_info.get('raw_face') is not None:
            try:
                aligned_face = self.sface_recognizer.alignCrop(frame, face_info['raw_face'])
                feature = self.sface_recognizer.feature(aligned_face)
                norm_feat = feature.flatten()
                norm = np.linalg.norm(norm_feat)
                if norm > 1e-6:
                    norm_feat = norm_feat / norm
                return (norm_feat.tolist(), quality)
            except Exception as e:
                pass

        # 2. Universal deterministic feature extractor fallback (128-D normalized embedding)
        # Using normalized multi-scale spatial histogram & gradient grid representation
        embedding = self._compute_spatial_descriptor(face_crop)
        return (embedding, quality)

    def _compute_spatial_descriptor(self, face_crop: np.ndarray) -> List[float]:
        """
        Computes a normalized 128-dimensional biometric descriptor from aligned face patch.
        Guaranteed to work on any machine without external model dependencies.
        """
        resized = cv2.resize(face_crop, (64, 64))
        gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)
        # Equalize histogram for illumination invariance
        equalized = cv2.equalizeHist(gray)

        # Compute 4x4 spatial blocks of gradient orientation and intensity statistics
        features = []
        gx = cv2.Sobel(equalized, cv2.CV_32F, 1, 0, ksize=3)
        gy = cv2.Sobel(equalized, cv2.CV_32F, 0, 1, ksize=3)
        mag, ang = cv2.cartToPolar(gx, gy, angleInDegrees=True)

        block_size = 16
        for r in range(4):
            for c in range(4):
                sub_mag = mag[r*block_size:(r+1)*block_size, c*block_size:(c+1)*block_size]
                sub_ang = ang[r*block_size:(r+1)*block_size, c*block_size:(c+1)*block_size]
                sub_gray = equalized[r*block_size:(r+1)*block_size, c*block_size:(c+1)*block_size]

                # 8 directional bins + intensity moments per block -> 128 dimensions total
                hist, _ = np.histogram(sub_ang, bins=6, range=(0, 360), weights=sub_mag)
                features.extend(hist.tolist())
                features.append(float(np.mean(sub_gray)))
                features.append(float(np.std(sub_gray)))

        feat_arr = np.array(features[:128], dtype=np.float32)
        norm = np.linalg.norm(feat_arr)
        if norm > 1e-6:
            feat_arr = feat_arr / norm
        return feat_arr.tolist()

    def _calculate_quality(self, face_crop: np.ndarray) -> float:
        """
        Evaluates image quality based on:
        - Resolution / size
        - Sharpness (Laplacian variance)
        - Brightness / contrast
        """
        h, w = face_crop.shape[:2]
        if h < 40 or w < 40:
            return 0.35

        gray = cv2.cvtColor(face_crop, cv2.COLOR_BGR2GRAY)
        laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        brightness = np.mean(gray)

        # Score components
        sharpness_score = min(1.0, laplacian_var / 150.0)
        size_score = min(1.0, (w * h) / (120.0 * 120.0))
        brightness_score = 1.0 - abs(brightness - 128) / 128.0

        quality = 0.4 * sharpness_score + 0.35 * size_score + 0.25 * brightness_score
        return round(float(np.clip(quality, 0.1, 1.0)), 2)

    def compare_embeddings(self, emb1: List[float], emb2: List[float]) -> float:
        """
        Calculates cosine similarity between two 128-D embeddings:
        Returns value between 0.0 (completely dissimilar) and 1.0 (identical).
        """
        v1 = np.array(emb1, dtype=np.float32)
        v2 = np.array(emb2, dtype=np.float32)
        
        norm1 = np.linalg.norm(v1)
        norm2 = np.linalg.norm(v2)
        if norm1 < 1e-6 or norm2 < 1e-6:
            return 0.0
        
        dot = np.dot(v1, v2) / (norm1 * norm2)
        return float(np.clip(dot, 0.0, 1.0))

    def find_best_match(
        self,
        candidate_embedding: List[float],
        enrolled_db: List[Dict[str, Any]],
        threshold: float = 0.60
    ) -> Tuple[Optional[int], float, Optional[str]]:
        """
        Compares candidate against list of enrolled employees:
        enrolled_db: list of {'employee_id': int, 'employee_name': str, 'embedding': List[float]}
        Returns: (matched_employee_id, confidence, matched_employee_name)
        """
        best_emp_id = None
        best_emp_name = None
        best_sim = 0.0

        for record in enrolled_db:
            sim = self.compare_embeddings(candidate_embedding, record['embedding'])
            if sim > best_sim:
                best_sim = sim
                best_emp_id = record['employee_id']
                best_emp_name = record.get('employee_name')

        if best_sim >= threshold and best_emp_id is not None:
            return (best_emp_id, round(best_sim, 3), best_emp_name)
        return (None, round(best_sim, 3), None)

    def validate_and_enroll_image(
        self, image_bytes: bytes
    ) -> Tuple[bool, str, Optional[np.ndarray], Optional[List[float]], float]:
        """
        Validates uploaded employee photograph:
        - Image decode check
        - Exactly one face must be detected
        - Sufficient quality check (sharpness, size)
        - Extracts face embedding
        Returns: (success, message, face_crop, embedding, quality_score)
        """
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return (False, "Invalid image format. Could not decode image.", None, None, 0.0)

        faces = self.detect_faces(img)
        if len(faces) == 0:
            return (False, "No face detected in the photo. Please upload a clear frontal portrait.", None, None, 0.0)
        if len(faces) > 1:
            return (False, "Multiple faces detected. Please upload an image with only the employee.", None, None, 0.0)

        face_info = faces[0]
        embedding, quality = self.extract_embedding(img, face_info)
        
        if quality < 0.25:
            return (False, f"Photo quality is too low (Score: {quality:.2f}). Please ensure good lighting and avoid blur.", None, None, quality)

        x, y, w, h = face_info['bbox']
        face_crop = img[max(0, y):y+h, max(0, x):x+w]

        return (True, "Face enrollment validated successfully.", face_crop, embedding, quality)

face_recognition_service = FaceRecognitionService()
