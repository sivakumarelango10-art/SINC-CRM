import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetWorkspaceContext = vi.fn();

vi.mock("@/lib/auth/get-workspace-context", () => ({
  getWorkspaceContext: mockGetWorkspaceContext,
}));

const migrationsDir = resolve(process.cwd(), "../../supabase/migrations");
const migration0013 = readFileSync(
  resolve(migrationsDir, "0013_rls_alignment_activity_guard_and_indexes.sql"),
  "utf8"
);
const migration0001 = readFileSync(resolve(migrationsDir, "0001_sinc_crm_core.sql"), "utf8");
const migration0004 = readFileSync(
  resolve(migrationsDir, "0004_rls_completion_and_assignment_guards.sql"),
  "utf8"
);
const migration0006 = readFileSync(
  resolve(migrationsDir, "0006_role_scoped_read_policies.sql"),
  "utf8"
);

type DbUser = { id: string; authUserId: string };
type Membership = { organizationId: string; userId: string; status: "ACTIVE" | "SUSPENDED" };
type ContactRow = { id: string; organizationId: string };
type DealRow = { id: string; organizationId: string };

type GuardContext = {
  jwtClaims: { role?: string; sub?: string } | null;
  authUid: string | null;
  sessionUser: string;
  users: DbUser[];
  memberships: Membership[];
  contacts: ContactRow[];
  deals: DealRow[];
};

type ActivityCandidate = {
  organizationId: string;
  actorId: string | null;
  contactId?: string | null;
  dealId?: string | null;
};

/**
 * Mirrors the exact decision tree of public.assert_activity_tenant_refs() in migration 0013
 * so all caller, membership, and cross-tenant reference invariants can be verified deterministically.
 */
function evaluateAssertActivityTenantRefs(ctx: GuardContext, row: ActivityCandidate) {
  const jwtRole = ctx.jwtClaims?.role ?? "";

  if (jwtRole === "authenticated") {
    const callerAuthId = ctx.authUid;
    const isAuthenticatedActiveMember =
      row.actorId !== null &&
      callerAuthId !== null &&
      ctx.users.some(
        (u) =>
          u.id === row.actorId &&
          u.authUserId === callerAuthId &&
          ctx.memberships.some(
            (m) =>
              m.userId === u.id &&
              m.organizationId === row.organizationId &&
              m.status === "ACTIVE"
          )
      );

    if (!isAuthenticatedActiveMember) {
      throw new Error("23514: Activity actor must be the authenticated active workspace member");
    }
  } else if (
    jwtRole === "service_role" ||
    (ctx.jwtClaims === null &&
      ["postgres", "supabase_admin", "cli_login_postgres"].includes(ctx.sessionUser))
  ) {
    if (
      row.actorId !== null &&
      !ctx.memberships.some(
        (m) =>
          m.userId === row.actorId &&
          m.organizationId === row.organizationId &&
          m.status === "ACTIVE"
      )
    ) {
      throw new Error("23514: Activity actor must be a member of this workspace");
    }
  } else {
    throw new Error("42501: Authenticated or trusted service-role context required");
  }

  if (
    row.contactId != null &&
    !ctx.contacts.some((c) => c.id === row.contactId && c.organizationId === row.organizationId)
  ) {
    throw new Error("23514: Activity contact must belong to this workspace");
  }

  if (
    row.dealId != null &&
    !ctx.deals.some((d) => d.id === row.dealId && d.organizationId === row.organizationId)
  ) {
    throw new Error("23514: Activity deal must belong to this workspace");
  }

  return true;
}

const ORG_A = "11111111-1111-4111-8111-111111111111";
const ORG_B = "22222222-2222-4222-8222-222222222222";
const USER_A = "33333333-3333-4333-8333-333333333333";
const USER_B = "44444444-4444-4444-8444-444444444444";
const AUTH_A = "55555555-5555-4555-8555-555555555555";
const AUTH_B = "66666666-6666-4666-8666-666666666666";
const CONTACT_ORG_A = "77777777-7777-4777-8777-777777777777";
const CONTACT_ORG_B = "88888888-8888-4888-8888-888888888888";
const DEAL_ORG_A = "99999999-9999-4999-8999-999999999999";
const DEAL_ORG_B = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const baseState: Omit<GuardContext, "jwtClaims" | "authUid" | "sessionUser"> = {
  users: [
    { id: USER_A, authUserId: AUTH_A },
    { id: USER_B, authUserId: AUTH_B },
  ],
  memberships: [
    { organizationId: ORG_A, userId: USER_A, status: "ACTIVE" },
    { organizationId: ORG_A, userId: USER_B, status: "ACTIVE" },
    { organizationId: ORG_B, userId: USER_B, status: "ACTIVE" },
  ],
  contacts: [
    { id: CONTACT_ORG_A, organizationId: ORG_A },
    { id: CONTACT_ORG_B, organizationId: ORG_B },
  ],
  deals: [
    { id: DEAL_ORG_A, organizationId: ORG_A },
    { id: DEAL_ORG_B, organizationId: ORG_B },
  ],
};

