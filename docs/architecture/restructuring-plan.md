# SINC CRM — Architecture Restructuring & Centralization Plan

> **Guiding Principle:** Preserve working Next.js 16 + Supabase SSR + pnpm monorepo behavior, avoid introducing unnecessary frameworks or breaking Vercel/CI without approval, and separate safe modular improvements from destructive folder moves/deletions.

---

## 1. Architectural Decision: Next.js Frontend + BFF Layer vs Separate Backend Server

### Decision: Retain `apps/web` as Unified Next.js Frontend + BFF API Layer + `apps/worker`
- **Why not split `app/api/**` into a standalone Express/Node server?**
  1. `apps/web/app/api/**` handles `13` route handlers that depend directly on Next.js App Router `cookies()` (`@supabase/ssr` session cookies, `sinc_org_id` HttpOnly workspace cookie), Supabase RLS via caller JWTs, and Vercel serverless deployment.
  2. Splitting out a separate backend server without introducing another HTTP framework would duplicate auth/session cookie logic, add cross-origin latency/CORS complexity, and break Vercel Root Directory = `apps/web` deployment.
  3. Phase 1 rules explicitly state: *"Do not introduce Express or another framework just to make the folder structure look clean"* and *"Preserve the current working architecture where necessary"*.

### Target Modular Structure (Non-Destructive Phase vs Approval-Gated Physical Rename)

#### Safe Immediate Target (Implemented Now on `fix/sinc-crm-audit`)
```text
E:\SINC-CRM-ENV\
└── .env                             # SINGLE external real env file (outside repo)

E:\SINC-CRM\
├── apps\
│   ├── web\                         # Next.js Frontend + BFF API Layer (Vercel root)
│   │   ├── app\                     # Pages, layouts, error boundaries & thin API route handlers
│   │   ├── components\              # Reusable UI modules (using centralized services, no raw fetch)
│   │   ├── lib\
│   │   │   ├── auth\                # Session & workspace guards (resolveWorkspaceState, require*)
│   │   │   ├── constants\           # Centralized API endpoint & error definitions
│   │   │   ├── env\                 # Strict public.ts (NEXT_PUBLIC_*) vs server.ts (server-only)
│   │   │   ├── http\                # Shared BFF helpers (errors, pagination, request/response guards)
│   │   │   ├── supabase\            # Browser & server Supabase SSR helpers backed by validated env
│   │   │   └── utils\               # Shared formatting helpers (currency/date)
│   │   └── services\                # Centralized frontend API client & typed domain service methods
│   └── worker\                      # Standalone backend async worker + validated worker env config
├── packages\
│   ├── database\                    # Prisma schema & client generation (@sinc/database)
│   ├── permissions\                 # 8-role RBAC permission matrix
│   ├── validation\                  # Shared Zod input & env contract schemas
│   └── types\                       # Shared TypeScript DTOs & API response types
├── supabase\                        # Canonical Supabase CLI root (config.toml + migrations 0001–0013)
├── scripts\                         # Secure external-env loader, validator, and secret-scan CLI tools
├── docs\                            # Architecture, security, API contracts, and deployment docs
├── .env.example                     # Sanitized contract documenting all variables
└── .gitignore                       # Ignores all real .env*, logs, .vercel, build outputs
```

#### High-Impact Physical Renames / Deletions (Gated on Explicit User Approval)
1. **Top-level folder rename (`apps/web` -> `frontend/`, `apps/worker` -> `backend/`):** Not executed automatically because it alters `pnpm-workspace.yaml`, Vercel Root Directory (`apps/web`), `.github/workflows/ci.yml`, `README.md`, and active workspace package references.
2. **Canonical `supabase/` migration directory:** Consolidated to root `supabase/migrations/` alongside `supabase/config.toml` after SHA-256 parity check across all `13` migrations (`0001–0013`); removed duplicate `packages/database/supabase/`.
3. **Removing legacy in-repo `.env` files (`apps/web/.env.local`, `packages/database/.env`) & redundant external `.env.local`:** Backed up outside repo first; physical deletion inside `E:\SINC-CRM` awaits explicit user confirmation per safety rules.

---

## 2. Incremental Migration Phases

| Phase | Scope | Execution Status |
|---|---|---|
| **Phase 0** | Baseline repo, Git history, `.env*`, route, and `process.env` audit + docs | **In Progress / Completing** |
| **Phase 1** | Document frontend/BFF/worker modularization & prepare `apps/web/services`, `lib/env`, `lib/constants`, `scripts/` | **Safe Refactoring Now** |
| **Phase 2** | Consolidate external `E:\SINC-CRM-ENV\.env`, update `.env.example`, implement Zod env schemas + `scripts/with-external-env.mjs` | **Safe Implementation Now** |
| **Phase 3** | Back up existing env files to `E:\SINC-CRM-ENV\backups\`, harden `.gitignore`, flag old in-repo `.env*` deletion for approval | **Backup + Approval Gate** |
| **Phase 4** | Centralize frontend API client (`services/api-client.ts`), remove duplicated `fetch`/currency formatting, add `error.tsx` boundaries | **Safe Refactoring Now** |
| **Phase 5** | Standardize backend BFF route wrappers (`lib/http/api-handler.ts`), `23505` conflict mapping, validated server env usage | **Safe Refactoring Now** |
| **Phase 6** | Verify Prisma schema & `0001–0013` parity; block remote mutations; document local Docker unavailability | **Read-Only Verified** |
| **Phase 7** | Generate API contracts, env reference, security audit, and Vercel deployment docs | **Safe Documentation Now** |
| **Phase 8–10** | Add env/boundary/isolation/conflict tests, run full lint/typecheck/test/build/secret-scan, produce final acceptance report | **Verification & Approval Gate** |
