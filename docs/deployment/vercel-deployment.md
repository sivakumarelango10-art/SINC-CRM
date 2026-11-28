# SINC CRM — Vercel Deployment Guide

## 1. Vercel Project Configuration

| Setting | Value | Notes |
|---|---|---|
| **Project Name** | `sinc-crm` | Currently **not yet created** under `sivakumarelango10-6288s-projects` |
| **Repository** | `sivakumarelango10-art/SINC-CRM` | Production branch: `main`; Preview branches: feature/audit branches |
| **Framework Preset** | `Next.js` | Next.js `16.4.6` |
| **Node.js Version** | `24.x` | Matches CI and local toolchain |
| **Package Manager** | `pnpm@9.15.4` | Pinned via root `packageManager` field and `pnpm-lock.yaml` |
| **Root Directory** | `apps/web` | — |
| **Include files outside the root directory** | **Enabled** | **Mandatory** because `@sinc/web` imports `@sinc/permissions`, `@sinc/types`, and `@sinc/validation` via `workspace:*` (`packages/*`) and root `pnpm-lock.yaml` |

---

## 2. Environment Variables on Vercel (Do NOT Upload Local File Blindly)

Vercel does **not** use `E:\SINC-CRM-ENV\.env`. Configure variables separately in **Preview (Staging)** and **Production** inside Vercel Project Settings -> Environment Variables:

### Required for `apps/web` Runtime & Build
| Variable | Scope | Environment |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public / Client + Server | Preview & Production (use separate Supabase projects/branches if staging) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public / Client + Server | Preview & Production |
| `NEXT_PUBLIC_APP_URL` | Public / Client + Server | Preview URL or Production custom domain |
| `DEPLOYMENT_MODE` | Server-only | `saas` (or `private`) |

### Optional / Worker & Migration Secrets (Do NOT Set `NEXT_PUBLIC_*`)
- `DATABASE_URL` and `DIRECT_URL` (Supabase IPv4 Pooler URLs) and `WORKER_POLL_MS` are used by `@sinc/database` migrations and standalone `@sinc/worker` deployments — **not** by `apps/web` runtime.
- Never place `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or `DIRECT_URL` in any `NEXT_PUBLIC_*` variable or client bundle.

---

## 3. Supabase Auth Redirects & Post-Deploy Smoke Checks

1. Configure Supabase Dashboard **Site URL** (`https://<production-domain>`) and **Additional Redirect URLs**:
   - `https://<production-domain>/auth/callback`
   - `https://*-sivakumarelango10-6288s-projects.vercel.app/auth/callback`
   - `http://localhost:3000/auth/callback` (Preview/Local testing only)
2. Verify after deploy:
   - `GET /api/health` returns `200` (`status: "ok"`, `deploymentMode`).
   - Sign in, verify `/app/onboarding` -> workspace switch -> Contacts/Companies/Leads/Deals/Tasks/Activities CRUD.
   - Verify unauthenticated requests to `/api/contacts` return `401`.
