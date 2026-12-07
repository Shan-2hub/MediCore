[CmdletBinding()]
param([switch]$RunDisruptive)
$ErrorActionPreference="Stop"
Write-Host "MediCore A15 — synthetic-data incident simulation" -ForegroundColor Cyan
Write-Host "Safe checks run first. Database and worker interruptions require -RunDisruptive."
Write-Host "Scenario A/B/E: API integration tests for IDOR, appointment conflicts, FHIR consent/revocation and queue authorization."
docker compose exec -T api npm test
if($LASTEXITCODE -ne 0) { throw "API incident/security integration tests failed." }
Write-Host "Scenario D baseline: API readiness"
Invoke-RestMethod "http://localhost:4001/api/v1/health" | ConvertTo-Json -Depth 4
if(-not $RunDisruptive) {
  Write-Host "Scenarios C/D outage recovery require: .scriptsincident-simulation.ps1 -RunDisruptive"
  Write-Host "Do not mark A15 complete until actual outcomes are recorded in docs/INCIDENT_SIMULATION_A15.md."
  exit 0
}
if((Read-Host "This stops/restarts local worker and PostgreSQL. Type DISRUPT-LOCAL") -ne "DISRUPT-LOCAL") { throw "Disruptive scenarios cancelled." }
Write-Host "Scenario C: stop worker, enqueue through the API test suite, then restart and inspect redacted logs."
docker compose stop notification-worker
if($LASTEXITCODE -ne 0) { throw "Could not stop notification worker." }
try {
  docker compose exec -T api npm test
  if($LASTEXITCODE -ne 0) { throw "API tests failed while worker was stopped." }
} finally {
  docker compose start notification-worker
  if($LASTEXITCODE -ne 0) { throw "Could not restart notification worker." }
}
Start-Sleep -Seconds 8
docker compose logs --tail=60 notification-worker
Write-Host "Scenario D: PostgreSQL readiness failure and recovery."
docker compose stop postgres
if($LASTEXITCODE -ne 0) { throw "Could not stop PostgreSQL." }
try {
  Start-Sleep -Seconds 8
  try {
    Invoke-RestMethod "http://localhost:4001/api/v1/health" -TimeoutSec 5
    Write-Warning "API still reported healthy while PostgreSQL was stopped; investigate before passing scenario D."
  } catch { Write-Host "API readiness failed during DB outage as expected: $($_.Exception.GetType().Name)" }
} finally {
  docker compose start postgres
  if($LASTEXITCODE -ne 0) { throw "Could not restart PostgreSQL." }
}
Write-Host "Waiting for recovery..."
Start-Sleep -Seconds 20
docker compose up -d api web analytics notification-worker
docker compose ps
Invoke-RestMethod "http://localhost:4001/api/v1/health" | ConvertTo-Json -Depth 4
Invoke-RestMethod "http://localhost:8001/health" | ConvertTo-Json -Depth 4
Write-Host "Record timestamps, job IDs, health results and sanitized logs in docs/INCIDENT_SIMULATION_A15.md."
