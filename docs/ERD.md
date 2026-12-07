# MediCore relational model

```mermaid
erDiagram
  USER ||--o| PATIENT : links
  USER ||--o| PROVIDER : links
  DEPARTMENT ||--o{ PROVIDER : contains
  PROVIDER ||--o{ PROVIDER_SCHEDULE : has
  PATIENT ||--o{ APPOINTMENT : books
  PROVIDER ||--o{ APPOINTMENT : attends
  PATIENT ||--o{ ENCOUNTER : has
  ENCOUNTER ||--o{ DIAGNOSIS : records
  ENCOUNTER ||--o{ PRESCRIPTION : orders
  ENCOUNTER ||--o{ LAB_ORDER : orders
  LAB_ORDER ||--o| LAB_RESULT : yields
  PATIENT ||--o{ INVOICE : billed
  INVOICE ||--o{ INVOICE_ITEM : contains
  PATIENT ||--o{ CONSENT : grants
  USER ||--o{ REFRESH_TOKEN : owns
  USER ||--o{ AUDIT_LOG : acts
```
