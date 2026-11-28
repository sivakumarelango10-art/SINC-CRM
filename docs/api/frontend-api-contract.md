# SINC CRM — Frontend API Contract

All browser-side components inside `apps/web` communicate exclusively through [apps/web/services/api-client.ts](file:///E:/SINC-CRM/apps/web/services/api-client.ts) using centralized path constants from [apps/web/lib/constants/api-routes.ts](file:///E:/SINC-CRM/apps/web/lib/constants/api-routes.ts). Client components must **never** hardcode `/api/...` URLs directly or import private server env modules.

---

## 1. Client Transport Rules (`apiClient`)

- **Cache Policy:** `cache: "no-store"` on every request so workspace switches and role changes never read stale browser cache.
- **Request Headers:** `Content-Type: application/json` automatically attached when `body` is present.
- **Session & Tenant Context:** Sent automatically via same-origin Supabase Auth cookies and the `HttpOnly` `sinc_org_id` cookie (`SameSite=Lax`). Clients **never** transmit an `organizationId` parameter to CRM CRUD endpoints (only `/api/workspaces/active` accepts `organizationId` for verified switching).
- **Error Handling:** Non-2xx responses (including non-JSON upstream errors) throw `ApiClientError(message, status, details)`.

---

## 2. Endpoint Registry & Frontend Callers

| Constant Key (`API_ROUTES`) | Method & Path | Frontend Callers | Expected Response Shape |
|---|---|---|---|
| `API_ROUTES.health` | `GET /api/health` | Ops/Health probes | `{ status, service, deploymentMode, timestamp }` |
| `API_ROUTES.auth.logout` | `POST /api/auth/logout` | `CrmShell`, `ResetPasswordForm` | `{ ok: true }` |
| `API_ROUTES.workspaces.list` | `GET /api/workspaces` | `WorkspaceSwitcher` | `{ data: Workspace[], activeOrganizationId }` |
| `API_ROUTES.workspaces.active` | `POST /api/workspaces/active` | `WorkspaceSwitcher`, `WorkspaceForm` | `{ ok: true, organizationId }` (triggers full navigation to `/app/dashboard`) |
| `API_ROUTES.dashboard.summary` | `GET /api/dashboard/summary` | `CRMOverview` | `{ data: DashboardSummary }` |
| `API_ROUTES.contacts.list` / `.create` | `GET` / `POST /api/contacts` | `ContactsClient` | `Paginated<Contact>` / `{ data: Contact }` (`201`) |
| `API_ROUTES.companies.list` / `.create` | `GET` / `POST /api/companies` | `CompaniesClient`, `ContactsClient` | `Paginated<Company>` / `{ data: Company }` (`201`) |
| `API_ROUTES.leads.list` / `.create` | `GET` / `POST /api/leads` | `LeadsClient` | `Paginated<Lead>` / `{ data: Lead }` (`201`) |
| `API_ROUTES.deals.options` | `GET /api/deals/options` | `DealsClient` | `{ data: Pipeline[], companies: CompanyOption[] }` |
| `API_ROUTES.deals.list` / `.create` | `GET` / `POST /api/deals` | `DealsClient` | `Paginated<Deal>` / `{ data: Deal }` (`201`) |
| `API_ROUTES.tasks.list` / `.create` / `.update` | `GET` / `POST` / `PATCH /api/tasks` | `TasksClient` | `Paginated<Task>` / `{ data: Task }` (`201` / `200`) |
| `API_ROUTES.activities.options` | `GET /api/activities/options` | `ActivitiesClient` | `{ contacts: ContactOption[], deals: DealOption[] }` |
| `API_ROUTES.activities.list` / `.create` | `GET` / `POST /api/activities` | `ActivitiesClient` | `Paginated<ActivityRow>` / `{ data: ActivityRow }` (`201`) |

---

## 3. Standard Error Format

```json
{
  "error": "Human-readable safe error message",
  "issues": {
    "fieldErrors": { "fieldName": ["Validation failure detail"] }
  }
}
```
- `400`: Malformed JSON, Zod validation failure, invalid query filter, or cross-tenant FK rejection.
- `401`: Missing/expired Supabase session or no active organization membership.
- `403`: Missing RBAC permission or unauthorized workspace switch target.
- `404`: Target record does not exist in the active workspace (`PATCH /api/tasks`, missing workspace).
- `409`: PostgreSQL unique constraint conflict (`23505` duplicate record) or unavailable profile.
- `500`: Sanitized internal error (never exposes stack traces, SQL, or connection strings).
