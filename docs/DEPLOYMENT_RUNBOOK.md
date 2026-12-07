# Assessment 14 — Secure deployment and recovery runbook

MediCore is an educational application using synthetic data. Do not deploy real patient information or treat this runbook as regulatory certification.

## Before deployment
- Use separate staging and production accounts, databases, Redis instances, and credentials.
- Store secrets in a managed secret store; never commit `.env` or print resolved Compose configuration.
- Rotate any credential that was pasted into a terminal transcript, chat, issue, or log.
- Generate independent high-entropy JWT access and refresh secrets. Use a unique database password.
- Terminate TLS at a managed ingress/reverse proxy; redirect HTTP to HTTPS and enable HSTS.
- Expose only the web/API ingress. Keep PostgreSQL, Redis, worker, and FHIR mock on private networks.
- Use least-privilege database and cloud identities. Restrict administrative access and enable MFA.
- Pin container images by digest for production and scan dependencies/images before release.
- Configure centralized redacted logs, uptime/readiness monitoring, alerting, and an incident contact.

## Release procedure
1. Confirm reviewed PR and successful required CI checks.
2. Take and verify a database backup.
3. Review Prisma migration SQL and compatibility with the running application.
4. Deploy to staging; run health checks and synthetic smoke tests.
5. Obtain deployment approval; deploy the immutable image to production.
6. Apply migrations using the release job, not an interactive developer shell.
7. Verify API readiness, web login, queue processing, analytics health and error rate.
8. Keep the previous image and recovery instructions available until the release is accepted.

## Local Compose health checks
- `docker compose ps`
- `docker compose logs --tail=100 api notification-worker postgres redis`
- `Invoke-RestMethod http://localhost:4001/api/v1/health`
- `Invoke-RestMethod http://localhost:8001/health`

## Backup
Create a custom-format PostgreSQL backup (PowerShell), or use the binary-safe helper script:
```powershell
docker compose exec -T postgres sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > .\medicore-backup.dump
Get-FileHash .\medicore-backup.dump -Algorithm SHA256
```
Protect the backup as sensitive data. Encrypt it before off-host storage and apply a retention policy approved by the deploying organization.

## Restore drill
Restore into an isolated recovery environment, never over the only copy of production. The helper requires explicit confirmation:
```powershell
docker compose exec -T postgres createdb -U medicore_app medicore_restore
Get-Content -AsByteStream .\medicore-backup.dump | docker compose exec -T postgres pg_restore -U medicore_app -d medicore_restore --clean --if-exists
```
Adjust database/user names to the recovery environment. Verify migration state, expected synthetic fixture counts, API health and critical read/write flows. Record backup timestamp, checksum, restore duration, operator and outcome. A backup is not proven until a restore succeeds.

## Rollback
If application smoke tests fail, route traffic back to the prior immutable image. If a migration is not backward-compatible, stop and follow the approved database recovery plan; do not blindly downgrade or delete data. Preserve logs and incident evidence.
