# SINC CRM — Security Bug Hunt & Hardening Report

- **Date:** 2026-11-29
- **Repository:** `E:\SINC-CRM`
- **Branch:** `fix/sinc-crm-audit`
- **Baseline Commit:** `3c8720725eea59778767d09c1ab49acb3dd422df`
- **Skill Source Repository:** `https://github.com/elementalsouls/Claude-BugHunter`
- **Pinned Skill Commit:** `a72c7289a88cf8cb9d4e20c47c48da6a0098f8db`

---

## 1. Safe Security Skill Installation Summary

- Cloned `Claude-BugHunter` outside `E:\SINC-CRM` into the conversation scratch directory and checked out exact pinned commit `a72c7289a88cf8cb9d4e20c47c48da6a0098f8db`.
- Reviewed `LICENSE`, `SECURITY.md`, `INSTALL.md`, `scripts/install.ps1`, and scanned candidate skill directories before installation.
- Installed **only** the `SKILL.md` files of 29 vetted markdown skills into `$HOME\.gemini\config\skills\` (`C:\Users\sivak\.gemini\config\skills\`). Did **not** execute upstream installers, configure Claude Code slash commands, edit PowerShell profiles, or install external MCP servers.
- Preserved all 7 pre-existing `neon*` skills (`neon`, `neon-ai-gateway`, `neon-auth`, `neon-functions`, `neon-object-storage`, `neon-postgres`, `neon-realtime`), bringing total installed skill directories to 36.

### Exact Installed BugHunter Skills (29)
`bb-methodology`, `evidence-hygiene`, `hunt-api-misconfig`, `hunt-ato`, `hunt-auth-bypass`, `hunt-brute-force`, `hunt-business-logic`, `hunt-clickjacking`, `hunt-cors`, `hunt-csrf`, `hunt-file-upload`, `hunt-forgot-password`, `hunt-idor`, `hunt-jwt-crypto`, `hunt-nextjs`, `hunt-nodejs`, `hunt-nosqli`, `hunt-oauth`, `hunt-open-redirect`, `hunt-race-condition`, `hunt-session`, `hunt-spa-api`, `hunt-sqli`, `hunt-ssrf`, `hunt-xss`, `regression-hunting`, `report-writing`, `security-arsenal`, `triage-validation`.

*(Note: upstream directory names use `hunt-auth-bypass`, `hunt-jwt-crypto`, `hunt-file-upload`, and `hunt-api-misconfig` rather than `hunt-auth`, `hunt-jwt`, `hunt-upload`, or `hunt-mass-assignment`.)*

---

## 2. Confirmed Vulnerabilities Found & Remediated

### 1) DB-01 — Direct PostgREST Activity-to-Deal Linking & Existence Oracle (`support` Role)
- **Severity:** Medium (Cross-Role Authorization Bypass / Information Oracle)
- **Affected Files:**
  - `supabase/migrations/0013_rls_alignment_activity_guard_and_indexes.sql` (`assert_activity_tenant_refs()`)
  - `supabase/migrations/0009_system_activity_guard.sql` (`prevent_authenticated_system_activity()`)
  - `apps/web/app/api/activities/route.ts`
- **Root Cause:** Under `packages/permissions/src/index.ts`, the `support` role has `activities.create` (`contacts.view`, `tasks.*`, `activities.*`) and explicitly **lacks `deals.view`**. While `POST /api/activities` rejected `dealId` for `support` with `403`, `public.assert_activity_tenant_refs()` (`SECURITY DEFINER`) previously checked only whether `deal_id` belonged to `organization_id` without checking whether the authenticated caller held deal access (`owner`, `admin`, `manager`, `sales`, `finance`, `viewer`). A `support` user calling PostgREST directly could attach unauthorized `deal_id` references and probe whether arbitrary UUIDs corresponded to real `deals` in their organization (`201` vs `23514`). Additionally, `GET /api/activities` always included `deal:deals(title)` in its select clause even for roles without `deals.view`, and `prevent_authenticated_system_activity()` covered `BEFORE INSERT` only without explicit `REVOKE ALL` from `authenticated`/`anon`/`public`.
- **Remediation:**
  - Added `supabase/migrations/0014_harden_activity_deal_permission_and_trigger_privs.sql`:
    - Checks caller role permission (`has_org_role` for deals and contacts) **before** verifying referenced row existence so unauthorized roles fail uniformly with SQLSTATE `42501` (`Deal access is not permitted for this role`) with no UUID existence oracle.
    - Hardened `prevent_authenticated_system_activity()` with `BEFORE INSERT OR UPDATE OF type`, checked `auth.jwt() ->> 'role' = 'authenticated'`, and revoked execute privileges from `public, anon, authenticated`.
  - Updated `apps/web/app/api/activities/route.ts` so `deal:deals(title)` is selected only when `hasPermission(role, "deals.view")` is true.
- **Regression Coverage:**
  - `scripts/test-local-rls.mjs`: tests `support` direct PostgREST inserts with both real same-org `deal_id` and nonexistent UUID `deal_id`, asserting `42501` on both.
  - `apps/web/lib/activity-guard.test.ts`: verifies `0014` ordering invariant and `GET /api/activities` select projection for `support`.

### 2) API-01 — Rate-Limit Bypass via `X-Forwarded-For` Spoofing & Unbounded Store Growth
- **Severity:** Medium (Rate-Limit Evasion / Memory Exhaustion Risk)
- **Affected Files:**
  - `apps/web/lib/http/rate-limit.ts`
  - `apps/web/app/api/workspaces/route.ts`
  - `apps/web/app/api/workspaces/active/route.ts`
- **Root Cause:**
  1. `enforceRateLimit()` previously formed authenticated actor keys as `${clientIp}:${options.subject}` and `resolveClientIdentifier()` prioritized the leftmost entry in `x-forwarded-for`. An authenticated user rotating forged `X-Forwarded-For` headers reset their rate-limit bucket on every request.
  2. `pruneExpired()` only deleted expired buckets (`resetAt <= now`) when `store.size >= 500`, leaving active buckets unbounded under high-cardinality unauthenticated floods within a 60-second window.
  3. `/api/workspaces` and `/api/workspaces/active` lacked user-subject throttling once authenticated.
- **Remediation:**
  - Keyed authenticated rate limits strictly by `user:${options.subject}` without mixing spoofable IP headers.
  - Updated `extractIpFromHeaders()` to prioritize edge-set headers (`x-vercel-forwarded-for`, `cf-connecting-ip`, `x-real-ip`) before falling back to the **rightmost** hop of `x-forwarded-for`, capped at 128 characters.
  - Added bounded store eviction (`MAX_BUCKETS = 5000`) inside `pruneExpired()`.
  - Applied `subject: user.id` throttling after auth on `/api/workspaces` and `/api/workspaces/active`.
- **Regression Coverage:** `apps/web/lib/api-routes.test.ts` verifies authenticated `X-Forwarded-For` rotation still triggers `429` and edge `x-real-ip` takes precedence over spoofed leftmost `x-forwarded-for`.

### 3) API-02 — Missing Cross-Origin / Cross-Subdomain CSRF Verification on State-Changing API Routes
- **Severity:** Medium (Cross-Subdomain / Defense-in-Depth CSRF Gap)
- **Affected Files:**
  - `apps/web/lib/http/api-handler.ts`
  - `apps/web/app/api/workspaces/active/route.ts`
  - `apps/web/app/api/auth/logout/route.ts`
- **Root Cause:** Cookie attributes use `SameSite=Lax`, which mitigates third-party cross-site `POST` requests in modern browsers, but **same-site subdomains** (`*.example.com`) still transmit `SameSite=Lax` cookies on cross-origin `POST` requests. `parseJsonBody()` did not enforce `Origin` or `Sec-Fetch-Site` validation, and `/api/workspaces/active` and `/api/auth/logout` did not check request origin before mutating cookies or workspace selection.
- **Remediation:**
  - Added `verifySameOriginMutation(request)` in `apps/web/lib/http/api-handler.ts` rejecting `Sec-Fetch-Site: cross-site` and mismatched/malformed `Origin` headers (checked against `request.nextUrl.origin`, forwarded host/protocol headers, and `NEXT_PUBLIC_APP_URL`) with `403`.
  - Enforced `verifySameOriginMutation()` in `requireApiWorkspace()` whenever `mode === "write"`, as well as on `POST /api/workspaces/active` and `POST /api/auth/logout`.
- **Regression Coverage:** `apps/web/lib/api-routes.test.ts` verifies cross-origin subdomain `POST` on `/api/contacts`, `Sec-Fetch-Site: cross-site` on `/api/workspaces/active`, and cross-origin `POST` on `/api/auth/logout` all return `403`.

### 4) VAL-01 — Dangerous URI Schemes Accepted by `createCompanySchema.website`
- **Severity:** Low (Defense-in-Depth Input Validation)
- **Affected Files:** `packages/validation/src/index.ts`
- **Root Cause:** `createCompanySchema.website` used `z.string().trim().url()`, which accepts `javascript:` and `data:` URLs under Zod's WHATWG URL check. Currently `apps/web/components/companies/companies-client.tsx` does not render `website` inside `<a href>`, so there is no active DOM XSS execution path today, but storing unvalidated `javascript:` URIs creates a latent stored-XSS sink if rendered as links in future UI updates.
- **Remediation:** Restricted `createCompanySchema.website` via `httpUrlSchema` to allow only `http:` and `https:` protocols (or empty string / omitted).
- **Regression Coverage:** `apps/web/lib/security.test.ts` confirms `https://` and `http://` succeed while `javascript:` and `data:` URLs fail validation.

