# Security and privacy controls

- Patient data is synthetic only.
- Staff accounts are created by an administrator; public registration creates PATIENT role only.
- Passwords are hashed with bcrypt (12 rounds).
- Access JWT and refresh-token secrets are independent environment variables.
- Refresh tokens are stored hashed and rotated; logout revokes the current refresh token.
- RBAC is checked in API routes, not only in UI.
- Patient self-access is linked through Patient.userId. Doctors require a linked provider appointment; nurses require an encounter linked to their provider assignment; receptionists require an appointment relationship; lab technicians require a lab order; billing officers require an invoice. Unknown roles and missing relationships are denied.
- Patient directory responses expose only patient ID, MRN, name, and creation date; detailed record access is checked separately.
- Clinical record reads and important mutations write audit events.
- All request bodies are schema-validated.
- Helmet, CORS allowlist, request IDs, generic server errors and health checks are enabled.
- FHIR endpoint configuration is explicit; timeout is enforced; missing configuration fails closed.
- Production requirements: HTTPS, private database, least-privilege cloud IAM, secret manager, encrypted backups, restore test, log retention, monitoring, incident contacts, penetration test and legal/privacy review.
