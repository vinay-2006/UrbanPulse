"""
Multi-intersection corridor traffic simulation.

Models 3 intersections (A, B, C) in a line, each with 4 lanes.
Generates realistic stochastic traffic with platoon propagation.
Supports What-If triggers: emergency, surge, lane block, degradation, camera failure.
"""

from __future__ import annotations

import math
import random
import time
from typing import Dict, List, Optional

from models import (
    LaneData,
    VehicleDetection,
    VehicleType,
)

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

INTERSECTION_IDS = ["intersection_A", "intersection_B", "intersection_C"]
LANE_IDS = ["lane_1", "lane_2", "lane_3", "lane_4"]

# Baseline traffic parameters
BASE_CONGESTION = 35.0   # avg congestion %
CONGESTION_STD = 12.0
BASE_QUEUE = 5
BASE_SPEED = 40.0        # km/h
PLATOON_TRAVEL_TICKS = 3 # ticks for a platoon to travel between intersections
TICKS_PER_SIM_HOUR = 60

VEHICLE_TYPES_WEIGHTS = [
    (VehicleType.CAR, 0.70),
    (VehicleType.TRUCK, 0.15),
    (VehicleType.BUS, 0.15),
]


# ---------------------------------------------------------------------------
# Simulation State
# ---------------------------------------------------------------------------

class IntersectionSim:
    """State for one intersection."""

    def __init__(self, intersection_id: str) -> None:
        self.intersection_id = intersection_id
        self.lanes: Dict[str, LaneState] = {
            lid: LaneState(lid) for lid in LANE_IDS
        }
        self.tick_count = 0

    def tick(
        self,
        surge: bool = False,
        blocked_lane: Optional[str] = None,
        degraded_lane: Optional[str] = None,
        incoming_platoon_size: int = 0,
        demand_factor: float = 1.0,
    ) -> List[LaneData]:
        self.tick_count += 1
        results: List[LaneData] = []

        for lid, ls in self.lanes.items():
            is_blocked = (lid == blocked_lane)
            is_degraded = (lid == degraded_lane)

            # extra vehicles from upstream intersection's platoon
            extra = incoming_platoon_size if lid == "lane_1" else 0

            ls.update(
                surge=surge,
                blocked=is_blocked,
                degraded=is_degraded,
                extra_vehicles=extra,
                tick=self.tick_count,
                demand_factor=demand_factor,
            )
            results.append(ls.to_lane_data())

        return results


class LaneState:
    """State for a single lane."""

    def __init__(self, lane_id: str) -> None:
        self.lane_id = lane_id
        self.congestion = BASE_CONGESTION
        self.queue = BASE_QUEUE
        self.speed = BASE_SPEED
        self.vehicle_count = 8
        self.is_degraded = False
        self._phase = random.uniform(0, 2 * math.pi)  # wave offset

    def update(
        self,
        surge: bool,
        blocked: bool,
        degraded: bool,
        extra_vehicles: int,
        tick: int,
        demand_factor: float,
    ) -> None:
        # Sinusoidal base pattern (simulates rush cycles)
        wave = math.sin(tick * 0.05 + self._phase) * 15

        # Base congestion
        target = BASE_CONGESTION * demand_factor + wave + random.gauss(0, CONGESTION_STD * 0.3)

        if surge:
            target += 30
        if blocked:
            target = min(target + 50, 100)
        if degraded:
            target = min(target + 20, 100)
        if extra_vehicles > 0:
            target = min(target + extra_vehicles * 2, 100)

        # Smooth transition
        self.congestion = max(0, min(100, self.congestion * 0.7 + target * 0.3))
        self.queue = max(0, int(self.congestion / 6) + random.randint(-1, 2))
        self.vehicle_count = max(1, int(self.congestion / 4) + extra_vehicles + random.randint(0, 3))

        if degraded:
            self.speed = max(5, BASE_SPEED * 0.4 + random.gauss(0, 3))
            self.is_degraded = True
        elif blocked:
            self.speed = 0
            self.is_degraded = False
        else:
            self.speed = max(5, BASE_SPEED - self.congestion * 0.35 + random.gauss(0, 3))
            self.is_degraded = False

    def to_lane_data(self) -> LaneData:
        vehicles = self._gen_vehicles()
        return LaneData(
            lane_id=self.lane_id,
            congestion=round(self.congestion, 1),
            queue=self.queue,
            speed=round(self.speed, 1),
            vehicle_count=self.vehicle_count,
            vehicles=vehicles,
            is_degraded=self.is_degraded,
        )

    def _gen_vehicles(self) -> List[VehicleDetection]:
        detections: List[VehicleDetection] = []
        for _ in range(min(self.vehicle_count, 8)):
            vtype = random.choices(
                [t for t, _ in VEHICLE_TYPES_WEIGHTS],
                [w for _, w in VEHICLE_TYPES_WEIGHTS],
            )[0]
            detections.append(
                VehicleDetection(
                    type=vtype,
                    bbox=[
                        round(random.uniform(0.05, 0.85), 2),
                        round(random.uniform(0.1, 0.8), 2),
                        round(random.uniform(0.05, 0.12), 2),
                        round(random.uniform(0.06, 0.14), 2),
                    ],
                )
            )
        return detections


