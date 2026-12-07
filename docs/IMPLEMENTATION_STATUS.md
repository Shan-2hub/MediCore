# MediCore assessment verification status

This tracker distinguishes implemented code from verified acceptance evidence. It is not a declaration that all 15 assessments are complete. The handbook requires each feature to work, have success/invalid/authorization/failure tests, and be demonstrable. Use synthetic data only.

| Assessment | Current evidence | Status / remaining verification |
|---|---|---|
| A01 Healthcare role-based frontend | Next.js authenticated workspace, role-aware navigation, patient and appointment screens; API authorization | Partial: not six distinct role-specific experiences; browser-level role-boundary tests are still needed |
| A02 Hospital backend APIs | Express routes for patients, providers, appointments, encounters, prescriptions, labs, billing, consent, audit and FHIR | Partial: routes exist; comprehensive Supertest success, invalid-input, authorization and failure-path coverage is still needed |
| A03 Clinical relational database | Prisma schema and initial PostgreSQL migration for core clinical entities | Core schema implemented; migration/constraint and transaction integration tests remain |
| A04 Clinical data security | JWT auth, refresh rotation, RBAC, relationship-based patient guard, consent and audit endpoints | Improved, but not complete: nurse/provider assignment model and database-backed IDOR tests are needed; audit coverage must be checked for every sensitive mutation |
| A05 Python clinical data processing | Pydantic-validated synthetic operational records in analytics service | Partial: unit/reference metadata processing, malformed CSV/data pipeline, sample artifacts and benchmark evidence remain |
| A06 FastAPI clinical analytics | `/reports/operations` reports provider utilization, observed wait time, lab turnaround and synthetic population count | Partial: report tests exist; additional utilization, missing-data and performance benchmark evidence remains |
| A07 Appointment and care workflow engine | Provider schedules with IANA timezone checks, overlap prevention, cancellation, waitlist queue and encounter/order lifecycle routes | Partial: concurrency integration tests, queue worker/recovery, full transition matrix and timezone edge cases remain |
| A08 FHIR and notifications | Consent-gated outbound FHIR exchange; local synthetic FHIR receiver; BullMQ notification worker in console sandbox | Implemented and locally verified for defined sandbox scope. Not production FHIR or email/SMS delivery |
| A09 Docker environment | Compose services, persistent Postgres/Redis volumes, private networks, non-root images, health checks and restart policies | Verified locally Dec 8: all seven services running, six health-checked services healthy, worker running; 13 API and 4 analytics tests passed |
| A10 Git and clinical change review | Git repository, feature branch, PR #1 merged to main, documented review and branch protection policy | PR #1 merged and local main synchronized. Preserve actual independent reviewer evidence if required by evaluator |
| A11 Healthcare CI/CD | GitHub Actions API, analytics, frontend build and Playwright E2E; A11 hardening branch adds dependency review and Docker image builds for API/web/analytics | Core four-job workflow passed on PR #1. New dependency-review and container-build jobs are implemented on `feature/a11-ci-cd-hardening` but must pass in Actions. No hosted staging/production deployment, environment approval gate, image publication or executed rollback is claimed |
| A12 Privacy and workflow testing | API integration tests for patient/doctor IDOR, appointment overlap, FHIR consent/revocation and notification authorization; analytics tests | Partial: remaining role/browser tests and privacy matrix evidence still needed |
| A13 Healthcare API documentation | `openapi.yaml` and Postman collection | Present but not yet contract-validated against every live route and error response |
| A14 Secure hospital deployment | Deployment and security runbooks; backup/restore helper | Not executed. No hosted HTTPS deployment, successful restore, monitoring or retention evidence claimed |
| A15 Healthcare incident simulation | Incident runbook/report and guarded simulation script | Scenarios remain unverified until executed and actual outcomes recorded |

## Recently added safeguards

- Patient record reads require a role-specific relationship; ADMIN is the explicit override.
- Patient directory responses minimize returned fields; detailed record access is separately guarded.
- Appointment booking checks provider schedule day/time in the schedule's IANA timezone before checking overlap.
- Wait-time analytics uses supplied non-negative observations and returns null when none are available.
- CI includes API syntax checks, database-backed API tests, analytics tests, frontend unit/build tests, and Playwright E2E.
- A11 hardening branch adds GitHub dependency review for pull requests and builds all three Docker images without publishing them.
- Docker Compose defines readiness checks for API, web and analytics in addition to database, Redis and FHIR mock.
- Added repeatable scripts for environment verification, backup/restore drill and incident simulation; scripts do not self-certify assessments.

## Known boundaries

- This is an educational system, not a clinically validated or legally compliant hospital product.
- FHIR forwarding and notification queueing are not evidence of production integration or successful external message delivery.
- No production deployment, HTTPS domain, successful backup restore, penetration test, or regulatory approval is claimed.
- API and analytics tests do not replace complete role-based, security and browser end-to-end testing.
