# MediCore assessment verification status

This tracker distinguishes implemented code from verified acceptance evidence. It is not a declaration that all 15 assessments are complete. The handbook requires each feature to work, have success/invalid/authorization/failure tests, and be demonstrable. Use synthetic data only.

| Assessment | Current evidence | Status / remaining verification |
|---|---|---|
| A01 Healthcare role-based frontend | Next.js authenticated workspace, role-aware navigation, patient and appointment screens; API authorization | Partial: not six distinct role-specific experiences; browser-level role-boundary tests are still needed |
| A02 Hospital backend APIs | Express routes for patients, providers, appointments, encounters, prescriptions, labs, billing, consent, audit and FHIR | Partial: routes exist; comprehensive Supertest success, invalid-input, authorization and failure-path coverage is still needed |
| A03 Clinical relational database | Prisma schema and initial PostgreSQL migration for users, patients, providers, appointments, encounters, diagnoses, orders, invoices, consents and audit logs | Core schema implemented; migration/constraint and transaction integration tests remain |
| A04 Clinical data security | JWT auth, refresh rotation, RBAC, relationship-based patient guard, consent and audit endpoints; directory responses minimize fields | Improved, but not complete: nurse/provider assignment model and database-backed IDOR tests are needed; audit coverage must be checked for every sensitive mutation |
| A05 Python clinical data processing | Pydantic-validated synthetic operational records in the analytics service | Partial: unit/reference metadata processing, malformed CSV/data pipeline, sample artifacts and benchmark evidence remain |
| A06 FastAPI clinical analytics | /reports/operations reports provider utilization, observed wait time, lab turnaround and synthetic population count; invalid wait/lab timing rejected | Partial: report tests exist; additional utilization, missing-data and performance benchmark evidence remains |
| A07 Appointment and care workflow engine | Provider schedules with IANA timezone checks, overlap prevention in serializable transaction, cancellation, waitlist queue and encounter/order lifecycle routes | Partial: booking now enforces provider schedule; concurrency integration tests, queue worker/recovery, full transition matrix and timezone edge cases remain |
| A08 FHIR and notifications | Consent-gated outbound FHIR Patient/Appointment/Encounter/Observation exchange; local synthetic FHIR receiver; isolated BullMQ notification worker in console sandbox; API integration tests | Implemented and locally verified for the defined sandbox scope: 13 API tests passed, mock healthy, worker processed a sandbox job. Not production FHIR or email/SMS delivery; inbound FHIR and external delivery remain out of scope |
| A09 Docker environment | Compose services, persistent Postgres/Redis volumes, private DB/Redis/worker/FHIR networks, non-root images, service health checks and restart policies | Verified locally on Dec 8: all seven services running, all six health-checked services healthy, worker running; 13 API and 4 analytics tests passed. Re-run `scripts/assessment-verify.ps1` after subsequent changes; production hardening remains |
| A10 Git and clinical change review | Git repository, migration history and documented PR/review policy | Partial: policy and setup steps are documented; branch protection and peer review must be configured/enforced in GitHub |
| A11 Healthcare CI/CD | GitHub Actions API, analytics and frontend jobs in `.github/workflows/ci.yml` | Workflow exists, but recent GitHub runs report `startup_failure` and returned no job records; no run was associated with latest known commit. Must obtain a successful Actions run. Static analysis, dependency scanning, image builds, staging deployment and approval-controlled release remain |
| A12 Privacy and workflow testing | API unit tests for password validation, patient-access policy and schedule rules; analytics tests for empty/invalid reports and observed wait values | Core API integration tests cover patient/doctor IDOR, appointment overlap, FHIR consent/revocation and notification authorization; analytics tests pass. Remaining role/browser tests and matrix evidence still needed |
| A13 Healthcare API documentation | openapi.yaml and Postman collection | Present but not yet contract-validated against every live route and error response |
| A14 Secure hospital deployment | Deployment and security runbooks | Backup/restore drill script and runbook added; not yet executed. No hosted HTTPS deployment, monitoring or retention evidence is claimed |
| A15 Healthcare incident simulation | Incident runbook/report documentation | Guarded incident simulation script added; scenarios remain unverified until executed and actual outcomes recorded |

## Recently added safeguards

- Patient record reads now require a role-specific relationship: patient ownership, assigned provider appointment/encounter, receptionist appointment, lab order, or invoice. ADMIN remains the explicit override.
- Patient directory responses return only ID, MRN, name and creation date; detailed record access is separately guarded.
- Appointment booking checks provider schedule day/time in the schedule's IANA timezone before checking overlap.
- Wait-time analytics no longer fabricates zero-minute waits; it averages supplied non-negative observations for checked-in/completed appointments and returns null when none are available.
- CI sets the analytics package path explicitly and includes an API JavaScript syntax check.
- Docker Compose defines readiness checks for API, web and analytics in addition to database, Redis and FHIR mock; `init: true` is enabled for application containers.
- Added `scripts/assessment-verify.ps1`, `scripts/backup-restore-drill.ps1` and `scripts/incident-simulation.ps1` for repeatable evidence collection; scripts do not self-certify assessments.

## Known boundaries

- This is an educational system, not a clinically validated or legally compliant hospital product.
- FHIR forwarding and notification queueing are not evidence of a production integration or successful message delivery.
- The queue currently needs a separately implemented/operated worker and recovery workflow.
- No production deployment, HTTPS domain, backup restore, penetration test, or regulatory approval is claimed.
- API and analytics unit tests do not replace database-backed integration, security, and browser end-to-end tests.