# ---------------------------------------------------------------------------
# Corridor Simulation
# ---------------------------------------------------------------------------

class CorridorSimulation:
    """
    Manages the full corridor of 3 intersections.
    Handles platoon propagation A → B → C.
    """

    def __init__(self) -> None:
        self.intersections: Dict[str, IntersectionSim] = {
            iid: IntersectionSim(iid) for iid in INTERSECTION_IDS
        }
        self.tick_count = 0

        # What-If state
        self.emergency_active = False
        self.emergency_countdown = 0
        self.surge_active = False
        self.blocked_lane: Optional[str] = None
        self.degraded_lane: Optional[str] = None
        self.camera_failure = False
        self._hourly_profile = {
            h: (1.35 if h in {8, 9, 17, 18} else 1.0) for h in range(24)
        }
        self._hourly_observations: Dict[int, List[float]] = {h: [] for h in range(24)}

        # Platoon buffer: stores (arrival_tick, size) per intersection
        self._platoon_buffer: Dict[str, List[tuple]] = {
            iid: [] for iid in INTERSECTION_IDS
        }

    # ---- What-If Commands ---------------------------------------------------

    def handle_command(self, command: str, params: dict) -> None:
        if command == "trigger_emergency":
            self.emergency_active = True
            self.emergency_countdown = 15
        elif command == "clear_emergency":
            self.emergency_active = False
            self.emergency_countdown = 0
        elif command == "surge_traffic":
            self.surge_active = not self.surge_active
        elif command == "block_lane":
            lane = params.get("lane_id", "lane_2")
            self.blocked_lane = lane if self.blocked_lane is None else None
        elif command == "degrade_lane":
            lane = params.get("lane_id", "lane_1")
            self.degraded_lane = lane if self.degraded_lane is None else None
        elif command == "camera_failure":
            self.camera_failure = not self.camera_failure

    # ---- Tick ---------------------------------------------------------------

    def tick(self) -> Dict[str, List[LaneData]]:
        """
        Advance simulation by one tick.
        Returns dict of intersection_id → list of LaneData.
        """
        self.tick_count += 1
        sim_hour = (self.tick_count // TICKS_PER_SIM_HOUR) % 24
        demand_factor = self._hourly_profile.get(sim_hour, 1.0)

        # Emergency countdown
        if self.emergency_active:
            self.emergency_countdown = max(0, self.emergency_countdown - 1)
            if self.emergency_countdown == 0:
                self.emergency_active = False

        results: Dict[str, List[LaneData]] = {}

        for idx, iid in enumerate(INTERSECTION_IDS):
            # Calculate incoming platoon from upstream
            incoming = self._consume_platoons(iid)

            lane_data = self.intersections[iid].tick(
                surge=self.surge_active,
                blocked_lane=self.blocked_lane,
                degraded_lane=self.degraded_lane,
                incoming_platoon_size=incoming,
                demand_factor=demand_factor,
            )
            results[iid] = lane_data

            if lane_data:
                avg = sum(x.congestion for x in lane_data) / len(lane_data)
                self._hourly_observations[sim_hour].append(avg)

            # Propagate platoon to downstream intersection
            if idx < len(INTERSECTION_IDS) - 1:
                departing = sum(ld.vehicle_count for ld in lane_data) // 4
                if departing > 0:
                    next_iid = INTERSECTION_IDS[idx + 1]
                    arrival_tick = self.tick_count + PLATOON_TRAVEL_TICKS
                    self._platoon_buffer[next_iid].append((arrival_tick, departing))

        self._update_hourly_profile(sim_hour)

        return results

    def _update_hourly_profile(self, hour: int) -> None:
        samples = self._hourly_observations.get(hour, [])
        if len(samples) < 8:
            return

        observed = sum(samples[-20:]) / min(len(samples), 20)
        target_factor = max(0.8, min(1.45, observed / 35.0))
        old = self._hourly_profile.get(hour, 1.0)
        self._hourly_profile[hour] = old * 0.85 + target_factor * 0.15

    def _consume_platoons(self, iid: str) -> int:
        """Return total platoon vehicles that have arrived this tick."""
        arrived = 0
        remaining = []
        for arrival_tick, size in self._platoon_buffer[iid]:
            if self.tick_count >= arrival_tick:
                arrived += size
            else:
                remaining.append((arrival_tick, size))
        self._platoon_buffer[iid] = remaining
        return arrived

    def get_emergency_info(self) -> dict:
        return {
            "active": self.emergency_active,
            "estimated_clearance_sec": self.emergency_countdown,
            "cleared_path": INTERSECTION_IDS if self.emergency_active else [],
        }

    def get_degraded_lanes(self) -> List[str]:
        if self.degraded_lane:
            return [self.degraded_lane]
        return []

    def apply_signal_plan(
        self,
        decisions: List[dict],
        control_mode: str,
        emergency_active: bool = False,
    ) -> None:
        """No-op for synthetic simulation (AI timing already represented in decisions)."""
        return None
