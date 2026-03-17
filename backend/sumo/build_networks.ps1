param(
  [string]$SumoToolsPath = ""
)

if ($SumoToolsPath -and (Test-Path $SumoToolsPath)) {
  $env:PATH = "$SumoToolsPath;$env:PATH"
}

$scenarios = @(
  "single_intersection",
  "corridor_two_intersections"
)

foreach ($scenario in $scenarios) {
  Push-Location (Join-Path $PSScriptRoot $scenario)
  Write-Host "Building network for $scenario"
  netconvert --node-files nodes.nod.xml --edge-files edges.edg.xml --output-file network.net.xml
  if ($LASTEXITCODE -ne 0) {
    throw "netconvert failed for $scenario"
  }
  Pop-Location
}

Write-Host "SUMO network files generated successfully."