describe("Migration 0013 SQL contract & security verification", () => {
  it("uses verified JWT role claim instead of current_user inside SECURITY DEFINER assert_activity_tenant_refs()", () => {
    const fnSection = migration0013.slice(
      migration0013.indexOf("create or replace function public.assert_activity_tenant_refs()"),
      migration0013.indexOf("-- 3. Optimize auth.uid()")
    );

    expect(fnSection).toContain("security definer");
    expect(fnSection).toContain("set search_path = pg_catalog, public, auth");
    expect(fnSection).toContain("(auth.jwt() ->> 'role') = 'authenticated'");
    expect(fnSection).not.toContain("current_user");
    expect(fnSection).toContain("new.actor_id is null or caller_auth_id is null");
    expect(fnSection).toContain("jwt_role = 'service_role'");
    expect(fnSection).toContain(
      "revoke all on function public.assert_activity_tenant_refs() from public, anon, authenticated;"
    );
  });

  it("keeps all separate SELECT policies intact after splitting FOR ALL policies and avoids duplicate indexes", () => {
    const splitTables = [
      { table: "teams", selectOrigin: migration0006 },
      { table: "pipelines", selectOrigin: migration0006 },
      { table: "pipeline_stages", selectOrigin: migration0006 },
      { table: "tags", selectOrigin: migration0006 },
      { table: "custom_fields", selectOrigin: migration0006 },
      { table: "workflows", selectOrigin: migration0006 },
      { table: "tickets", selectOrigin: migration0006 },
      { table: "invoice_items", selectOrigin: migration0004 },
    ];

    for (const { table, selectOrigin } of splitTables) {
      expect(selectOrigin).toContain(`create policy ${table}_read on public.${table} for select`);
      expect(migration0013).toContain(`drop policy if exists ${table}_manage on public.${table};`);
      expect(migration0013).not.toMatch(new RegExp(`drop policy if exists ${table}_read`, "i"));
      expect(migration0013).toContain(`create policy ${table}_insert on public.${table} for insert`);
      expect(migration0013).toContain(`create policy ${table}_update on public.${table} for update`);
      expect(migration0013).toContain(`create policy ${table}_delete on public.${table} for delete`);
    }

    expect(migration0013).toMatch(
      /create policy contacts_read[\s\S]*array\['owner','admin','manager','sales','marketing','support','finance','viewer'\]/
    );

    const createdIndexes = [...migration0013.matchAll(/create index if not exists (\w+) on public\.(\w+)\(([^)]+)\);/g)];
    expect(createdIndexes.length).toBe(26);

    const seenSignatures = new Set<string>();
    const migration0001Indexes = [...migration0001.matchAll(/create index (\w+) on public\.(\w+)\(([^)]+)\);/g)].map(
      (m) => `${m[2]}(${m[3].replace(/\s+/g, "")})`
    );
    for (const sig of migration0001Indexes) seenSignatures.add(sig);

    for (const [, idxName, table, cols] of createdIndexes) {
      const normalized = `${table}(${cols.replace(/\s+/g, "")})`;
      expect(seenSignatures.has(normalized), `Duplicate index ${idxName}: ${normalized}`).toBe(false);
      seenSignatures.add(normalized);
    }
  });
});

