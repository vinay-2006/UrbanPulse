# UrbanPulse

AI-powered urban traffic optimization prototype with a real-time dashboard, adaptive signal logic, and optional computer vision + SUMO integration.

## What this project includes

- FastAPI backend for simulation, AI decisions, APIs, and WebSocket streaming
- Next.js frontend dashboard for live traffic state and control mode switching
- Synthetic traffic simulation out of the box (no SUMO required for default run)

## Tech stack

- Backend: Python, FastAPI, Uvicorn
- Frontend: Next.js, React, TypeScript
- Optional: YOLOv8 (`ultralytics`) and SUMO (`traci`)

## Run locally

### 1) Clone

```bash
git clone <your-repo-url>
cd UrbanPulse
```

### 2) Start everything (Windows quick start)

```powershell
powershell -ExecutionPolicy Bypass -File .\start_prototype.ps1
```

If dependencies are already installed:

```powershell
powershell -ExecutionPolicy Bypass -File .\start_prototype.ps1 -SkipInstall
```

### 3) Open the app

- Dashboard: http://localhost:3000
- Backend docs (Swagger): http://localhost:8000/docs

## Manual setup (cross-platform)

### Backend

```bash
cd backend
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

Optional extras:

```bash
cd backend
python -m pip install -r requirements-optional.txt
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Useful endpoints

- `GET /health`
- `GET /control-mode`
- `POST /control-mode` with `{ "mode": "adaptive" }` or `{ "mode": "fixed" }`
- `POST /vision/analyze`

## Notes for reviewers

- Default mode uses built-in synthetic simulation.
- SUMO mode is optional and can be enabled via environment variables:

```bash
set TRAFFIC_BACKEND=sumo
set SUMO_CFG_PATH=path\to\scenario.sumocfg
set SUMO_BINARY=sumo
```

- This repository intentionally excludes presentation docs and screenshot artifacts to keep code review focused.
