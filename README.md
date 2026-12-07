# MediCore — Hospital, Appointment & Patient Care Management

Implementation scope follows the 15 mandatory assessments in the MediCore Project Assessment Handbook. Synthetic data only. This is an educational engineering project, not a clinically validated or compliant medical system.

## Stack
- Next.js App Router, TypeScript, Tailwind CSS
- Express REST API, Zod, Prisma ORM
- PostgreSQL system of record
- Redis + BullMQ for retry-safe background work, with an isolated notification worker
- Local synthetic FHIR R4 receiver (`fhir-mock`) for safe exchange testing
- FastAPI + Pydantic + pytest for operational analytics and clinical-data processing
- Vitest, Supertest, React Testing Library, Playwright
- Docker Compose, GitHub Actions

## Quick start
Prerequisites: Docker Desktop, Git, Node.js 20+, Python 3.11+.

1. Copy `.env.example` to `.env` and set strong local secrets.
2. Run `docker compose up --build`.
3. Run database migrations in the API container:
   `docker compose exec api npx prisma migrate deploy`
4. Open the UI at http://localhost:3000.
5. API health: http://localhost:4000/api/v1/health
6. FastAPI docs: http://localhost:8000/docs
7. Local FHIR sandbox is private to the Docker network at `http://fhir-mock:9000`; the API uses it by default when `FHIR_BASE_URL` is blank.
8. Notification jobs are consumed by the `notification-worker` service. In `NOTIFICATION_MODE=console`, jobs are marked sandbox-processed only; no email or SMS is sent. Inspect with `docker compose logs -f notification-worker`.

Create the first administrator using the documented bootstrap command:
`docker compose exec api npm run admin:create -- --email admin@example.test --name "Hospital Admin"`
The command prompts for a password; no default credentials are provided.

## Configuration
All secrets are environment variables. `.env.example` contains names and non-secret examples only. Never commit `.env`. Set `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `DATABASE_URL`, `REDIS_URL`, and `FHIR_BASE_URL` before deployment. Production requires HTTPS, private database networking, backups and monitoring.

## Tests
- API: `cd apps/api && npm test`
- UI: `cd apps/web && npm test`
- E2E: `cd apps/web && npx playwright test`
- Python: `cd services/analytics && pytest -q`

## Assessment map
A01 role-specific healthcare UI; A02 REST APIs; A03 relational schema and migrations; A04 RBAC, record-level authorization, consent and audit; A05 validated synthetic lab/appointment processing and reports; A06 FastAPI utilization/wait-time/lab-turnaround/population reports; A07 schedules, time zones, conflict prevention, waiting lists and care transitions; A08 FHIR exchange and notification sandbox; A09 Docker environment; A10 branch/review/migration workflow documentation; A11 CI/CD; A12 privacy/workflow tests; A13 OpenAPI and Postman collection; A14 secure deployment/backup/restore runbook; A15 incident simulation and incident report.

## Safety boundary
Use synthetic records only. Do not use real patient data. Analytics must not generate diagnoses or treatment recommendations. FHIR and email/SMS integrations must use test/sandbox endpoints. Local FHIR exchange defaults to the private synthetic `fhir-mock` service; configure an explicitly approved external sandbox URL only when needed. Console notification mode does not deliver email or SMS.