describe("Activity tenant reference guard scenarios (0013)", () => {
  it("accepts authenticated user inserting an activity with their own active actor_id and same-org links", () => {
    const ctx: GuardContext = {
      ...baseState,
      jwtClaims: { role: "authenticated", sub: AUTH_A },
      authUid: AUTH_A,
      sessionUser: "authenticator",
    };

    expect(
      evaluateAssertActivityTenantRefs(ctx, {
        organizationId: ORG_A,
        actorId: USER_A,
        contactId: CONTACT_ORG_A,
        dealId: DEAL_ORG_A,
      })
    ).toBe(true);
  });

  it("rejects authenticated user supplying another member's actor_id", () => {
    const ctx: GuardContext = {
      ...baseState,
      jwtClaims: { role: "authenticated", sub: AUTH_A },
      authUid: AUTH_A,
      sessionUser: "authenticator",
    };

    expect(() =>
      evaluateAssertActivityTenantRefs(ctx, {
        organizationId: ORG_A,
        actorId: USER_B,
      })
    ).toThrow(/23514/);
  });

  it("rejects authenticated user supplying NULL actor_id", () => {
    const ctx: GuardContext = {
      ...baseState,
      jwtClaims: { role: "authenticated", sub: AUTH_A },
      authUid: AUTH_A,
      sessionUser: "authenticator",
    };

    expect(() =>
      evaluateAssertActivityTenantRefs(ctx, {
        organizationId: ORG_A,
        actorId: null,
      })
    ).toThrow(/23514/);
  });

  it("rejects authenticated user referencing another organization's contact", () => {
    const ctx: GuardContext = {
      ...baseState,
      jwtClaims: { role: "authenticated", sub: AUTH_A },
      authUid: AUTH_A,
      sessionUser: "authenticator",
    };

    expect(() =>
      evaluateAssertActivityTenantRefs(ctx, {
        organizationId: ORG_A,
        actorId: USER_A,
        contactId: CONTACT_ORG_B,
      })
    ).toThrow(/23514/);
  });

  it("rejects authenticated user referencing another organization's deal", () => {
    const ctx: GuardContext = {
      ...baseState,
      jwtClaims: { role: "authenticated", sub: AUTH_A },
      authUid: AUTH_A,
      sessionUser: "authenticator",
    };

    expect(() =>
      evaluateAssertActivityTenantRefs(ctx, {
        organizationId: ORG_A,
        actorId: USER_A,
        dealId: DEAL_ORG_B,
      })
    ).toThrow(/23514/);
  });

  it("allows trusted service-role system activities (NULL actor_id) while blocking anon/unauthenticated callers and foreign refs", () => {
    const serviceRoleCtx: GuardContext = {
      ...baseState,
      jwtClaims: { role: "service_role" },
      authUid: null,
      sessionUser: "authenticator",
    };

    // Service role can insert SYSTEM activity with NULL actor_id in valid org
    expect(
      evaluateAssertActivityTenantRefs(serviceRoleCtx, {
        organizationId: ORG_A,
        actorId: null,
      })
    ).toBe(true);

    // Service role can specify an active org member as actor_id
    expect(
      evaluateAssertActivityTenantRefs(serviceRoleCtx, {
        organizationId: ORG_A,
        actorId: USER_A,
      })
    ).toBe(true);

    // Service role still rejects non-member actor_id or cross-org contact/deal
    expect(() =>
      evaluateAssertActivityTenantRefs(serviceRoleCtx, {
        organizationId: ORG_B,
        actorId: USER_A,
      })
    ).toThrow(/23514/);
    expect(() =>
      evaluateAssertActivityTenantRefs(serviceRoleCtx, {
        organizationId: ORG_A,
        actorId: null,
        contactId: CONTACT_ORG_B,
      })
    ).toThrow(/23514/);

    // Direct trusted postgres session without JWT is allowed
    const directPostgresCtx: GuardContext = {
      ...baseState,
      jwtClaims: null,
      authUid: null,
      sessionUser: "postgres",
    };
    expect(
      evaluateAssertActivityTenantRefs(directPostgresCtx, {
        organizationId: ORG_A,
        actorId: null,
      })
    ).toBe(true);

    // Anon or unauthenticated authenticator session cannot bypass actor check
    const anonCtx: GuardContext = {
      ...baseState,
      jwtClaims: { role: "anon" },
      authUid: null,
      sessionUser: "authenticator",
    };
    expect(() =>
      evaluateAssertActivityTenantRefs(anonCtx, {
        organizationId: ORG_A,
        actorId: null,
      })
    ).toThrow(/42501/);

    const unauthAuthenticatorCtx: GuardContext = {
      ...baseState,
      jwtClaims: null,
      authUid: null,
      sessionUser: "authenticator",
    };
    expect(() =>
      evaluateAssertActivityTenantRefs(unauthAuthenticatorCtx, {
        organizationId: ORG_A,
        actorId: null,
      })
    ).toThrow(/42501/);
  });
});

