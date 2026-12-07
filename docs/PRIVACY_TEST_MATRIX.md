# Assessment 12 — Privacy and workflow test matrix

Use synthetic fixtures only. Record test run, commit SHA, role, resource, expected result, actual result, and audit/request ID. Do not place patient details or tokens in screenshots/logs.

| Test | Actor | Action | Expected result | Evidence |
|---|---|---|---|---|
| Patient self access | PATIENT A | Read own patient record | 200; audit event | API test |
| Cross-patient denial | PATIENT A | Read Patient B | 403/404; no data returned | IDOR integration test |
| Unassigned clinician | DOCTOR A | Read unrelated patient | 403/404 | API integration test |
| Assigned clinician | DOCTOR A | Read assigned patient | 200 | API integration test |
| Reception relationship | RECEPTIONIST | Read patient with appointment | Allowed only within documented workflow | API integration test |
| Lab assignment | LAB_TECHNICIAN | Read unrelated lab order | Denied | API integration test |
| Billing relationship | BILLING_OFFICER | Read unrelated invoice | Denied | API integration test |
| Revoked consent | Authorized user | Export FHIR after revoke | Denied; no outbound request | FHIR mock test |
| Active consent | Authorized user | Export permitted FHIR resource | Accepted by local mock; audit event | FHIR integration test |
| Invalid input | Authenticated user | Submit malformed body | 400/422; no mutation | API test |
| Appointment collision | Patient A/B | Book overlapping provider slot | One accepted; conflicting request rejected | Integration test |
| Time-zone boundary | Patient | Book near local schedule boundary | Evaluated in provider IANA timezone | Unit/integration test |
| Audit integrity | Authorized user | Read/update sensitive record | Audit entry without credentials or unnecessary clinical payload | DB test |
| Session revocation | User | Use revoked refresh token | Rejected | Auth test |

## Acceptance notes
- Authorization must be checked on every server route; hiding a button is not access control.
- Denial responses must not reveal whether another patient's record exists.
- Audit logs should capture actor, action, resource identifier, timestamp, outcome and request ID, but not passwords, tokens, or full clinical payloads.
- A test marked “planned” or “not run” is not passing evidence. Link the actual CI run or local test output in the assessment submission.