---

## 3. Operational Risks, Dependency Audit & Ruled-Out False Positives

### Non-Blocking Operational / Dependency Observations
- **Per-Instance Rate-Limit Store:** `apps/web/lib/http/rate-limit.ts` uses a process-local `Map` (`globalThis.__sincRateLimitStore`), which limits effectiveness across multiple serverless instances in horizontal production deployments until backed by shared Redis/Upstash state.
- **Next.js App Router CSP (`'unsafe-inline'`):** `apps/web/next.config.ts` permits `script-src 'self' 'unsafe-inline'` in production to support Next.js hydration scripts without per-request nonces.
- **Dependency Audit (`pnpm audit`):**
  - `pnpm audit --prod`: 2 high advisories (`deepmerge-ts <8.0.0`, `effect <=3.22.0`) inside `@prisma/config@6.19.3` (CLI/config loader only; zero production runtime advisories in `apps/web` or worker runtime queries).
  - Full workspace (`pnpm audit --audit-level=high`): additionally flags dev/test-only packages under `vitest@2.1.9` (`vitest`, `tinypool`, `vite`). Major version bumps were intentionally deferred per project stability constraints.

### False Positives Explicitly Ruled Out During Audit
- **Open Redirect in `/auth/callback`:** `resolveSafeRedirectUrl` (`apps/web/app/auth/callback/route.ts`) blocks protocol-relative `//`, `/\\`, and control-character bypasses (`/\t/evil.com`) because `candidate.origin === requestOrigin` rejects any cross-origin resolution.
- **Multi-Tenant IDOR Across CRM Entities:** Verified `contacts`, `companies`, `leads`, `deals`, `tasks`, `activities`, `pipelines`, `pipeline_stages`, and `organizations` isolate reads/writes by active `organization_id` membership plus PostgreSQL trigger guards (`0003`, `0004`, `0005`, `0013`).
- **Dashboard Metrics Information Disclosure:** `get_dashboard_metrics` (`0008`) runs as `SECURITY INVOKER`, so PostgreSQL RLS filters restricted module counts/sums to `0` for roles lacking module read permissions (`support`, `marketing`), and `GET /api/dashboard/summary` skips unauthorized module list queries.
- **Client/Server Secret Separation:** Verified via `apps/web/lib/env-and-client.test.ts` and `pnpm secret-scan` that client components never import `@/lib/env/server` or reference `SUPABASE_SECRET_KEY`, `DATABASE_URL`, or `DIRECT_URL`.

---

## 4. Phase 6 Verification Results (Post-Final-Edit, Local Only)

Local database migration applied first (local Docker Postgres only; hosted Supabase untouched):
- `supabase migration up --local` -> applied `0014_harden_activity_deal_permission_and_trigger_privs.sql` (exit `0`).

| Check | Scope / Details | Exit Code |
|---|---|---|
| `pnpm install --frozen-lockfile` | All 7 workspace projects, lockfile up to date | `0` |
| `pnpm env:validate` | `PASS [web-public]`, `[web-server]`, `[database]`, `[worker]` (`E:\SINC-CRM-ENV\.env`) | `0` |
| `pnpm secret-scan` | 132 tracked files checked, 0 secrets found | `0` |
| `pnpm db:generate` | Prisma Client `v6.19.3` generated | `0` |
| `pnpm db:validate` | `packages/database/prisma/schema.prisma` valid | `0` |
| `pnpm lint` | `eslint .` + workspace lint checks passed | `0` |
| `pnpm typecheck` | `tsc --noEmit` + `prisma validate` passed across workspace | `0` |
| `pnpm test` | 4 Vitest files, 71 tests passed in `apps/web` (other workspaces placeholder) | `0` |
| `pnpm test:rls:local` | 7/7 local Docker Supabase RLS & RBAC integration checks passed (`0` failures) | `0` |
| `pnpm build` | Next.js `16.4.6` (Turbopack) production build succeeded | `0` |

> **Deployment / Hosted Status:** Hosted Supabase project (`oubewpboiiyzmzekxosb`), Vercel, and `E:\SINC-CRM-ENV\.env` were **not** modified. Migration `0014` has been applied to the **local** Docker Supabase database only and must be reviewed and approved separately before pushing to remote.

---

## 5. Final Pre-Commit Independent Security Review

### 5.1 Issues Confirmed & Remediated During Review

1. **Rate-Limit Trust-Boundary & Bucket Eviction Bypass (`apps/web/lib/http/rate-limit.ts`):**
   - **Spoofable edge header trust:** `extractIpFromHeaders()` previously accepted `x-vercel-forwarded-for` and `cf-connecting-ip` unconditionally regardless of deployment environment. On nginx/generic reverse proxies or direct Node servers, a client could override `x-real-ip` by forging `X-Vercel-Forwarded-For` or `CF-Connecting-IP`.
   - **Shared FIFO eviction & cross-policy eviction bypass:** Authenticated `user:` and unauthenticated `ip:` buckets shared a single `Map`, and `pruneExpired()` evicted oldest keys once `store.size >= 5000`. Even when guarded by incoming `policy.limit`, a high-limit unauthenticated flood (`limit: 120` or `limit: 5`) could evict a bucket previously blocked under a stricter limit (`limit: 2`), resetting active `429` blocks.
   - **Fix applied:**
     - Isolated authenticated buckets (`getUserStore()`) from unauthenticated IP buckets (`getIpStore()`).
     - Gated `x-vercel-forwarded-for` trust on Vercel runtime (`VERCEL=1|true`), `cf-connecting-ip` trust on `TRUSTED_PROXY=cloudflare`, and otherwise read `x-real-ip` -> rightmost `x-forwarded-for` hop only.
     - Stored each bucket's own `limit` inside `RateBucket`, never evicting blocked buckets (`bucket.count > bucket.limit`), and returning `429` fail-closed when `ipStore` reaches `MAX_BUCKETS` (`5000`) active entries.

2. **Forwarded Host/Proto Spoofing & Incomplete CSRF Origin/Header Checks (`apps/web/lib/http/api-handler.ts`):**
   - **Forwarded host manipulation:** `verifySameOriginMutation()` previously prioritized client-sendable `x-forwarded-host` and `x-forwarded-proto` unconditionally when constructing `allowedOrigins`, allowing an attacker behind a non-stripping proxy to self-authorize an arbitrary `Origin` by pairing it with `X-Forwarded-Host`.
   - **Same-site / Referer / method coverage gaps:** `sec-fetch-site` only blocked `"cross-site"` (leaving `"same-site"` subdomain requests unblocked at that check), `Referer` was ignored when `Origin` was missing, and `requireApiWorkspace()` only invoked CSRF checks when `mode === "write"` rather than also checking non-safe HTTP methods.
   - **Fix applied:**
     - Restricted `x-forwarded-host` / `x-forwarded-proto` trust strictly to `VERCEL=1|true` or `TRUSTED_PROXY`, validated every allowed origin strictly via `new URL(...)` (`http:` / `https:` only), and added Vercel server deployment env vars (`VERCEL_URL`, `VERCEL_BRANCH_URL`, `VERCEL_PROJECT_PRODUCTION_URL`) plus `NEXT_PUBLIC_APP_URL` and `host`.
     - Rejected any present `sec-fetch-site` value other than `"same-origin"` (`403`).
     - Added fallback `Referer` origin validation when `Origin` is omitted.
     - Enforced `verifySameOriginMutation()` in `requireApiWorkspace()` on both `mode === "write"` and any non-`GET`/`HEAD`/`OPTIONS` method (`POST`, `PATCH`, `PUT`, `DELETE`).
   - **Coverage verification across routes:** Every mutating API route (`/api/contacts`, `/api/companies`, `/api/leads`, `/api/deals`, `/api/tasks`, `/api/activities`, `/api/workspaces/active`, `/api/auth/logout`) passes through `verifySameOriginMutation()`.

