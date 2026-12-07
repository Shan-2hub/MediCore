# Assessments 09–15 — execution and evidence checklist

This checklist is evidence-driven. A code change or written procedure is not a passed assessment until the corresponding local/CI action has been executed and its result recorded. Use synthetic data only.

## A09 — Docker healthcare environment

After pulling latest main, run:

```powershell
.\scripts\assessment-verify.ps1
```

Acceptance: Compose config exits successfully; Postgres, Redis and FHIR mock are healthy; API, web and analytics become healthy; worker remains running. Capture `docker compose ps` and health responses. Do not run `docker compose config` without `--quiet` in a shared transcript because it expands environment secrets.

## A10 — Git and change review

- Create a feature branch and open a pull request for assessed changes.
- Configure GitHub rules for `main`: pull request required, one approval, required CI checks, conversation resolution, no force pushes/deletions.
- Attach migration review and rollback notes for schema changes.
- Evidence: branch/ruleset screenshot, PR link, reviewer approval, green checks. A policy document alone does not enable branch protection.

## A11 — CI/CD

- Workflow: `.github/workflows/ci.yml`.
- CI jobs: API integration tests, analytics tests, frontend unit/build, Playwright E2E.
- Added hardening on branch `feature/a11-ci-cd-hardening`: GitHub dependency review for pull requests (fails on high severity dependency changes) and Docker builds for API, web and analytics images without publishing them.
- Verify the pull request Actions run completes successfully for all six jobs: `api`, `analytics`, `frontend`, `frontend-e2e`, `dependency-review`, and `container-build`.
- Existing `main` branch protection should continue requiring the four core CI checks; the two new checks are additional evidence until deliberately added to the protection rule.
- No hosted staging/production deployment, environment approval gate, image registry publication, or executed rollback is claimed. These require a selected hosting target, credentials, and deployment/recovery evidence.

## A12 — Privacy and workflow testing

```powershell
docker compose exec -T api npm test
docker compose exec -T analytics python -m pytest -q -p no:cacheprovider
```

Acceptance: tests pass and `PRIVACY_TEST_MATRIX.md` is updated with actual commit, command, result and evidence. Add browser E2E and remaining role-specific denial cases before claiming full coverage.

## A13 — API documentation

- Review `openapi.yaml` against actual Express routes and response schemas.
- Import `postman/MediCore.postman_collection.json` into Postman.
- Set base URL to `http://localhost:4001/api/v1`; authenticate and execute health, auth, patient and appointment requests using synthetic records.
- Record which endpoints were exercised. Current OpenAPI file is a starter contract, not proof every route/error response is documented.

## A14 — Secure deployment

Before external deployment:
- Rotate database password and both JWT secrets if exposed in terminal/chat output; update only local secret storage, not Git.
- Use managed secret storage, TLS ingress, MFA, least-privilege identities, private DB/Redis networking, image/dependency scanning, redacted logs, monitoring and alerting.
- Execute backup and isolated restore drill in `DEPLOYMENT_RUNBOOK.md`; retain checksum and restore evidence.
- No hosted HTTPS deployment or successful restore is claimed until performed.

## A15 — Incident simulation

Run `scripts/incident-simulation.ps1` for safe checks; use `-RunDisruptive` only on a disposable local stack. Review five synthetic scenarios in `INCIDENT_SIMULATION_A15.md`: cross-patient access, concurrent booking collision, worker interruption, database outage/recovery, and FHIR consent revocation. Fill every result field with actual command, timestamps, status, test output and sanitized log reference. A tabletop-only discussion is not a passed execution.

## Evidence log

| Assessment | Evidence to attach | Current disposition |
|---|---|---|
| A09 | Compose validation, service health, API/analytics health responses | Verified locally Dec 8; rerun after future changes |
| A10 | GitHub rules and PR evidence | PR #1 merged; retain genuine reviewer evidence if required by evaluator |
| A11 | Successful Actions run with all configured jobs | Core CI passed on PR #1; new dependency-review and container-build jobs pending execution on A11 branch; deployment gates not implemented |
| A12 | API + analytics tests and completed privacy matrix | Partial; expand missing role/browser cases |
| A13 | Postman run and OpenAPI contract review | Starter docs exist; contract verification pending |
| A14 | Secret rotation, TLS deployment, backup/restore record | Not executed |
| A15 | Completed incident simulation records | Not executed |

**Project boundary:** MediCore is an educational synthetic-data system. It is not clinically validated, production-ready, or certified for handling real patient information.
