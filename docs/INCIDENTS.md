# Assessment 15 — Incident simulation playbook

All scenarios use synthetic data. Record incident ID, start/end time, impact, detection, timeline, root cause, corrective action, regression test, evidence, and follow-up owner.

## Scenarios
1. Unauthorized record access: reproduce with a patient token requesting another patient's ID; expected 403; inspect request ID and audit record; add regression test.
2. Appointment conflict: submit overlapping appointments for the same provider; expected one accepted and conflicting request rejected; inspect transaction logs and database state.
3. Delayed notification: stop worker/Redis, enqueue sandbox notification, restore dependency, inspect retry/failure state and queue backlog.
4. Database outage: stop PostgreSQL, verify readiness failure and safe API errors; restore database and verify recovery.
5. Incorrect lab association: attempt to post a result to an unknown order or wrong order ID; expected 404/validation failure; verify no unrelated result was changed.

## Incident report template
- Incident ID:
- Scenario:
- Detection and impact:
- Reproduction steps:
- Evidence / request IDs:
- Root cause:
- Fix:
- Regression test:
- Recovery validation:
- Prevention:
