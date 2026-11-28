# SINC CRM — Current Architecture & Baseline State

> **Audit Date:** 2026-11-28 | **Branch:** `fix/sinc-crm-audit` (`HEAD` `9200357`)
>
> **Repository:** `https://github.com/sivakumarelango10-art/SINC-CRM`
>
> **Local Path:** `E:\SINC-CRM` | **Package Manager:** `pnpm@9.15.4` | **Node.js:** `24.x`

---

## 1. Repository & Monorepo Topology

SINC CRM is currently organized as a `pnpm` workspace (`apps/*`, `packages/*`):

| Workspace / Directory | Role | Runtime / Stack | Status |
|---|---|---|---|
| `apps/web` (`@sinc/web`) | Combined Next.js App Router frontend **and** Backend-for-Frontend (BFF) JSON API (`/api/*`) | Next.js `16.4.6`, React `19.3.1`, `@supabase/ssr` `0.5.2`, `@supabase/supabase-js` `2.119.2`, Zod `^3.24.1` | Working; builds & passes 57 Vitest tests |
| `apps/worker` (`@sinc/worker`) | Standalone background polling service (`workflowRun` queue count stub) | Node + `tsx` + `@prisma/client` `^6.2.1` (`6.19.3` locked) | Polls DB; execution adapters pending |
| `packages/database` (`@sinc/database`) | Prisma schema (`23` models, `12` enums) | Prisma `^6.2.1` (`6.19.3` locked) | `prisma validate` passes via external env |
| `packages/permissions` (`@sinc/permissions`) | `8`-role (`owner`..`viewer`), `23`-permission RBAC matrix | Pure TypeScript (`src/index.ts`) | Used by `apps/web` pages, API routes & shell |
| `packages/validation` (`@sinc/validation`) | Shared Zod request & pagination schemas | Zod `^3.24.1` (`src/index.ts`) | Used by `apps/web` API routes & helpers |
| `packages/types` (`@sinc/types`) | Shared TypeScript types (`UUID`, `Paginated<T>`, `DeploymentMode`, API envelopes) | Pure TypeScript (`src/index.ts`) | Shared across apps |
| `supabase/` (canonical CLI directory) | Root Supabase CLI project (`config.toml`, `.gitignore`, canonical `migrations/0001–0013`) | Supabase CLI `2.120.0`, Postgres `17` | Tracked in Git (`supabase/.temp/` and `.branches/` gitignored) |
| `docs/` | Architecture, API, database, security, deployment, UI, and product specs | Markdown | Flat docs; target subfolders added incrementally |

---

## 2. Frontend & Backend Request Architecture

### Frontend (`apps/web/app/**` & `apps/web/components/**`)
- **Public & Auth routes:** `/` (workspace-gated dashboard), `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback`.
- **Protected CRM routes (`/app/*`):** `/app/dashboard`, `/app/contacts`, `/app/companies`, `/app/leads`, `/app/deals`, `/app/tasks`, `/app/activities`, `/app/onboarding`.
- **Server-to-Client boundary:** Server page components (`apps/web/app/app/*/page.tsx`) enforce `requireWorkspace()` and `hasPermission(role, ...)` before rendering interactive `"use client"` views (`15` `"use client"` files).
- **Current client-side weaknesses:**
  - Every module component duplicates raw `fetch("/api/...")`, `response.json()`, and error-parsing boilerplate.
  - API endpoint strings (`/api/contacts`, `/api/deals`, etc.) are hardcoded across `11` component files rather than centralized.
  - Currency formatting (`Intl.NumberFormat("en-IN", ...)`) is duplicated in `crm-overview.tsx`, `leads-client.tsx`, and `deals-client.tsx`.
  - No React route error boundaries (`app/error.tsx`, `app/app/error.tsx`) or shared route loading fallbacks (`app/app/loading.tsx`) exist.

### Backend / BFF (`apps/web/app/api/**` + `apps/web/proxy.ts`)
- **Routes implemented (`13` route files, `18` HTTP handlers):**
  - `GET /api/health`
  - `POST /api/auth/logout`
  - `GET /api/workspaces`, `POST /api/workspaces/active`
  - `GET/POST /api/contacts`
  - `GET/POST /api/companies`
  - `GET/POST /api/leads`
  - `GET/POST /api/deals`, `GET /api/deals/options`
  - `GET/POST/PATCH /api/tasks`
  - `GET/POST /api/activities`, `GET /api/activities/options`
  - `GET /api/dashboard/summary`
- **Session & Tenant Isolation:** `apps/web/proxy.ts` refreshes Supabase Auth cookies via `supabase.auth.getUser()`. Protected routes resolve `getWorkspaceContext()`, verify `sinc_org_id` UUID against active `organization_members` (`ACTIVE`), check RBAC with `hasPermission()`, filter every query by `organization_id`, and rely on Supabase PostgreSQL RLS (`23/23` tables) as the final enforcement boundary.
- **Database Access Split:**
  - `apps/web` uses **only** `@supabase/ssr` / `@supabase/supabase-js` over HTTPS (zero Prisma/direct SQL imports).
  - `packages/database` & `apps/worker` use Prisma (`DATABASE_URL` / `DIRECT_URL`).
- **Current backend weaknesses:**
  - Every API route repeats auth/workspace/permission/JSON-parse/Zod-validation/500-catch boilerplate.
  - Unique-constraint conflicts (`23505`) fall through to HTTP `500` instead of returning HTTP `409`.
  - No startup Zod validation guards missing/malformed environment variables; `proxy.ts` silently passes through if Supabase env vars are missing.
  - Rate limiting and CSP headers are not yet implemented.

---

## 3. Git History & Hygiene Verification

- **Branch:** `fix/sinc-crm-audit` (remote tracking `origin/fix/sinc-crm-audit`, commit `9200357`).
- **Git secret history scan:** Searched all commits (`git log --all`) for `.env*` files, `sb_secret_`, `sb_publishable_`, `SincCrm`, `eyJhbGci`, and `pooler.supabase.com`. Only `.env.example`, mocked test string `"sb_publishable_test"`, and deployment docs matched; **zero real secrets were ever committed**.
- **Untracked local artifacts not in Git:** `supabase/` (`config.toml`, `.gitignore`, `.temp/`, duplicate `migrations/`), `supabase-start-debug.log`, `apps/web/.env.local`, and `packages/database/.env`.

---

## 4. Database & Migrations Baseline (`oubewpboiiyzmzekxosb`)

- **Hosted Supabase Postgres:** `17.12.0.002` (`ap-south-1`, `ACTIVE_HEALTHY`).
- **Remote applied migrations:** `0001`–`0012` (`12` applied).
- **Pending local migration:** `0013_rls_alignment_activity_guard_and_indexes.sql` (verified locally via static tests; **not applied remotely** per restriction).
- **Local Docker Postgres:** Unavailable (`docker info` fails; Docker Desktop daemon not running).
