"""Pydantic models for all WebSocket event payloads."""

from __future__ import annotations

from enum import Enum
from typing import List, Optional

from pydantic import BaseModel


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------

class AIMode(str, Enum):
    AI = "ai"
    HYBRID = "hybrid"
    FALLBACK = "fallback"


class TrafficPhase(str, Enum):
    GREEN = "green"
    YELLOW = "yellow"
    RED = "red"


class VehicleType(str, Enum):
    CAR = "car"
    TRUCK = "truck"
    BUS = "bus"
    EMERGENCY = "emergency"


# ---------------------------------------------------------------------------
# Sub-models
# ---------------------------------------------------------------------------

class VehicleDetection(BaseModel):
    type: VehicleType
    bbox: List[float]  # [x, y, w, h] normalised


class LaneData(BaseModel):
    lane_id: str
    congestion: float          # 0-100
    queue: int                 # vehicles waiting
    speed: float               # avg km/h
    vehicle_count: int
    vehicles: List[VehicleDetection] = []
    is_degraded: bool = False


# ---------------------------------------------------------------------------
# WebSocket event payloads
# ---------------------------------------------------------------------------

class LaneUpdate(BaseModel):
    type: str = "lane_update"
    intersection_id: str
    lanes: List[LaneData]


class PredictionUpdate(BaseModel):
    type: str = "prediction"
    intersection_id: str
    horizon: List[float]           # predicted congestion values
    confidence: float              # 0-100
    confidence_band_upper: List[float]
    confidence_band_lower: List[float]
    timestamp: str


class EmergencyEvent(BaseModel):
    type: str = "emergency"
    active: bool
    estimated_clearance_sec: int = 0
    cleared_path: List[str] = []   # intersection IDs


class AIDecision(BaseModel):
    type: str = "ai_decision"
    intersection_id: str
    lane_id: str
    green_duration: float
    mode: AIMode
    confidence: float
    decision_explanation: str
    timestamp: str


class IntersectionState(BaseModel):
    type: str = "intersection_state"
    intersection_id: str
    traffic_light_phase: TrafficPhase
    countdown_sec: int
    degraded_lanes: List[str] = []
    green_wave_active: bool = False


class SystemMetrics(BaseModel):
    type: str = "system_metrics"
    latency_ms: float
    wait_time_reduction_pct: float
    co2_saved_kg: float
    throughput_vph: int           # vehicles per hour
    prediction_accuracy: float    # 0-100
    active_mode: AIMode
    control_mode: str = "adaptive"
    mode_reason: str = ""
    prediction_confidence: float = 0.0


class WhatIfCommand(BaseModel):
    """Incoming command from frontend."""
    command: str   # e.g. "trigger_emergency", "surge_traffic", "degrade_lane", "block_lane", "camera_failure"
    params: dict = {}
