"""
UrbanPulse FastAPI backend.

Serves:
 - WebSocket at /ws for real-time data + What-If commands
 - GET /health for status check
 - GET /logs for recent AI decision log
 - GET /wait-times for bar-chart data
"""

from __future__ import annotations

import asyncio
import json
import os
from datetime import datetime, timezone
from typing import List

from fastapi import FastAPI, File, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from ai_engine import AIEngine
from cv_module import VisionEngine
from simulation import CorridorSimulation
from sumo_simulation import SumoSimulationAdapter

# ---------------------------------------------------------------------------
# App setup
# ---------------------------------------------------------------------------

app = FastAPI(title="UrbanPulse Traffic Intelligence", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Global state
# ---------------------------------------------------------------------------


def _create_simulation_backend():
    backend = os.getenv("TRAFFIC_BACKEND", "synthetic").strip().lower()
    if backend == "sumo":
        try:
            return SumoSimulationAdapter()
        except Exception:
            return CorridorSimulation()
    return CorridorSimulation()


sim = _create_simulation_backend()
engine = AIEngine()
vision_engine = VisionEngine()
decision_log: List[dict] = []       # last 100 decisions
connected_clients: List[WebSocket] = []

TICK_INTERVAL = 1.0  # seconds


# ---------------------------------------------------------------------------
# REST endpoints
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return {
        "status": "online",
        "timestamp": _now(),
        "control_mode": engine.get_control_mode(),
        "backend": type(sim).__name__,
    }


@app.get("/control-mode")
async def get_control_mode():
    return {"control_mode": engine.get_control_mode()}


@app.post("/control-mode")
async def set_control_mode(payload: dict):
    mode = str(payload.get("mode", "adaptive"))
    try:
        active = engine.set_control_mode(mode)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"control_mode": active}


@app.get("/logs")
async def get_logs():
    return decision_log[-50:]


@app.get("/wait-times")
async def get_wait_times():
    return engine.get_wait_time_comparison()


@app.post("/vision/analyze")
async def analyze_vision_image(file: UploadFile = File(...)):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Please upload an image file")

    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    try:
        result = vision_engine.analyze_image_bytes(image_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Vision analysis failed: {exc}") from exc

    return {
        "timestamp": _now(),
        "filename": file.filename,
        **result,
    }


# ---------------------------------------------------------------------------
# WebSocket
# ---------------------------------------------------------------------------

@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    connected_clients.append(ws)
    try:
        while True:
            # Listen for incoming What-If commands
            try:
                raw = await asyncio.wait_for(ws.receive_text(), timeout=0.05)
                msg = json.loads(raw)
                if "command" in msg:
                    command = msg["command"]
                    params = msg.get("params", {})

                    if command == "set_control_mode":
                        mode = str(params.get("mode", "adaptive"))
                        engine.set_control_mode(mode)
                    else:
                        sim.handle_command(command, params)
            except asyncio.TimeoutError:
                pass
            except json.JSONDecodeError:
                pass

            await asyncio.sleep(0)  # yield control
    except WebSocketDisconnect:
        connected_clients.remove(ws)


# ---------------------------------------------------------------------------
# Simulation loop
# ---------------------------------------------------------------------------

async def simulation_loop():
    """Background task that ticks the simulation and broadcasts updates."""
    while True:
        # 1. Tick simulation
        lane_data = sim.tick()

        # 2. Run AI engine
        result = engine.process_tick(
            lane_data,
            emergency_active=sim.emergency_active,
            camera_failure=sim.camera_failure,
        )

        sim.apply_signal_plan(
            result["decisions"],
            control_mode=engine.get_control_mode(),
            emergency_active=sim.emergency_active,
        )

        ts = _now()

        # 3. Build broadcast payload
        payload = {
            "timestamp": ts,
            "lane_updates": [],
            "decisions": [],
            "predictions": {},
            "intersection_states": result["intersection_states"],
            "emergency": sim.get_emergency_info(),
            "metrics": result["metrics"],
            "wait_time_comparison": engine.get_wait_time_comparison(),
        }

        # Lane updates
        for iid, lanes in lane_data.items():
            payload["lane_updates"].append({
                "type": "lane_update",
                "intersection_id": iid,
                "lanes": [ln.model_dump() for ln in lanes],
            })

        # Decisions
        for d in result["decisions"]:
            d["timestamp"] = ts
            payload["decisions"].append(d)

        # Predictions (per intersection, reuse global for simplicity)
        for iid in lane_data.keys():
            pred = result["predictions"].copy()
            pred["intersection_id"] = iid
            pred["type"] = "prediction"
            pred["timestamp"] = ts
            payload["predictions"][iid] = pred

        # Update decision log
        for d in result["decisions"]:
            decision_log.append(d)
        while len(decision_log) > 200:
            decision_log.pop(0)

        # 4. Broadcast to all clients
        message = json.dumps(payload, default=str)
        disconnected = []
        for client in connected_clients:
            try:
                await client.send_text(message)
            except Exception:
                disconnected.append(client)
        for c in disconnected:
            connected_clients.remove(c)

        await asyncio.sleep(TICK_INTERVAL)


@app.on_event("startup")
async def start_sim():
    asyncio.create_task(simulation_loop())


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _now() -> str:
    return datetime.now(timezone.utc).strftime("%H:%M:%S")
