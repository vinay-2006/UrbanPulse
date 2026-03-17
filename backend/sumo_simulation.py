"""
Optional SUMO-backed simulation adapter.

This adapter mirrors the CorridorSimulation API so the backend can switch between:
- synthetic simulation (default)
- SUMO/traci runtime (when configured)
"""

from __future__ import annotations

import importlib
import os
from typing import Dict, List, Optional

from models import LaneData


class SumoSimulationAdapter:
    def __init__(self) -> None:
        traci = self._get_traci_module()
        if traci is None:
            raise RuntimeError("SUMO backend requested but traci is not installed")

        sumo_binary = os.getenv("SUMO_BINARY", "sumo")
        sumo_cfg = os.getenv("SUMO_CFG_PATH")
        if not sumo_cfg:
            raise RuntimeError("SUMO_CFG_PATH is not set for SUMO backend")

        traci.start([sumo_binary, "-c", sumo_cfg])
        self._traci = traci

        self.tick_count = 0
        self.emergency_active = False
        self.emergency_countdown = 0
        self.surge_active = False
        self.blocked_lane: Optional[str] = None
        self.degraded_lane: Optional[str] = None
        self.camera_failure = False

    def handle_command(self, command: str, params: dict) -> None:
        if command == "trigger_emergency":
            self.emergency_active = True
            self.emergency_countdown = 15
        elif command == "clear_emergency":
            self.emergency_active = False
            self.emergency_countdown = 0
        elif command == "surge_traffic":
            self.surge_active = not self.surge_active
        elif command == "camera_failure":
            self.camera_failure = not self.camera_failure

    def tick(self) -> Dict[str, List[LaneData]]:
        self.tick_count += 1
        if self.emergency_active:
            self.emergency_countdown = max(0, self.emergency_countdown - 1)
            if self.emergency_countdown == 0:
                self.emergency_active = False

        self._traci.simulationStep()

        tls_ids = self._traci.trafficlight.getIDList()
        if not tls_ids:
            return {}

        result: Dict[str, List[LaneData]] = {}
        for tls_id in tls_ids[:3]:
            controlled_lanes = list(dict.fromkeys(self._traci.trafficlight.getControlledLanes(tls_id)))
            lane_data: List[LaneData] = []
            for idx, lane_id in enumerate(controlled_lanes[:4]):
                veh_count = int(self._traci.lane.getLastStepVehicleNumber(lane_id))
                mean_speed = float(self._traci.lane.getLastStepMeanSpeed(lane_id)) * 3.6
                occupancy = float(self._traci.lane.getLastStepOccupancy(lane_id))
                congestion = max(0.0, min(100.0, occupancy))
                queue = int(max(0, veh_count - max(mean_speed / 10.0, 1)))

                lane_data.append(
                    LaneData(
                        lane_id=f"lane_{idx + 1}",
                        congestion=round(congestion, 1),
                        queue=queue,
                        speed=round(max(0.0, mean_speed), 1),
                        vehicle_count=veh_count,
                        vehicles=[],
                        is_degraded=congestion >= 70 and mean_speed <= 15,
                    )
                )

            result[f"intersection_{tls_id}"] = lane_data

        return result

    def get_emergency_info(self) -> dict:
        return {
            "active": self.emergency_active,
            "estimated_clearance_sec": self.emergency_countdown,
            "cleared_path": [],
        }

    def apply_signal_plan(
        self,
        decisions: List[dict],
        control_mode: str,
        emergency_active: bool = False,
    ) -> None:
        """Apply per-intersection green durations into SUMO traffic lights."""
        tls_ids = self._traci.trafficlight.getIDList()
        if not tls_ids:
            return

        by_intersection: Dict[str, List[float]] = {}
        for decision in decisions:
            intersection_id = decision.get("intersection_id")
            green_duration = float(decision.get("green_duration", 30.0))
            by_intersection.setdefault(intersection_id, []).append(green_duration)

        for tls_id in tls_ids[:3]:
            intersection_key = f"intersection_{tls_id}"

            if emergency_active:
                target_duration = 55.0
            elif control_mode == "fixed":
                target_duration = 30.0
            else:
                durations = by_intersection.get(intersection_key, [])
                if durations:
                    target_duration = sum(durations) / len(durations)
                else:
                    target_duration = 30.0

            target_duration = max(10.0, min(60.0, target_duration))

            try:
                self._traci.trafficlight.setPhaseDuration(tls_id, target_duration)
            except Exception:
                continue

    def close(self) -> None:
        if getattr(self, "_traci", None) is not None:
            self._traci.close()

    def _get_traci_module(self):
        try:
            return importlib.import_module("traci")
        except Exception:
            return None
