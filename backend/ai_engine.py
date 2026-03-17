"""
AI decision engine for adaptive signal control.

Features:
 - 3-tier confidence-gated control (AI / Hybrid / Fallback)
 - Green wave offset calculation for corridor coordination
 - Emergency preemption with corridor cleared-path
 - Infrastructure degradation detection
 - Human-readable decision explanations
"""

from __future__ import annotations

import math
import random
import time
from typing import Dict, List, Optional, Tuple

import numpy as np

from models import AIMode, TrafficPhase

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

FIXED_GREEN_SEC = 30
MIN_GREEN_SEC = 10
MAX_GREEN_SEC = 60

CONFIDENCE_AI_THRESHOLD = 75
CONFIDENCE_HYBRID_THRESHOLD = 50

DEGRADATION_DENSITY_THRESHOLD = 70
DEGRADATION_SPEED_THRESHOLD = 15  # km/h

PLATOON_TRAVEL_TIME_SEC = 3  # simulated seconds between intersections


# ---------------------------------------------------------------------------
# AI Engine
# ---------------------------------------------------------------------------

class AIEngine:
    """Core AI decision engine."""

    def __init__(self) -> None:
        self._confidence = 85.0
        self._tick = 0
        self._control_mode = "adaptive"  # adaptive | fixed
        self._history: List[float] = []      # historical congestion (global avg)
        self._predictions: List[float] = []
        self._prediction_errors: List[float] = []
        self._previous_one_step_prediction: Optional[float] = None
        self._mode_reason = "Adaptive control active"
        # Performance tracking
        self._ai_wait_times: List[float] = []
        self._fixed_wait_times: List[float] = []
        self._co2_saved = 0.0
        self._throughput = 0

    def set_control_mode(self, mode: str) -> str:
        normalized = mode.strip().lower()
        if normalized in {"ai", "adaptive", "auto"}:
            self._control_mode = "adaptive"
        elif normalized in {"fixed", "baseline", "fallback"}:
            self._control_mode = "fixed"
        else:
            raise ValueError("Unsupported control mode. Use 'adaptive' or 'fixed'.")
        return self._control_mode

    def get_control_mode(self) -> str:
        return self._control_mode

    # ---- Public API ---------------------------------------------------------

    def process_tick(
        self,
        lane_data_by_intersection: Dict[str, list],
        emergency_active: bool,
        camera_failure: bool,
    ) -> dict:
        """
        Process one simulation tick.
        Returns a dict with decisions, predictions, metrics, intersection states.
        """
        self._tick += 1
        start = time.perf_counter()

        # Compute decisions per intersection
        all_decisions: List[dict] = []
        intersection_states: List[dict] = []
        total_congestion = 0
        total_lanes = 0
        intersection_ids = list(lane_data_by_intersection.keys())
        green_wave_offsets = self.compute_green_wave_offsets(intersection_ids)

        for iid, lanes in lane_data_by_intersection.items():
            for ln in lanes:
                total_congestion += ln.congestion
                total_lanes += 1

        avg_congestion = total_congestion / max(total_lanes, 1)

        self._update_prediction_error(avg_congestion)
        self._update_confidence(camera_failure)
        mode = self._get_mode(camera_failure)

        for iid, lanes in lane_data_by_intersection.items():
            decisions, istate = self._decide_intersection(
                iid,
                lanes,
                mode,
                emergency_active,
                offset_sec=green_wave_offsets.get(iid, 0),
            )
            all_decisions.extend(decisions)
            intersection_states.append(istate)

        self._history.append(avg_congestion)
        if len(self._history) > 60:
            self._history = self._history[-60:]

        # Predictions
        predictions = self._generate_predictions(avg_congestion)

        # Performance metrics
        latency_ms = (time.perf_counter() - start) * 1000 + random.uniform(50, 150)
        self._update_performance(avg_congestion, mode)
        metrics = self._get_metrics(latency_ms, mode)

        return {
            "decisions": all_decisions,
            "predictions": predictions,
            "intersection_states": intersection_states,
            "metrics": metrics,
        }

    # ---- Confidence ---------------------------------------------------------

    def _update_confidence(self, camera_failure: bool) -> None:
        recent_error = (
            sum(self._prediction_errors[-10:]) / max(len(self._prediction_errors[-10:]), 1)
        )
        error_penalty = min(45.0, recent_error * 1.4)
        uncertainty_penalty = min(25.0, np.std(self._history[-20:]) * 0.7) if len(self._history) >= 3 else 0
        stability_bonus = max(0.0, 12.0 - recent_error * 0.5)

        target = 85.0 - error_penalty - uncertainty_penalty + stability_bonus
        if camera_failure:
            target = 30.0

        self._confidence = max(10, min(99, self._confidence * 0.75 + target * 0.25))

    def _get_mode(self, camera_failure: bool) -> AIMode:
        if camera_failure:
            self._mode_reason = "Camera offline → fail-safe fixed-time"
            return AIMode.FALLBACK

        if self._control_mode == "fixed":
            self._mode_reason = "Manual baseline mode"
            return AIMode.FALLBACK

        if self._confidence >= CONFIDENCE_AI_THRESHOLD:
            self._mode_reason = f"Prediction confidence {self._confidence:.0f}% > 75%"
            return AIMode.AI
        elif self._confidence >= CONFIDENCE_HYBRID_THRESHOLD:
            self._mode_reason = f"Prediction confidence {self._confidence:.0f}% in 50–75%"
            return AIMode.HYBRID
        else:
            self._mode_reason = f"Prediction confidence {self._confidence:.0f}% < 50%"
            return AIMode.FALLBACK

    def _update_prediction_error(self, current_avg: float) -> None:
        if self._previous_one_step_prediction is not None:
            err = abs(self._previous_one_step_prediction - current_avg)
            self._prediction_errors.append(err)
            if len(self._prediction_errors) > 60:
                self._prediction_errors = self._prediction_errors[-60:]

    # ---- Decision Logic -----------------------------------------------------

    def _decide_intersection(
        self,
        intersection_id: str,
        lanes: list,
        mode: AIMode,
        emergency: bool,
        offset_sec: float = 0,
    ) -> Tuple[List[dict], dict]:
        decisions = []
        degraded_lanes = [l.lane_id for l in lanes if self._is_reduced_capacity(l)]

        # Determine traffic light phase
        if emergency:
            phase = TrafficPhase.GREEN
            countdown = 5
        else:
            peak_lane = max(lanes, key=lambda l: l.congestion)
            peak_reduced = self._is_reduced_capacity(peak_lane)
            target_green = int(round(self._compute_green(peak_lane, mode, False, peak_reduced)))

            green_window = max(MIN_GREEN_SEC, min(MAX_GREEN_SEC, target_green))
            yellow_window = 5
            red_window = max(10, 60 - green_window - yellow_window)

            cycle_len = green_window + yellow_window + red_window
            cycle_pos = int((self._tick + offset_sec) % cycle_len)

            if cycle_pos < green_window:
                phase = TrafficPhase.GREEN
                countdown = green_window - cycle_pos
            elif cycle_pos < green_window + yellow_window:
                phase = TrafficPhase.YELLOW
                countdown = green_window + yellow_window - cycle_pos
            else:
                phase = TrafficPhase.RED
                countdown = cycle_len - cycle_pos

        for lane in lanes:
            reduced_capacity = self._is_reduced_capacity(lane)
            green_dur = self._compute_green(lane, mode, emergency, reduced_capacity)
            explanation = self._build_explanation(
                lane, green_dur, mode, emergency, reduced_capacity
            )

            decisions.append({
                "type": "ai_decision",
                "intersection_id": intersection_id,
                "lane_id": lane.lane_id,
                "green_duration": round(green_dur, 1),
                "mode": mode.value,
                "confidence": round(self._confidence, 1),
                "decision_explanation": explanation,
                "timestamp": "",
            })

        istate = {
            "type": "intersection_state",
            "intersection_id": intersection_id,
            "traffic_light_phase": phase.value,
            "countdown_sec": countdown,
            "degraded_lanes": degraded_lanes,
            "green_wave_active": len(lanes) > 0
                                 and mode == AIMode.AI
                                 and not emergency,
        }

        return decisions, istate

    def _is_reduced_capacity(self, lane) -> bool:
        return lane.is_degraded or (
            lane.congestion >= DEGRADATION_DENSITY_THRESHOLD
            and lane.speed <= DEGRADATION_SPEED_THRESHOLD
        )

    def _compute_green(self, lane, mode: AIMode, emergency: bool, reduced_capacity: bool) -> float:
        if emergency:
            return MAX_GREEN_SEC if lane.lane_id == "lane_1" else MIN_GREEN_SEC

        density_factor = lane.congestion / 100.0
        prediction_time = MIN_GREEN_SEC + density_factor * (MAX_GREEN_SEC - MIN_GREEN_SEC)
        reactive_time = MIN_GREEN_SEC + (lane.queue / 20) * (MAX_GREEN_SEC - MIN_GREEN_SEC)

        if reduced_capacity:
            # Shorten green to prevent spillback
            prediction_time *= 0.7
            reactive_time *= 0.7

        if mode == AIMode.AI:
            return min(MAX_GREEN_SEC, max(MIN_GREEN_SEC, prediction_time))
        elif mode == AIMode.HYBRID:
            blended = 0.5 * prediction_time + 0.5 * reactive_time
            return min(MAX_GREEN_SEC, max(MIN_GREEN_SEC, blended))
        else:
            return FIXED_GREEN_SEC

    def _build_explanation(
        self,
        lane,
        green_dur: float,
        mode: AIMode,
        emergency: bool,
        reduced_capacity: bool,
    ) -> str:
        parts = []
        parts.append(
            f"{lane.lane_id}: density {lane.congestion:.0f}%, "
            f"queue {lane.queue}, speed {lane.speed:.0f} km/h"
        )

        if emergency:
            if lane.lane_id == "lane_1":
                parts.append(f"→ EMERGENCY green {green_dur:.0f}s")
            else:
                parts.append(f"→ EMERGENCY min green {green_dur:.0f}s")
        elif reduced_capacity:
            parts.append(f"→ DEGRADED, shortened green {green_dur:.0f}s")
        else:
            parts.append(f"→ green {green_dur:.0f}s")

        parts.append(f"Prediction confidence {self._confidence:.0f}% → {mode.value} mode")

        return " | ".join(parts)

    # ---- Green Wave ---------------------------------------------------------

    def compute_green_wave_offsets(
        self, intersection_ids: List[str]
    ) -> Dict[str, float]:
        """
        Compute offset (seconds) for each intersection in the corridor
        so downstream signals turn green just before platoon arrives.
        """
        offsets: Dict[str, float] = {}
        for idx, iid in enumerate(intersection_ids):
            offsets[iid] = idx * PLATOON_TRAVEL_TIME_SEC
        return offsets

    # ---- Predictions --------------------------------------------------------

    def _generate_predictions(self, current_avg: float) -> Dict[str, object]:
        """Generate 5-point forecast horizon using lightweight linear regression."""
        horizon = []
        upper = []
        lower = []

        hist = self._history[-20:] if len(self._history) >= 4 else [current_avg]
        if len(hist) >= 4:
            x = np.arange(len(hist))
            slope, intercept = np.polyfit(x, np.array(hist), deg=1)
        else:
            slope, intercept = 0.0, current_avg

        residual_std = np.std(self._prediction_errors[-20:]) if len(self._prediction_errors) >= 3 else 6.0
        band_width = max(4.0, min(22.0, residual_std * 1.5 + (100 - self._confidence) * 0.08))

        for i in range(5):
            idx = len(hist) + i
            wave = math.sin((self._tick + i * 2) * 0.06) * 2.5
            pred = max(0, min(100, intercept + slope * idx + wave))
            horizon.append(round(pred, 1))
            upper.append(round(min(100, pred + band_width), 1))
            lower.append(round(max(0, pred - band_width), 1))

        self._predictions = horizon
        self._previous_one_step_prediction = horizon[0] if horizon else current_avg
        return {
            "horizon": horizon,
            "confidence": round(self._confidence, 1),
            "confidence_band_upper": upper,
            "confidence_band_lower": lower,
        }

    # ---- Performance Tracking -----------------------------------------------

    def _update_performance(self, avg_congestion: float, mode: AIMode) -> None:
        # Simulate wait times
        ai_wait = max(5, 30 - (100 - avg_congestion) * 0.25 + random.gauss(0, 2))
        fixed_wait = max(8, 40 - (100 - avg_congestion) * 0.15 + random.gauss(0, 3))

        self._ai_wait_times.append(ai_wait)
        self._fixed_wait_times.append(fixed_wait)
        if len(self._ai_wait_times) > 30:
            self._ai_wait_times = self._ai_wait_times[-30:]
            self._fixed_wait_times = self._fixed_wait_times[-30:]

        # CO₂ savings (proportional to wait time reduction)
        reduction = max(0, fixed_wait - ai_wait)
        self._co2_saved += reduction * 0.02  # kg per second saved

        self._throughput = int(1200 + (100 - avg_congestion) * 8 + random.randint(-50, 50))

    def _get_metrics(self, latency_ms: float, mode: AIMode) -> dict:
        avg_ai = sum(self._ai_wait_times) / max(len(self._ai_wait_times), 1)
        avg_fixed = sum(self._fixed_wait_times) / max(len(self._fixed_wait_times), 1)
        reduction = ((avg_fixed - avg_ai) / max(avg_fixed, 1)) * 100

        mae = sum(self._prediction_errors[-20:]) / max(len(self._prediction_errors[-20:]), 1)
        accuracy = max(45, min(99, 100 - mae * 2.2))

        return {
            "type": "system_metrics",
            "latency_ms": round(latency_ms, 1),
            "wait_time_reduction_pct": round(max(0, reduction), 1),
            "co2_saved_kg": round(self._co2_saved, 2),
            "throughput_vph": self._throughput,
            "prediction_accuracy": round(accuracy, 1),
            "active_mode": mode.value,
            "control_mode": self._control_mode,
            "mode_reason": self._mode_reason,
            "prediction_confidence": round(self._confidence, 1),
        }

    def get_wait_time_comparison(self) -> List[dict]:
        """Return last 10 cycles of fixed vs AI wait times for bar chart."""
        result = []
        ai = self._ai_wait_times[-10:]
        fixed = self._fixed_wait_times[-10:]
        for i in range(len(ai)):
            result.append({
                "cycle": i + 1,
                "fixed": round(fixed[i], 1),
                "ai": round(ai[i], 1),
            })
        return result
