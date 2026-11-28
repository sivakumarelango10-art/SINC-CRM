# SINC CRM — Environment Variables Reference

SINC CRM enforces strict separation between browser-visible configuration (`NEXT_PUBLIC_*`) and server/database secrets, validated via Zod schemas in [packages/validation/src/env.ts](file:///E:/SINC-CRM/packages/validation/src/env.ts).

---

## 1. Storage & Loading Model

- **Local Development (`E:\SINC-CRM-ENV\.env`):** One real external `.env` file outside `E:\SINC-CRM` stores all active configuration for web, worker, and Prisma CLI.
- **Process Loader ([scripts/with-external-env.mjs](file:///E:/SINC-CRM/scripts/with-external-env.mjs)):** Root scripts inject **only allow-listed variables** per target (`web`, `database`, `worker`, `all`) from `E:\SINC-CRM-ENV\.env` (or `SINC_ENV_FILE`) into `process.env`. If the external file does not exist (such as in GitHub Actions or Vercel), the loader passes through seamlessly to platform-injected `process.env`.
- **Repository Contract ([.env.example](file:///E:/SINC-CRM/.env.example)):** Sanitized template tracked in Git; zero secrets.

---

## 2. Variable Contract Matrix

| Variable | Visibility | Required By | Validator | Notes |
|---|---|---|---|---|
| `NODE_ENV` | Server / Build | `apps/web`, `apps/worker` | `webServerEnvSchema`, `workerEnvSchema` | `development \| test \| production`; controls cookie `Secure` flag |
| `DEPLOYMENT_MODE` | Private (Server) | `apps/web` (`/api/health`) | `webServerEnvSchema` | `saas \| private` (default `saas`) |
| `NEXT_PUBLIC_APP_URL` | **Public (Browser)** | Future SSR links/metadata | `publicEnvSchema` (optional) | Base URL (`https://...` or `http://localhost:...`) |
| `NEXT_PUBLIC_SUPABASE_URL` | **Public (Browser)** | `apps/web` client & SSR | `publicEnvSchema`, `webServerEnvSchema` | Supabase project HTTPS URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Public (Browser)** | `apps/web` client & SSR | `publicEnvSchema`, `webServerEnvSchema` | Preferred Supabase public key (`sb_publishable_...`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Public (Browser)** | `apps/web` client & SSR | `publicEnvSchema`, `webServerEnvSchema` | Legacy JWT fallback if publishable key unset |
| `SUPABASE_URL` | Private (Server) | `apps/web` server fallback | `webServerEnvSchema` (optional) | Optional server override for Supabase URL |
| `SUPABASE_PUBLISHABLE_KEY` | Private (Server) | `apps/web` server fallback | `webServerEnvSchema` (optional) | Optional server override for public key |
| `SUPABASE_SECRET_KEY` | **Private (Restricted)** | Future admin jobs / scripts | `webServerEnvSchema` (optional) | Bypasses RLS; **NEVER prefix with `NEXT_PUBLIC_`** |
| `SUPABASE_SERVICE_ROLE_KEY` | **Private (Restricted)** | Legacy admin fallback | `webServerEnvSchema` (optional) | Legacy equivalent of `SUPABASE_SECRET_KEY` |
| `SUPABASE_JWKS_URL` | Private (Server) | Future token verification | `webServerEnvSchema` (optional) | Auth JWKS endpoint |
| `DATABASE_URL` | **Private (Server)** | `packages/database`, `apps/worker` | `databaseEnvSchema`, `workerEnvSchema` | Supabase Transaction Pooler (`:6543?pgbouncer=true`) |
| `DIRECT_URL` | **Private (Server)** | `packages/database` (Prisma CLI) | `databaseEnvSchema` | Supabase Session Pooler (`:5432`) on IPv4 hosts |
| `WORKER_POLL_MS` | Private (Worker) | `apps/worker` | `workerEnvSchema` | Integer `1000..3600000` (default `5000`) |

---

## 3. Security Boundaries

1. **Client Module (`apps/web/lib/env/public.ts`):** Only references static `process.env.NEXT_PUBLIC_*` properties; safe for Next.js client bundle compilation.
2. **Server Module (`apps/web/lib/env/server.ts`):** Throws immediately if `typeof window !== "undefined"`; never imported by `"use client"` components.
3. **Startup Validation:** [apps/web/instrumentation.ts](file:///E:/SINC-CRM/apps/web/instrumentation.ts) validates server env on Node runtime boot; [apps/worker/src/config.ts](file:///E:/SINC-CRM/apps/worker/src/config.ts) validates worker env before `PrismaClient` initialization.
