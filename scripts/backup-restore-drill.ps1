[CmdletBinding()]
param([ValidateSet("Backup","Restore")][string]$Mode="Backup",[string]$BackupPath=".artifactsmedicore-backup.dump",[string]$RestoreDatabase="medicore_restore")
$ErrorActionPreference="Stop"
if(-not (Test-Path ".docker-compose.yml")) { throw "Run from MediCore repository root." }
$BackupPath=[System.IO.Path]::GetFullPath($BackupPath)
if($Mode -eq "Backup") {
  New-Item -ItemType Directory -Force -Path (Split-Path $BackupPath) | Out-Null
  Write-Host "Creating PostgreSQL custom-format backup..."
  $stderrPath = "$BackupPath.stderr"
  $proc = Start-Process -FilePath "docker" -ArgumentList @("compose","exec","-T","postgres","sh","-c",'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"') -NoNewWindow -Wait -PassThru -RedirectStandardOutput $BackupPath -RedirectStandardError $stderrPath
  if($proc.ExitCode -ne 0) { if(Test-Path $stderrPath) { Get-Content $stderrPath | Write-Host }; throw "pg_dump failed." }
  if(Test-Path $stderrPath) { Remove-Item $stderrPath -Force }
  if((Get-Item $BackupPath).Length -lt 100) { throw "Backup file is unexpectedly small." }
  $hash=Get-FileHash $BackupPath -Algorithm SHA256
  Write-Host "Backup: $BackupPath"
  Write-Host "Bytes: $((Get-Item $BackupPath).Length)"
  Write-Host "SHA256: $($hash.Hash)"
  Write-Host "A backup is not verified until restored successfully."
  exit 0
}
if(-not (Test-Path $BackupPath)) { throw "Backup not found: $BackupPath" }
if($RestoreDatabase -notmatch '^[a-zA-Z_][a-zA-Z0-9_]{0,62}$') { throw "Invalid restore database name." }
$hash=Get-FileHash $BackupPath -Algorithm SHA256
Write-Host "Backup SHA256: $($hash.Hash)"
Write-Host "This creates/restores only the isolated database '$RestoreDatabase'."
if((Read-Host "Type RESTORE to continue") -ne "RESTORE") { throw "Restore cancelled." }
docker compose exec -T postgres sh -c 'createdb -U "$POSTGRES_USER" "$1" 2>/dev/null || true' sh $RestoreDatabase
if($LASTEXITCODE -ne 0) { throw "Could not create isolated restore database." }
$restoreCommand="docker compose exec -T postgres pg_restore --exit-on-error --no-owner -U medicore_app -d $RestoreDatabase"
$redirect='"' + $BackupPath + '"'
$command = $restoreCommand + " < " + $redirect
$proc = Start-Process -FilePath "cmd.exe" -ArgumentList @("/d","/c",$command) -NoNewWindow -Wait -PassThru
if($proc.ExitCode -ne 0) { throw "pg_restore failed." }
Write-Host "Restore command completed. Verify tables, synthetic fixture counts and application smoke tests before recording A14 as passed."
