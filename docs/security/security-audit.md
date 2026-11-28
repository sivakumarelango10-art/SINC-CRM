# SINC CRM — Security Audit Report

> **Audit Date:** 2026-11-28 | **Branch:** `fix/sinc-crm-audit` | **Target:** Staging & Production Hardening

---

## 1. Verified Security Controls (PASS)

1. **Authentication & Session Handling:**
   - Every server page (`requireUser()`, `requireWorkspace()`) and protected API route calls `supabase.auth.getUser()` to verify JWT sessions against Supabase Auth.
   - `apps/web/proxy.ts` refreshes auth session cookies across app requests.
   - `/auth/callback` strictly enforces relative same-origin redirect targets (`resolveSafeRedirectUrl`) blocking external, `//`, `/\`, and `javascript:` redirects.
   - `POST /api/auth/logout` signs out and expires `sinc_org_id` with `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production.
2. **Tenant & Organization Isolation (Verified Live Locally on PostgreSQL 17.12):**
   - API routes derive `organizationId` solely from verified `organization_members` (`status = 'ACTIVE'`) via session + membership-checked `sinc_org_id` cookie (UUID-validated before querying).
   - Live local Supabase integration tests (`scripts/test-local-rls.mjs`, `7/7 PASS`) verified:
     - Cross-org `SELECT` (`0` rows), `INSERT`, `UPDATE`, and `DELETE` isolation across `Org A` and `Org B`.
     - All `8` roles (`owner`, `admin`, `manager`, `sales`, `marketing`, `support`, `finance`, `viewer`) including `0010` lead/deal update gating and `0013` `marketing` contact read parity.
     - Cross-tenant FK reference triggers and non-member assignment triggers (`23514`).
     - Migration `0013` `assert_activity_tenant_refs()` enforcing authenticated own `actor_id`, blocking actor spoofing/`NULL`/cross-org refs/`anon` JWT role (`42501`), and preserving trusted `service_role`.
     - Append-only `activities` RLS (`UPDATE` modifies `0` rows for authenticated users), client `audit_logs` write denial, anonymous table/RPC denial (`42501`), and `12/12` `SECURITY DEFINER` functions pinned to `search_path = pg_catalog, public, auth`.
   - Local Supabase advisors post-`0013`: `0` `auth_rls_initplan` warnings (down from `4`), `0` `multiple_permissive_policies` warnings (down from `8`), and `4` composite-leading FK `INFO` items (down from `25`).
3. **API Rate Limiting & Security Headers:**
   - [apps/web/lib/http/rate-limit.ts](file:///E:/SINC-CRM/apps/web/lib/http/rate-limit.ts) enforces sliding-window limits across all BFF API endpoints (`120/min` read, `60/min` CRM writes, `30/min` logout, `20/min` workspace switches), returning HTTP `429` with `Retry-After` and `X-RateLimit-*` headers. *(In-memory per-instance store; back with Redis/Upstash adapter before multi-instance horizontal scale.)*
   - [apps/web/next.config.ts](file:///E:/SINC-CRM/apps/web/next.config.ts) sets `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, Supabase `connect-src`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-DNS-Prefetch-Control: off`, `Permissions-Policy`, `poweredByHeader: false`, and production `Strict-Transport-Security`.
4. **Secret Hygiene, Env Separation & Dependencies:**
   - Git history and tracked files contain zero real secrets (`pnpm secret-scan`: `0` findings).
   - `apps/web/lib/env/public.ts` and `apps/web/lib/env/server.ts` enforce public/private boundaries with Zod (`zod` upgraded to `^4.6.6` resolving `GHSA-mrhx-c7xc-m3w5`).

---

## 2. Open Security Findings & Production Blockers

| Severity | Finding | Current Status | Required Action |
|---|---|---|---|
| **Critical / Blocker** | Pending migration `0013` not applied to hosted Supabase (`oubewpboiiyzmzekxosb`) | Verified locally; awaiting remote apply approval | Apply `supabase/migrations/0013_rls_alignment_activity_guard_and_indexes.sql` after snapshot backup & approval |
| **High / Blocker** | Hosted PostgreSQL SSL enforcement disabled (`database = false`) | Observed read-only; unchanged per safety rule | Follow dashboard steps below before production signups |
| **High** | `2 high` transitive advisories in Prisma CLI (`deepmerge-ts <8.0.0`, `effect <=3.22.0` via `@prisma/config@6.19.3`) | Assessed; CLI config package only | Plan breaking Prisma `7.x+` schema/driver-adapter migration in a dedicated upgrade PR rather than `--force` overrides |
| **Medium** | Per-instance rate limit store & nonce-free CSP (`'unsafe-inline'` styles/scripts) | Baseline protections active | Add distributed Redis/Upstash rate-limit store and strict nonce CSP if compliance requires |
| **Medium** | Hosted Supabase Network Restrictions (`0.0.0.0/0`), Custom SMTP & Redirect URLs | Unconfigured / Dashboard-gated | Follow manual steps below prior to opening public production traffic |
| **Medium** | Legacy in-repo `apps/web/.env.local` & empty `packages/database/.env` still on disk | Backed up externally in `E:\SINC-CRM-ENV\backups\` | Delete legacy in-repo env files once approved |

---

## 3. Hosted Supabase Manual Hardening Steps (`oubewpboiiyzmzekxosb`)

*(Do not automate against production without explicit release approval.)*
1. **Enable SSL Enforcement:**
   - Open Supabase Dashboard (`https://supabase.com/dashboard/project/oubewpboiiyzmzekxosb`) -> **Project Settings -> Database -> SSL Configuration**.
   - Enable **Enforce SSL on incoming connections** (and ensure `?sslmode=require` on non-localhost pooler URIs if required by external workers).
2. **Configure Network Restrictions:**
   - Open **Project Settings -> Database -> Network Restrictions**.
   - Keep **Transaction/Session Pooler** reachable for Vercel serverless egress (or allow-list Vercel static egress IPs / worker host CIDRs once dedicated egress IPs are provisioned), removing unrestricted `0.0.0.0/0` / `::/0` where static egress exists.
3. **Configure Auth URLs & Custom SMTP:**
   - Open **Authentication -> URL Configuration**: set **Site URL** to `https://<production-domain>` and **Additional Redirect URLs** to `https://<production-domain>/auth/callback` and Vercel preview wildcards (`https://*-sivakumarelango10-6288s-projects.vercel.app/auth/callback`).
   - Open **Project Settings -> Authentication -> SMTP Settings**: configure custom transactional SMTP before enabling public registration (`mailer_autoconfirm = false`).
