# Assessments 09–15 — execution and evidence checklist

This checklist is deliberately evidence-driven. A code change or a written procedure is not a passed assessment until the corresponding local/CI action has been executed and its result recorded. Use synthetic data only.

## A09 — Docker healthcare environment

After pulling the latest `main`, run the consolidated verification script from the repository root:

```powershell
.\\scripts\\assessment-verify.ps1
```

The script validates Compose, starts the stack, waits for health checks, and runs API and analytics tests.

```powershell
git switch main
git pull --ff-only origin main
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail=80 api web analytics notification-worker postgres redis fhir-mock
Invoke-RestMethod http://localhost:4001/api/v1/health
Invoke-RestMethod http://localhost:8001/health
```

Acceptance: Compose config exits successfully; Postgres, Redis and FHIR mock are healthy; API, web and analytics become healthy; worker remains running. Capture `docker compose ps` and health responses. Do not run `docker compose config` without `--quiet` in a shared transcript because it expands environment secrets.

## A10 — Git and change review

- Create a feature branch and open a pull request for assessed changes.
- Configure GitHub rules for `main`: pull request required, one approval, required CI checks, conversation resolution, no force pushes/deletions.
- Attach a migration review and rollback note for schema changes.
- Evidence: branch/ruleset screenshot, PR link, reviewer approval, green checks. A policy document alone does not enable branch protection.

## A11 — CI/CD

- Push a commit and open the repository Actions page.
- Require API tests, analytics tests and frontend build to complete successfully.
- Recent workflow executions returned `startup_failure` with no job records; treat that as a GitHub runner/workflow startup issue until a run actually starts and finishes. Do not mark A11 passed from a configured YAML file alone.
- Remaining production release gates (image scan, staging deploy, approval and rollback) are not implemented/verified by this local CI workflow.

## A12 — Privacy and workflow testing

```powershell
docker compose exec -T api npm test
docker compose exec -T analytics python -m pytest -q -p no:cacheprovider
```

Acceptance: tests pass and the privacy matrix in `PRIVACY_TEST_MATRIX.md` is updated with the actual commit, command, result and evidence. Add browser E2E and remaining role-specific denial cases before claiming full coverage.

## A13 — API documentation

- Review `openapi.yaml` against actual Express routes and response schemas.
- Import `postman/MediCore.postman_collection.json` into Postman.
- Set the base URL to `http://localhost:4001/api/v1`; authenticate and execute health, auth, patient and appointment requests using synthetic records.
- Record which endpoints were exercised. The current OpenAPI file is a starter contract, not proof that every route/error response is documented.

## A14 — Secure deployment

Before any external deployment:
- Rotate database password and both JWT secrets if they were exposed in terminal/chat output; update only local secret storage, not Git.
- Use managed secret storage, TLS ingress, MFA, least-privilege identities, private DB/Redis networking, image/dependency scanning, redacted logs, monitoring and alerting.
- Execute the backup and isolated restore drill in `DEPLOYMENT_RUNBOOK.md`; retain checksum and restore evidence.
- No hosted HTTPS deployment or successful restore is claimed until performed.

## A15 — Incident simulation

Run `scripts/incident-simulation.ps1` for safe checks; use `-RunDisruptive` only on a disposable local stack. Review the five synthetic scenarios in `INCIDENT_SIMULATION_A15.md`: cross-patient access, concurrent booking collision, worker interruption, database outage/recovery, and FHIR consent revocation. Fill every result field with actual command, timestamps, status, test output and sanitized log reference. A tabletop-only discussion is not a passed execution.

## Evidence log

| Assessment | Evidence to attach | Current disposition |
|---|---|---|
| A09 | Compose validation, service health, API/analytics health responses | Verified locally on Dec 8; rerun consolidated script after future changes |
| A10 | GitHub ruleset and reviewed PR | Manual GitHub configuration required |
| A11 | Successful Actions run with all jobs | Not verified; recent runs had startup failure |
| A12 | API + analytics tests and completed privacy matrix | Partial; expand missing role/browser cases |
| A13 | Postman run and OpenAPI contract review | Starter docs exist; contract verification pending |
| A14 | Secret rotation, TLS deployment, backup/restore record | Not executed |
| A15 | Completed incident simulation records | Not executed |

**Project boundary:** MediCore is an educational synthetic-data system. It is not clinically validated, production-ready, or certified for handling real patient information.
