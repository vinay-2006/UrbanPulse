"""
Computer vision module for prototype vehicle density estimation.

This module provides a lightweight, demo-friendly approach:
- Accepts a road-scene image
- Performs background-agnostic segmentation for moving-object-like blobs
- Estimates vehicle count and occupancy density

Note: For hackathon/prototype evaluation this is intentionally simple and fast,
not a production-grade detector.
"""

from __future__ import annotations

import io
import importlib
import os
from dataclasses import dataclass
from typing import Dict, List

import cv2
import numpy as np


@dataclass
class VisionResult:
    vehicle_count: int
    density_percent: float
    boxes: List[List[int]]
    confidence: float


class VisionEngine:
    """Image-based vehicle density estimator."""

    def __init__(self) -> None:
        self._min_blob_area = 160
        self._vehicle_classes = {2, 3, 5, 7}  # car, motorcycle, bus, truck (COCO)
        self._detector_name = "opencv-fallback"
        self._yolo_model = None
        model_name = os.getenv("YOLO_MODEL", "yolov8n.pt")
        try:
            ultralytics_mod = importlib.import_module("ultralytics")
            yolo_cls = getattr(ultralytics_mod, "YOLO")
            self._yolo_model = yolo_cls(model_name)
            self._detector_name = f"yolo:{model_name}"
        except Exception:
            self._yolo_model = None
            self._detector_name = "opencv-fallback"

    def analyze_image_bytes(self, image_bytes: bytes) -> Dict[str, object]:
        image = self._decode_image(image_bytes)
        if self._yolo_model is not None:
            result = self._detect_vehicles_yolo(image)
        else:
            result = self._detect_vehicles_opencv(image)

        return {
            "vehicle_count": result.vehicle_count,
            "density_percent": round(result.density_percent, 1),
            "boxes": result.boxes,
            "confidence": round(result.confidence, 1),
            "detector": self._detector_name,
        }

    def _decode_image(self, image_bytes: bytes) -> np.ndarray:
        arr = np.frombuffer(io.BytesIO(image_bytes).read(), dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Invalid image data. Could not decode input.")
        return img

    def _detect_vehicles_yolo(self, image: np.ndarray) -> VisionResult:
        yolo_result = self._yolo_model.predict(source=image, verbose=False, conf=0.25)[0]
        boxes: List[List[int]] = []
        confidences: List[float] = []
        occupied_pixels = 0

        for box in yolo_result.boxes:
            cls = int(box.cls[0].item())
            if cls not in self._vehicle_classes:
                continue

            x1, y1, x2, y2 = [int(v) for v in box.xyxy[0].tolist()]
            w = max(1, x2 - x1)
            h = max(1, y2 - y1)
            boxes.append([x1, y1, w, h])
            occupied_pixels += w * h
            confidences.append(float(box.conf[0].item()))

        image_area = max(image.shape[0] * image.shape[1], 1)
        density_percent = min(100.0, (occupied_pixels / image_area) * 100.0)
        vehicle_count = len(boxes)
        confidence = (sum(confidences) / len(confidences) * 100.0) if confidences else 35.0

        return VisionResult(
            vehicle_count=vehicle_count,
            density_percent=density_percent,
            boxes=boxes,
            confidence=max(35.0, min(98.0, confidence)),
        )

    def _detect_vehicles_opencv(self, image: np.ndarray) -> VisionResult:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        blur = cv2.GaussianBlur(gray, (5, 5), 0)

        # Adaptive threshold + morphology to isolate object-like regions.
        thresh = cv2.adaptiveThreshold(
            blur,
            255,
            cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
            cv2.THRESH_BINARY_INV,
            21,
            4,
        )

        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
        cleaned = cv2.morphologyEx(thresh, cv2.MORPH_OPEN, kernel, iterations=1)
        cleaned = cv2.dilate(cleaned, kernel, iterations=2)

        contours, _ = cv2.findContours(cleaned, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        boxes: List[List[int]] = []
        occupied_pixels = 0

        for contour in contours:
            area = cv2.contourArea(contour)
            if area < self._min_blob_area:
                continue

            x, y, w, h = cv2.boundingRect(contour)

            # Basic aspect-ratio gate to filter obvious noise.
            aspect = w / max(h, 1)
            if aspect < 0.3 or aspect > 4.5:
                continue

            boxes.append([int(x), int(y), int(w), int(h)])
            occupied_pixels += int(w * h)

        image_area = max(image.shape[0] * image.shape[1], 1)
        density_percent = min(100.0, (occupied_pixels / image_area) * 100.0)

        vehicle_count = len(boxes)
        confidence = 55.0 + min(vehicle_count * 3.0, 35.0) - abs(20.0 - density_percent) * 0.25
        confidence = max(35.0, min(95.0, confidence))

        return VisionResult(
            vehicle_count=vehicle_count,
            density_percent=density_percent,
            boxes=boxes,
            confidence=confidence,
        )
