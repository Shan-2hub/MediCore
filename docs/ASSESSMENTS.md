# Assessment traceability

| Assessment | Implementation evidence |
|---|---|
| 01 Role-based frontend | `apps/web/src/app/page.tsx`; Express RBAC |
| 02 Hospital APIs | `apps/api/src/server.js` REST routes |
| 03 Relational database | `apps/api/prisma/schema.prisma` |
| 04 Clinical security | JWT, role middleware, patient relationship guard, consent, audit |
| 05 Python processing | FastAPI typed input and validated operational report |
| 06 FastAPI analytics | `/reports/operations` |
| 07 Workflow engine | schedules, overlap check, cancellation, waitlist queue, encounter/order transitions |
| 08 Interoperability | FHIR resource proxy and notification queue |
| 09 Docker environment | `docker-compose.yml`, service Dockerfiles, health checks, volumes, private DB network |
| 10 Git change review | branch/PR/migration review policy below |
| 11 CI/CD | `.github/workflows/ci.yml` |
| 12 Privacy tests | `apps/api/test`, `services/analytics/tests`, `apps/web/e2e` |
| 13 API documentation | Express routes + `openapi.yaml` + Postman collection |
| 14 Secure deployment | `docs/DEPLOYMENT.md` |
| 15 Incident simulation | `docs/INCIDENTS.md` |

## Git review policy
- Protect `main`; work on `feature/aXX-short-name`.
- Require pull request, at least one reviewer, CI success, and no unresolved review threads.
- Access-control, consent, and clinical schema changes require explicit review.
- Every schema change must include a Prisma migration and rollback/restore notes.