### 5.2 Migration `0014` Audit Result (No Vulnerability Found)
Reviewed [0014_harden_activity_deal_permission_and_trigger_privs.sql](file:///E:/SINC-CRM/supabase/migrations/0014_harden_activity_deal_permission_and_trigger_privs.sql) after `0001`–`0013`:
- `assert_activity_tenant_refs()` uses `SECURITY DEFINER`, `set search_path = pg_catalog, public, auth`, and revokes execute privileges from `public, anon, authenticated`.
- Authenticated callers are validated for active membership + actor identity, and `has_org_role` checks for `deal_id` (`deals.view` roles) and `contact_id` (`contacts.view` roles) execute **before** table existence lookups, closing the `support` UUID existence oracle (`42501`).
- `service_role` and direct `postgres` / `supabase_admin` / `cli_login_postgres` remain supported while rejecting non-member `actor_id` and cross-org references (`23514`).
- `prevent_authenticated_system_activity()` runs as `BEFORE INSERT OR UPDATE OF type`, checks both `current_user = 'authenticated'` and `auth.jwt() ->> 'role' = 'authenticated'`, and revokes execution from `public, anon, authenticated`.
- Uses `CREATE OR REPLACE FUNCTION`, `REVOKE ALL`, and `DROP TRIGGER IF EXISTS ... CREATE TRIGGER`, making it safe and idempotent after `0001`–`0013`.
- **Added local RLS assertions (`scripts/test-local-rls.mjs`):** Case 6 now verifies authenticated `UPDATE activities SET type = 'SYSTEM'` fails (`42501`), and Case 7 verifies `prevent_authenticated_system_activity()` has `anon` and `authenticated` execute privileges revoked (`13` hardened functions checked).

### 5.3 Dependency Advisories & Production Limitations (Preview Deployment Impact)
- **Prisma CLI Advisories (`pnpm audit --prod` -> 2 high):** `deepmerge-ts <8.0.0` (GHSA-ggr8-5vv4-36mx) and `effect <=3.22.0` (GHSA-7589-6fvf-x4pw) originate solely inside `@prisma/config@6.19.3` (Prisma CLI config parser). They are not imported by `@sinc/web` and are not executed by runtime `PrismaClient` queries in `apps/worker`. **Does not block a Preview deployment.**
- **In-Memory Rate-Limit Store:** `apps/web/lib/http/rate-limit.ts` stores per-instance buckets in process memory (`globalThis`). In multi-instance serverless production or Preview environments, burst limits apply per warm lambda instance rather than globally across concurrent instances; unauthenticated IP rate limiting assumes a trusted reverse proxy/CDN (Vercel sets `VERCEL=1` and overwrites `x-vercel-forwarded-for` / `x-real-ip`). **Does not block a Preview deployment**, though high-scale multi-instance production should move rate-limit counters to a shared store (e.g., Redis/Upstash).

### 5.4 Post-Review Verification Run (Exit Codes Observed)
| Command | Scope / Result | Exit Code |
|---|---|---|
| `pnpm lint` | `eslint .` + workspace lint passed | `0` |
| `pnpm typecheck` | `tsc --noEmit` + `prisma validate` passed | `0` |
| `pnpm test` | 4 Vitest files, 71 tests passed (`apps/web`) | `0` |
| `pnpm test:rls:local` | 7/7 local Docker Supabase RLS/RBAC cases passed (incl. `0014` UPDATE & privilege checks) | `0` |
| `pnpm build` | Next.js `16.4.6` Turbopack production build passed | `0` |
| `pnpm secret-scan` | 132 tracked files checked, 0 secrets found | `0` |
| `git diff --check` | Clean diff formatting (exit `0`) | `0` |