describe("POST /api/activities enforcement against actor spoofing and cross-org references", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("always overrides actor_id with authenticated profile.id and rejects cross-org contact/deal errors", async () => {
    const { POST } = await import("../app/api/activities/route");
    let insertedRow: Record<string, unknown> | null = null;

    const createInsertChain = (dbError: { code: string; message: string } | null) => {
      const chain: Record<string, unknown> = {};
      chain.insert = vi.fn((payload: Record<string, unknown>) => {
        insertedRow = payload;
        return chain;
      });
      chain.select = vi.fn(() => chain);
      chain.single = vi.fn(async () =>
        dbError ? { data: null, error: dbError } : { data: { id: "act-1", ...insertedRow }, error: null }
      );
      return chain;
    };

    mockGetWorkspaceContext.mockResolvedValue({
      supabase: { from: vi.fn(() => createInsertChain(null)) },
      user: { id: AUTH_A },
      profile: { id: USER_A, full_name: "User A", email: "a@org.test" },
      organizationId: ORG_A,
      role: "sales",
    });

    // Even if client passes actorId in JSON, API ignores it and binds authenticated profile.id
    const okRes = await POST(
      new NextRequest("http://localhost:3000/api/activities", {
        method: "POST",
        body: JSON.stringify({
          type: "CALL",
          subject: "Discovery",
          actorId: USER_B,
          contactId: CONTACT_ORG_A,
          dealId: DEAL_ORG_A,
        }),
      })
    );
    expect(okRes.status).toBe(201);
    expect(insertedRow).toMatchObject({ organization_id: ORG_A, actor_id: USER_A });

    // Cross-org contact/deal rejected with 400 when DB constraint/trigger raises 23514
    mockGetWorkspaceContext.mockResolvedValue({
      supabase: {
        from: vi.fn(() =>
          createInsertChain({ code: "23514", message: "Activity contact must belong to this workspace" })
        ),
      },
      user: { id: AUTH_A },
      profile: { id: USER_A, full_name: "User A", email: "a@org.test" },
      organizationId: ORG_A,
      role: "sales",
    });

    const crossOrgRes = await POST(
      new NextRequest("http://localhost:3000/api/activities", {
        method: "POST",
        body: JSON.stringify({
          type: "NOTE",
          subject: "Cross-org probe",
          contactId: CONTACT_ORG_B,
        }),
      })
    );
    expect(crossOrgRes.status).toBe(400);
  });

  it("enforces migration 0014 deal permission check before existence check and omits deal join for support on GET /api/activities", async () => {
    const migration0014 = readFileSync(
      resolve(migrationsDir, "0014_harden_activity_deal_permission_and_trigger_privs.sql"),
      "utf8"
    );
    const dealRoleIdx = migration0014.indexOf("Deal access is not permitted for this role");
    const dealExistsIdx = migration0014.indexOf("Activity deal must belong to this workspace");
    expect(dealRoleIdx).toBeGreaterThan(-1);
    expect(dealExistsIdx).toBeGreaterThan(dealRoleIdx);
    expect(migration0014).toContain("before insert or update of type on public.activities");
    expect(migration0014).toContain(
      "revoke all on function public.prevent_authenticated_system_activity() from public, anon, authenticated;"
    );

    const { GET } = await import("../app/api/activities/route");
    let capturedSelect = "";
    const listChain: Record<string, unknown> = {};
    listChain.select = vi.fn((cols: string) => {
      capturedSelect = cols;
      return listChain;
    });
    listChain.eq = vi.fn(() => listChain);
    listChain.order = vi.fn(() => listChain);
    listChain.range = vi.fn(async () => ({ data: [], error: null, count: 0 }));

    mockGetWorkspaceContext.mockResolvedValue({
      supabase: { from: vi.fn(() => listChain) },
      user: { id: AUTH_A },
      profile: { id: USER_A, full_name: "Support User", email: "s@org.test" },
      organizationId: ORG_A,
      role: "support",
    });

    const res = await GET(new NextRequest("http://localhost:3000/api/activities"));
    expect(res.status).toBe(200);
    expect(capturedSelect).not.toContain("deal:deals");
  });
});
