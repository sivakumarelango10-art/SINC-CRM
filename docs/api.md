# SINC CRM — API implementation status

Base path: `/api`. The routes below are the routes currently present in the web application. This document deliberately separates implemented endpoints from the wider product roadmap; a route listed as planned is not available yet.

## Implemented endpoints

All CRM endpoints derive the active organization from the authenticated Supabase session and the membership-verified workspace cookie (`sinc_org_id`). Clients must not send an organization ID to select their tenant. Database RLS is the final tenant-isolation boundary.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Web service health |
| POST | `/api/auth/logout` | Sign out of Supabase session and clear active workspace cookie |
| GET | `/api/workspaces` | List active workspace memberships |
| POST | `/api/workspaces/active` | Select a workspace after membership verification |
| GET | `/api/contacts` | Paginated contacts with name/email search and linked company |
| POST | `/api/contacts` | Create a contact with optional same-tenant company link |
| GET | `/api/companies` | Paginated active companies and name search |
| POST | `/api/companies` | Create a company |
| GET | `/api/leads` | Paginated leads, name search, and status filter |
| POST | `/api/leads` | Create a lead |
| GET | `/api/deals` | Paginated deals, title search, and status filter |
| POST | `/api/deals` | Create a deal inheriting the workspace currency |
| GET | `/api/deals/options` | List permitted pipelines, stages, and companies |
| GET | `/api/tasks` | Paginated tasks, title search, and status filter |
| POST | `/api/tasks` | Create a task |
| PATCH | `/api/tasks` | Update a task status |
| GET | `/api/activities` | Paginated activity timeline, subject search, and type filter |
| POST | `/api/activities` | Log an interaction with optional contact/deal links |
| GET | `/api/activities/options` | List permitted contacts/deals for activity links |
| GET | `/api/dashboard/summary` | Role-scoped, workspace-scoped live dashboard summary |

Authentication routes are handled separately:
- `/auth/callback` exchanges Supabase Auth codes for a session and enforces same-origin relative redirect validation.
- `/reset-password` completes a verified password recovery flow and signs out.

## Request and response conventions

- JSON request bodies are validated with shared Zod schemas.
- Pagination uses `page` (default 1), `limit` (default 20, maximum 100), and `search` (maximum 120 characters) and returns `{ data, page, limit, total, totalPages }`.
- IDs are UUIDs; timestamps are ISO-8601 values.
- Organization IDs are not accepted as tenant selectors on CRM APIs.
- Expected errors use HTTP 400 for invalid input, 401 for missing authentication/workspace membership, 403 for denied permissions, and 404 for records not visible in the active workspace. Unexpected failures return a generic message; internal details are logged server-side.

## Not yet implemented

The following are product roadmap items, not currently callable API routes:
- Record detail/update/archive/delete APIs for contacts, companies, leads, and deals.
- Lead conversion and assignment endpoints.
- Team invitations, member/role management, and audit history APIs.
- Pipeline administration and stage transitions.
- Workflow authoring/execution and worker adapters.
- Reports/exports, campaigns, tickets, products, invoices, AI chat, and third-party integrations.

Before adding these routes, preserve the role matrix in `packages/permissions`, add matching RLS policies, enforce same-workspace foreign references, and add integration tests against a dedicated Supabase project.
