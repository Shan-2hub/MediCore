[CmdletBinding()]
param([switch]$SkipBuild,[switch]$SkipTests)
$ErrorActionPreference = "Stop"
function Step([string]$Message) { Write-Host ""; Write-Host "=== $Message ===" -ForegroundColor Cyan }
Step "Validate Compose configuration"
docker compose config --quiet
if ($LASTEXITCODE -ne 0) { throw "docker compose config failed" }
if (-not $SkipBuild) { Step "Build and start complete stack"; docker compose up -d --build }
else { Step "Start stack without rebuilding"; docker compose up -d }
if ($LASTEXITCODE -ne 0) { throw "docker compose up failed" }
Step "Wait for service readiness"
# Compose emits one JSON object per line. Query the full project once per
# polling cycle and parse each record separately for compatibility across
# Docker Compose versions.
$deadline=(Get-Date).AddMinutes(3)
$required=@("postgres","redis","fhir-mock","api","web","analytics")
$allReady=$false
do {
  $rows=@()
  $rawRows=@(docker compose ps --format json)
  foreach($raw in $rawRows) {
    if([string]::IsNullOrWhiteSpace($raw)) { continue }
    try { $rows += ($raw | ConvertFrom-Json -ErrorAction Stop) } catch { }
  }
  $allReady=$true
  foreach($service in $required) {
    $match=@($rows | Where-Object { $_.Service -eq $service })
    if($match.Count -eq 0 -or $match[0].Health -ne "healthy") { $allReady=$false }
  }
  $worker=@($rows | Where-Object { $_.Service -eq "notification-worker" })
  if($worker.Count -eq 0 -or $worker[0].State -ne "running") { $allReady=$false }
  if(-not $allReady) { Start-Sleep -Seconds 5 }
} while(-not $allReady -and (Get-Date) -lt $deadline)
if(-not $allReady) { Start-Sleep -Seconds 5 }
} while(-not $allReady -and (Get-Date) -lt $deadline)
if(-not $allReady) { docker compose ps; docker compose logs --tail=100 api web analytics notification-worker postgres redis fhir-mock; throw "Timed out waiting for service readiness." }
Step "Service status"
docker compose ps
Step "API and analytics health"
$api=Invoke-RestMethod "http://localhost:4001/api/v1/health"
$analytics=Invoke-RestMethod "http://localhost:8001/health"
$api | ConvertTo-Json -Depth 5
$analytics | ConvertTo-Json -Depth 5
if($api.status -ne "ok" -or $api.database -ne "ready" -or $api.queue -ne "ready") { throw "API health failed" }
if($analytics.status -ne "ok") { throw "Analytics health failed" }
if(-not $SkipTests) {
  Step "API automated tests"
  docker compose exec -T api npm test
  if($LASTEXITCODE -ne 0) { throw "API tests failed" }
  Step "Analytics automated tests"
  docker compose exec -T analytics python -m pytest -q -p no:cacheprovider
  if($LASTEXITCODE -ne 0) { throw "Analytics tests failed" }
}
Write-Host "A09 readiness verified. Test results above support A12; this script does not mark A10/A11/A13/A14/A15 complete." -ForegroundColor Green
