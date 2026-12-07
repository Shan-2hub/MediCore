# Assessment 15 — Incident simulation evidence

This is an execution record. Use synthetic data only. Run safe checks with `scripts/incident-simulation.ps1`; use `-RunDisruptive` only against a disposable local Compose stack. Complete result fields only after observing actual behavior.

## Scenario A — Cross-patient access attempt
- Setup: create two synthetic patients and a PATIENT token for the first.
- Action: request the second patient's record.
- Expected: denied with no clinical data; audit/request correlation retained.
- Record: commit SHA, test command, actual status, request ID, audit verification, screenshot/log reference.
- Result: NOT RUN — fill after execution.

## Scenario B — Appointment collision
- Setup: one provider and two synthetic patients.
- Action: submit overlapping appointment requests concurrently.
- Expected: at most one booking is committed; conflict is returned for the other.
- Record: test command, resulting appointment count, response statuses.
- Result: NOT RUN — fill after execution.

## Scenario C — Notification worker interruption
- Setup: queue a sandbox notification.
- Action: stop worker, enqueue job, restart worker.
- Expected: job is processed according to configured retry policy; no email/SMS delivery is claimed in console mode.
- Record: job ID, attempts, worker logs with recipient/message redacted.
- Result: NOT RUN — fill after execution.

## Scenario D — Database outage and recovery
- Setup: use disposable local environment only.
- Action: stop PostgreSQL and check readiness; restart it.
- Expected: API readiness fails safely during outage and recovers when database is healthy.
- Record: health responses, recovery time, smoke test.
- Result: NOT RUN — fill after execution.

## Scenario E — FHIR consent revocation
- Setup: synthetic patient with active FHIR_EXPORT consent.
- Action: revoke consent and attempt export.
- Expected: export denied and mock receiver receives no resource.
- Record: API response, mock receiver count, audit event.
- Result: NOT RUN — fill after execution.

## Final incident report
- Incident/simulation ID:
- Date and environment:
- Participants:
- Timeline:
- Impact:
- Detection:
- Containment:
- Root cause:
- Recovery:
- Regression test:
- Preventive action and owner:
- Evidence links:

Do not mark a scenario passed until the expected behavior is observed and supporting evidence is retained.
