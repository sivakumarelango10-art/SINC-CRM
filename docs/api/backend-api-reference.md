# SINC CRM — Backend / BFF API Reference

All CRM backend API endpoints execute as Next.js App Router Route Handlers (`apps/web/app/api/**`) acting as the authenticated Backend-for-Frontend (BFF) layer over Supabase Auth and PostgreSQL Row-Level Security (RLS).

---

## 1. Ownership & Request Security Pipeline

Every CRM endpoint enforces the same layered security checks via [apps/web/lib/http/api-handler.ts](file:///E:/SINC-CRM/apps/web/lib/http/api-handler.ts) and [apps/web/lib/auth/get-workspace-context.ts](file:///E:/SINC-CRM/apps/web/lib/auth/get-workspace-context.ts):
1. **Session verification:** Calls `supabase.auth.getUser()` against Supabase Auth (never trusts unverified JWT cookies alone).
2. **Profile & Workspace resolution:** Resolves `public.users` via `auth_user_id = user.id`; validates `sinc_org_id` cookie with `uuidSchema`; verifies an `ACTIVE` row in `public.organization_members`.
3. **RBAC permission check:** Enforces `hasPermission(role, permission)` from [packages/permissions/src/index.ts](file:///E:/SINC-CRM/packages/permissions/src/index.ts).
4. **Input & query validation:** Validates JSON bodies with Zod schemas from [packages/validation/src/index.ts](file:///E:/SINC-CRM/packages/validation/src/index.ts) and pagination via `parsePaginationParams` / `sanitizeSearchTerm` (`page >= 1`, `limit <= 100`, search `<= 120` chars stripped of PostgREST wildcard/operator chars).
5. **Tenant isolation:** Scopes every Supabase query explicitly with `.eq("organization_id", organizationId)`, backed by Postgres RLS policies and same-tenant trigger guards.
6. **Sanitized error mapping:** Maps `23505` to `409`, `23514`/`23503` to `400`, and logs only `getSafeErrorMessage(error)` server-side on `500`.

---

## 2. Endpoint Specifications

| Endpoint | Methods | Auth Required | Permission Required | Validation Schema / Query Rules |
|---|---|---|---|---|
| `/api/health` | `GET` | No | None | None (`getDeploymentMode()`) |
| `/api/auth/logout` | `POST` | Optional | None | Signs out Supabase session (if configured) and expires `sinc_org_id` cookie |
| `/api/workspaces` | `GET` | Yes (`401`) | Active profile | Lists `ACTIVE` memberships ordered by `joined_at` |
| `/api/workspaces/active` | `POST` | Yes (`401`) | Active member (`403`) | `{ organizationId: uuid }` — verifies active membership, sets `HttpOnly; SameSite=Lax` cookie |
| `/api/dashboard/summary` | `GET` | Yes (`401`) | Workspace member | Calls `get_dashboard_metrics`; gates `deals`, `activities`, `leads` widgets by `.view` permissions |
| `/api/contacts` | `GET`, `POST` | Yes (`401`) | `contacts.view` / `contacts.create` | `paginationSchema`; `createContactSchema`; verifies optional `companyId` belongs to org |
| `/api/companies` | `GET`, `POST` | Yes (`401`) | `companies.view` / `companies.manage` | `paginationSchema`; `createCompanySchema` |
| `/api/leads` | `GET`, `POST` | Yes (`401`) | `leads.view` / `leads.create` | `paginationSchema` + `status` enum; `createLeadSchema` |
| `/api/deals` | `GET`, `POST` | Yes (`401`) | `deals.view` / `deals.create` | `paginationSchema` + `status` enum; `createDealSchema`; inherits `organizations.currency` |
| `/api/deals/options` | `GET` | Yes (`401`) | `deals.view` | Returns org `pipelines` + ordered `stages`; `companies` gated by `companies.view` |
| `/api/tasks` | `GET`, `POST`, `PATCH` | Yes (`401`) | `tasks.view` / `tasks.manage` | `paginationSchema` + `status`; `createTaskSchema`; `updateTaskStatusSchema` |
| `/api/activities` | `GET`, `POST` | Yes (`401`) | `activities.view` / `activities.create` | `paginationSchema` + `type`; `createActivitySchema` (disallows client `SYSTEM` creation); optional link permission checks (`contacts.view`, `deals.view`) |
| `/api/activities/options` | `GET` | Yes (`401`) | `activities.create` | Returns `contacts` (if `contacts.view`) and `deals` (if `deals.view`) |

---

## 3. Standalone Worker (`apps/worker`)

- Runtime entry: [apps/worker/src/index.ts](file:///E:/SINC-CRM/apps/worker/src/index.ts)
- Validated startup config: [apps/worker/src/config.ts](file:///E:/SINC-CRM/apps/worker/src/config.ts) (`DATABASE_URL`, `WORKER_POLL_MS >= 1000`)
- Behavior: Polls `prisma.workflowRun.count({ where: { status: "queued" } })`; execution adapters remain intentionally disabled until provider credentials and queue workers are implemented.
