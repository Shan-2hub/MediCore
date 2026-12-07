# MediCore Architecture

```mermaid
flowchart LR
  U[Patient and Staff Browser] --> W[Next.js UI]
  W -->|HTTPS REST / JWT| A[Express API]
  A --> P[(PostgreSQL)]
  A --> R[(Redis)]
  R --> Q[BullMQ Notification Jobs]
  A --> F[FastAPI Analytics]
  A --> X[Test FHIR Endpoint]
```

## Ownership
- Express + PostgreSQL own users, patients, providers, appointments, encounters, diagnoses, prescriptions, lab orders/results, invoices, consents and audit events.
- FastAPI accepts validated operational datasets and returns aggregate operational reports; it does not own patient records.
- Redis/BullMQ owns transient queue state and retry metadata, not authoritative clinical data.
- Next.js is presentation only. Authorization and validation are enforced by Express.

## Key decisions
- PostgreSQL is the system of record.
- Passwords are bcrypt-hashed; access tokens are short-lived JWTs; refresh tokens are random opaque values stored as SHA-256 hashes and rotated on refresh.
- Appointment overlap is checked inside a serializable transaction. For higher concurrency deployments, add a PostgreSQL exclusion constraint on provider/time ranges.
- Clinical access is audited with request IDs. Patient-role access is restricted to the linked patient record.
- FHIR endpoints are configured explicitly and fail closed when no endpoint is configured.
