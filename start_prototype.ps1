param(
  [switch]$UseSumo,
  [string]$SumoConfig = "",
  [string]$PythonExe = "",
  [switch]$SkipInstall
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root "backend"
$frontend = Join-Path $root "frontend"

if (-not (Test-Path $backend) -or -not (Test-Path $frontend)) {
  throw "Expected backend/ and frontend/ folders next to this script."
}

if (-not $PythonExe) {
  $venvPython = Join-Path $root ".venv\Scripts\python.exe"
  if (Test-Path $venvPython) {
    $PythonExe = $venvPython
  } else {
    $PythonExe = "python"
  }
}

if (-not $SkipInstall) {
  Write-Host "Installing backend dependencies (base requirements)..."
  & $PythonExe -m pip install -r (Join-Path $backend "requirements.txt")

  if (-not (Test-Path (Join-Path $frontend "node_modules"))) {
    Write-Host "Installing frontend dependencies..."
    Push-Location $frontend
    npm install
    Pop-Location
  }
}

if ($UseSumo) {
  $env:TRAFFIC_BACKEND = "sumo"
  if ($SumoConfig) {
    $env:SUMO_CFG_PATH = $SumoConfig
  }
}

Write-Host "Starting UrbanPulse backend..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$backend'; $PythonExe -m uvicorn main:app --reload --port 8000"

Write-Host "Starting UrbanPulse frontend..."
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$frontend'; npm run dev"

Write-Host "UrbanPulse launched."
Write-Host "Dashboard: http://localhost:3000"
Write-Host "Backend docs: http://localhost:8000/docs"
