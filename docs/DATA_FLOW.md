# Main data flows

1. Registration: Browser → Express validation → bcrypt password hash → PostgreSQL user row → access JWT + opaque refresh token.
2. Clinical record: Auth middleware → role check → patient relationship/consent boundary → PostgreSQL transaction → audit record.
3. Appointment: Validate ISO timestamps/time zone → overlap check in serializable transaction → persist appointment → audit.
4. Lab workflow: Clinician places order → lab technician records result → order transitions to completed → audit.
5. Notifications: API validates recipient/message → BullMQ job with retry/backoff → sandbox worker/adapter. No live SMS/email provider is assumed.
6. Analytics: FastAPI validates synthetic operational dataset → aggregates utilization/wait/turnaround → returns report; no clinical diagnosis.
7. FHIR: Express checks resource type and configured endpoint → authenticated outbound request with timeout → response or safe error.
