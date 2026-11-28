# SINC CRM — Environment Inventory & Consolidation Audit

> **Security Note:** This inventory records file locations, variable names, scopes, and byte sizes only. **No secret values are included.**

---

## 1. Discovered Environment Files (Before Centralization)

### Inside Repository (`E:\SINC-CRM`)
| File | Git Tracked | Size | Variables Present | Issue / Finding |
|---|---|---:|---|---|
| `.env.example` | Yes | `506 B` | `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `DIRECT_URL`, `DEPLOYMENT_MODE`, `WORKER_POLL_MS` | Missing `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL`, and public/private section metadata |
| `apps/web/.env.local` | No (gitignored) | `372 B` | `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DEPLOYMENT_MODE` | Uses legacy `ANON_KEY` instead of `PUBLISHABLE_KEY`; duplicates external file; resides inside repo tree |
| `packages/database/.env` | No (gitignored) | `0 B` | *(empty)* | Missing `DATABASE_URL` and `DIRECT_URL`; causes `pnpm db:validate` and `pnpm typecheck` to fail when run directly |

### Outside Repository (`E:\SINC-CRM-ENV`)
| File | Size | Variables Present | Issue / Finding |
|---|---:|---|---|
| `E:\SINC-CRM-ENV\.env` | `919 B` | `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL`, `DATABASE_URL`, `DIRECT_URL`, `DEPLOYMENT_MODE`, `WORKER_POLL_MS` | Complete real runtime config; target canonical external file |
| `E:\SINC-CRM-ENV\.env.local` | `919 B` | Exact duplicate of `E:\SINC-CRM-ENV\.env` | Duplicate file created during earlier step; consolidate to single `E:\SINC-CRM-ENV\.env` after backup |
| `E:\SINC-CRM-ENV\packages-database.env` | `0 B` | *(empty)* | Empty backup copy from earlier step |

---

## 2. Every Code Location Reading `process.env` / `env()`

| File | Variable(s) Read | Context | Audit Finding |
|---|---|---|---|
| `apps/web/lib/supabase/client.ts` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Browser Client** | Throws ad-hoc string if missing; no startup Zod validation |
| `apps/web/lib/supabase/config.ts` | `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PUBLISHABLE_KEY` | Shared helper (currently called server-side only) | Mixes `NEXT_PUBLIC_*` and non-prefixed server keys without `"server-only"` / browser boundary guard |
| `apps/web/app/api/health/route.ts` | `DEPLOYMENT_MODE` | Server API Route | Unvalidated string equality check |
| `apps/web/app/api/workspaces/active/route.ts` | `NODE_ENV` | Server API Route | Cookie `secure` flag |
| `apps/web/app/api/auth/logout/route.ts` | `NODE_ENV` | Server API Route | Cookie `secure` flag |
| `apps/worker/src/index.ts` | `WORKER_POLL_MS` | Node Worker | Silently falls back to `5000` on invalid value; never validates `DATABASE_URL` at startup |
| `packages/database/prisma/schema.prisma` | `DATABASE_URL`, `DIRECT_URL` | Prisma CLI & `@prisma/client` | Fails with `P1012` when `packages/database/.env` is empty and external loader is absent |
| `apps/web/lib/api-routes.test.ts` | `NEXT_PUBLIC_SUPABASE_*` | Vitest test | Temporarily overrides test URL/key (`sb_publishable_test`), restores in `finally` |

---

## 3. Conflicts, Unused Variables & Remediation Plan

1. **Dual Key Naming (`ANON_KEY` vs `PUBLISHABLE_KEY`, `SERVICE_ROLE_KEY` vs `SECRET_KEY`):**
   - Preserve runtime compatibility for both legacy (`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) and current Supabase publishable/secret keys (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`).
   - Document canonical variable preference clearly in `.env.example` and `docs/architecture/environment-variables.md`.
2. **Unused Documented Variables (`NEXT_PUBLIC_APP_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL`):**
   - Currently documented/present in external `.env` for auth redirects/admin tooling/future JWT verification; `apps/web` runtime does not read `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or `DIRECT_URL`.
3. **Browser Exposure Guard:**
   - Ensure browser code **only** imports `apps/web/lib/env/public.ts` (which accesses ONLY `NEXT_PUBLIC_*` statically for Next.js inlining).
   - Server routes and `apps/worker` import strictly separated server env validators (`apps/web/lib/env/server.ts` / `apps/worker/src/config.ts`) that enforce `typeof window === "undefined"` and never leak into browser bundles.
4. **Centralized External Loader:**
   - Implement `scripts/with-external-env.mjs` so local scripts (`pnpm dev`, `pnpm build`, `pnpm db:*`, `pnpm typecheck`, `pnpm worker:*`) load required variables selectively from `E:\SINC-CRM-ENV\.env` (if present locally) while continuing to rely on native environment injection in CI and Vercel.
