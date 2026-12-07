# Deployment, backup and restore runbook

## Local / staging
Use Docker Compose. Never expose PostgreSQL or Redis publicly. Store secrets in the deployment platform secret manager. Set HTTPS at the ingress/reverse proxy. Use distinct secrets and databases per environment.

## Health and monitoring
- API readiness: `/api/v1/health` checks PostgreSQL and Redis.
- Analytics health: `/health`.
- Preserve request IDs in logs; alert on repeated 5xx, database unavailability, queue backlog and failed jobs.
- Do not log request bodies containing patient data or credentials.

## Backup and restore
Backup: `docker compose exec -T postgres pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" > medicore-backup.sql`
Restore into an isolated recovery database: `cat medicore-backup.sql | docker compose exec -T postgres psql -U "$POSTGRES_USER" "$POSTGRES_DB"`
Verify schema, row counts using synthetic fixtures, API health, and application read/write flows before declaring recovery. Record timestamp, operator, checksum, restore duration and outcome.

## Release
Run CI, review migrations, deploy staging, run smoke tests, obtain approval, deploy production, verify health, and retain rollback image and database backup. Incident contact must be configured by the deploying organization; no personal contact is hardcoded.
