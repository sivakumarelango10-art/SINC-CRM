import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockGetWorkspaceContext = vi.fn();
const mockCreateSupabaseServerClient = vi.fn();
const mockCookieSet = vi.fn();
const mockCookieGet = vi.fn();

vi.mock("@/lib/auth/get-workspace-context", () => ({
  getWorkspaceContext: mockGetWorkspaceContext,
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mockCreateSupabaseServerClient,
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mockCookieGet,
    set: mockCookieSet,
    getAll: () => [],
  })),
}));

const ORG_A = "11111111-1111-4111-8111-111111111111";
const ORG_B = "22222222-2222-4222-8222-222222222222";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const AUTH_USER_ID = "44444444-4444-4444-8444-444444444444";
const PIPELINE_ID = "55555555-5555-4555-8555-555555555555";
const STAGE_ID = "66666666-6666-4666-8666-666666666666";
const CONTACT_ID = "77777777-7777-4777-8777-777777777777";
const COMPANY_ID = "88888888-8888-4888-8888-888888888888";
const DEAL_ID = "99999999-9999-4999-8999-999999999999";
const TASK_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function createQueryChain(result: { data?: unknown; error?: unknown; count?: number | null }) {
  const chain: Record<string, unknown> = {};
  const methods = [
    "select",
    "insert",
    "update",
    "eq",
    "or",
    "ilike",
    "order",
    "limit",
    "range",
  ];
  for (const m of methods) {
    chain[m] = vi.fn(() => chain);
  }
  chain.single = vi.fn(async () => result);
  chain.maybeSingle = vi.fn(async () => result);
  chain.then = (resolve: (val: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return chain;
}

describe("HTTP helpers & callback redirect hardening", () => {
  it("blocks external, protocol-relative, and backslash redirects", async () => {
    const { resolveSafeRedirectUrl } = await import("../app/auth/callback/route");
    const base = "https://app.sinc.test/auth/callback?code=abc";
    expect(resolveSafeRedirectUrl("https://evil.com/steal", base).pathname).toBe("/app/onboarding");
    expect(resolveSafeRedirectUrl("//evil.com/steal", base).pathname).toBe("/app/onboarding");
    expect(resolveSafeRedirectUrl("/\\evil.com", base).pathname).toBe("/app/onboarding");
    expect(resolveSafeRedirectUrl("javascript:alert(1)", base).pathname).toBe("/app/onboarding");
    expect(resolveSafeRedirectUrl("/app/dashboard", base).pathname).toBe("/app/dashboard");
    expect(resolveSafeRedirectUrl("/reset-password", base).pathname).toBe("/reset-password");
  });

  it("sanitizes search metacharacters and computes totalPages", async () => {
    const { sanitizeSearchTerm, computeTotalPages } = await import("./http/pagination");
    expect(sanitizeSearchTerm("a%b_c,d\\e(f)")).toBe("a b c d e f");
    expect(computeTotalPages(0, 20)).toBe(1);
    expect(computeTotalPages(41, 20)).toBe(3);
  });

  it("extracts safe error messages from both Error and Postgrest objects", async () => {
    const { getSafeErrorMessage } = await import("./http/errors");
    expect(getSafeErrorMessage(new Error("boom"))).toBe("boom");
    expect(getSafeErrorMessage({ code: "23514", message: "tenant check failed" })).toBe(
      "[23514] tenant check failed"
    );
    expect(getSafeErrorMessage(null)).toBe("unknown error");
  });

  it("supports both NEXT_PUBLIC_SUPABASE_ANON_KEY and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", async () => {
    const { getSupabasePublicConfig } = await import("./supabase/config");
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const prevPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    try {
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
      expect(getSupabasePublicConfig()).toEqual({
        url: "https://example.supabase.co",
        key: "sb_publishable_test",
      });
    } finally {
      if (prevUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
      if (prevAnon === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
      if (prevPub === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevPub;
    }
  });
});

describe("getWorkspaceContext malformed cookie resilience", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("ignores malformed non-UUID sinc_org_id cookie and falls back cleanly", async () => {
    const realModule = await vi.importActual<typeof import("./auth/get-workspace-context")>(
      "./auth/get-workspace-context"
    );
    mockCookieGet.mockReturnValue({ value: "not-a-valid-uuid" });

    const eqCalls: Array<[string, unknown]> = [];
    const membershipChain = {
      select: vi.fn(() => membershipChain),
      eq: vi.fn((col: string, val: unknown) => {
        eqCalls.push([col, val]);
        return membershipChain;
      }),
      order: vi.fn(() => membershipChain),
      limit: vi.fn(() => membershipChain),
      maybeSingle: vi.fn(async () => ({
        data: {
          organization_id: ORG_A,
          role: "owner",
          organization: { name: "Acme", currency: "USD" },
        },
        error: null,
      })),
    };

    const userChain = createQueryChain({
      data: { id: USER_ID, full_name: "Asha Rao", email: "asha@acme.test" },
      error: null,
    });

    mockCreateSupabaseServerClient.mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: AUTH_USER_ID } }, error: null })) },
      from: vi.fn((table: string) => (table === "users" ? userChain : membershipChain)),
    });

    const ctx = await realModule.getWorkspaceContext();
    expect(ctx?.organizationId).toBe(ORG_A);
    expect(ctx?.workspaceName).toBe("Acme");
    expect(ctx?.currency).toBe("USD");
    expect(eqCalls.some(([col, val]) => col === "organization_id" && val === "not-a-valid-uuid")).toBe(
      false
    );
  });

  it("distinguishes unauthenticated from no_workspace in resolveWorkspaceState", async () => {
    const realModule = await vi.importActual<typeof import("./auth/get-workspace-context")>(
      "./auth/get-workspace-context"
    );

    mockCreateSupabaseServerClient.mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: null }, error: null })) },
    });
    expect((await realModule.resolveWorkspaceState()).status).toBe("unauthenticated");

    mockCreateSupabaseServerClient.mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: AUTH_USER_ID } }, error: null })) },
      from: vi.fn((table: string) =>
        table === "users"
          ? createQueryChain({ data: { id: USER_ID, full_name: "Asha", email: "a@b.test" }, error: null })
          : createQueryChain({ data: null, error: null })
      ),
    });
    expect((await realModule.resolveWorkspaceState()).status).toBe("no_workspace");
  });
});

describe("API routes authentication, authorization & tenant isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns ok from GET /api/health", async () => {
    const { GET } = await import("../app/api/health/route");
    const res = await GET();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.status).toBe("ok");
    expect(body.service).toBe("sinc-crm-web");
  });

  it("rejects unauthorized and non-member workspace switches on POST /api/workspaces/active", async () => {
    const { POST } = await import("../app/api/workspaces/active/route");

    // 1. Invalid UUID -> 400
    const badReq = new NextRequest("http://localhost:3000/api/workspaces/active", {
      method: "POST",
      body: JSON.stringify({ organizationId: "bad-id" }),
    });
    expect((await POST(badReq)).status).toBe(400);

    // 2. Unauthenticated -> 401
    mockCreateSupabaseServerClient.mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: null }, error: null })) },
    });
    const unauthReq = new NextRequest("http://localhost:3000/api/workspaces/active", {
      method: "POST",
      body: JSON.stringify({ organizationId: ORG_B }),
    });
    expect((await POST(unauthReq)).status).toBe(401);

    // 3. Non-member -> 403
    mockCreateSupabaseServerClient.mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: AUTH_USER_ID } }, error: null })) },
      from: vi.fn((table: string) =>
        table === "users"
          ? createQueryChain({ data: { id: USER_ID }, error: null })
          : createQueryChain({ data: null, error: null })
      ),
    });
    const nonMemberRes = await POST(
      new NextRequest("http://localhost:3000/api/workspaces/active", {
        method: "POST",
        body: JSON.stringify({ organizationId: ORG_B }),
      })
    );
    expect(nonMemberRes.status).toBe(403);

    // 4. Active member -> 200 + HttpOnly cookie
    mockCreateSupabaseServerClient.mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: AUTH_USER_ID } }, error: null })) },
      from: vi.fn((table: string) =>
        table === "users"
          ? createQueryChain({ data: { id: USER_ID }, error: null })
          : createQueryChain({ data: { organization_id: ORG_A }, error: null })
      ),
    });
    const okRes = await POST(
      new NextRequest("http://localhost:3000/api/workspaces/active", {
        method: "POST",
        body: JSON.stringify({ organizationId: ORG_A }),
      })
    );
    expect(okRes.status).toBe(200);
    expect(mockCookieSet).toHaveBeenCalledWith(
      "sinc_org_id",
      ORG_A,
      expect.objectContaining({ httpOnly: true, sameSite: "lax", path: "/" })
    );
  });

  it("clears sinc_org_id cookie on POST /api/auth/logout", async () => {
    const { POST } = await import("../app/api/auth/logout/route");
    const res = await POST();
    expect(res.status).toBe(200);
    expect(mockCookieSet).toHaveBeenCalledWith(
      "sinc_org_id",
      "",
      expect.objectContaining({ httpOnly: true, maxAge: 0, path: "/" })
    );
  });

  it("enforces role permissions across contacts, companies, leads, deals, tasks, activities", async () => {
    const contacts = await import("../app/api/contacts/route");
    const companies = await import("../app/api/companies/route");
    const leads = await import("../app/api/leads/route");
    const deals = await import("../app/api/deals/route");
    const tasks = await import("../app/api/tasks/route");
    const activities = await import("../app/api/activities/route");

    // Unauthenticated -> 401
    mockGetWorkspaceContext.mockResolvedValue(null);
    expect((await contacts.GET(new NextRequest("http://localhost:3000/api/contacts"))).status).toBe(401);

    // Viewer cannot create contacts/companies/leads/deals/tasks/activities -> 403
    mockGetWorkspaceContext.mockResolvedValue({
      supabase: {},
      user: { id: AUTH_USER_ID },
      profile: { id: USER_ID, full_name: "Viewer", email: "v@acme.test" },
      organizationId: ORG_A,
      role: "viewer",
    });

    expect(
      (
        await contacts.POST(
          new NextRequest("http://localhost:3000/api/contacts", {
            method: "POST",
            body: JSON.stringify({ firstName: "Test" }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await companies.POST(
          new NextRequest("http://localhost:3000/api/companies", {
            method: "POST",
            body: JSON.stringify({ name: "Acme" }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await leads.POST(
          new NextRequest("http://localhost:3000/api/leads", {
            method: "POST",
            body: JSON.stringify({ name: "Lead" }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await deals.POST(
          new NextRequest("http://localhost:3000/api/deals", {
            method: "POST",
            body: JSON.stringify({ title: "Deal", pipelineId: PIPELINE_ID, stageId: STAGE_ID, value: 100 }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await tasks.POST(
          new NextRequest("http://localhost:3000/api/tasks", {
            method: "POST",
            body: JSON.stringify({ title: "Follow up" }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await activities.POST(
          new NextRequest("http://localhost:3000/api/activities", {
            method: "POST",
            body: JSON.stringify({ type: "CALL", subject: "Intro" }),
          })
        )
      ).status
    ).toBe(403);

    // Support cannot link a deal to an activity (lacks deals.view) -> 403
    mockGetWorkspaceContext.mockResolvedValue({
      supabase: {},
      user: { id: AUTH_USER_ID },
      profile: { id: USER_ID, full_name: "Support", email: "s@acme.test" },
      organizationId: ORG_A,
      role: "support",
    });
    expect(
      (
        await activities.POST(
          new NextRequest("http://localhost:3000/api/activities", {
            method: "POST",
            body: JSON.stringify({ type: "CALL", subject: "Support call", dealId: DEAL_ID }),
          })
        )
      ).status
    ).toBe(403);

    // Sales cannot create companies -> 403
    mockGetWorkspaceContext.mockResolvedValue({
      supabase: {},
      user: { id: AUTH_USER_ID },
      profile: { id: USER_ID, full_name: "Sales", email: "sales@acme.test" },
      organizationId: ORG_A,
      role: "sales",
    });
    expect(
      (
        await companies.POST(
          new NextRequest("http://localhost:3000/api/companies", {
            method: "POST",
            body: JSON.stringify({ name: "Foreign Corp" }),
          })
        )
      ).status
    ).toBe(403);
  });

  it("blocks cross-tenant company reference on POST /api/contacts and scopes task updates to active org", async () => {
    const contacts = await import("../app/api/contacts/route");
    const tasks = await import("../app/api/tasks/route");

    const fromMock = vi.fn((table: string) => {
      if (table === "companies") return createQueryChain({ data: null, error: null });
      if (table === "tasks") return createQueryChain({ data: null, error: null });
      return createQueryChain({ data: null, error: null });
    });

    mockGetWorkspaceContext.mockResolvedValue({
      supabase: { from: fromMock },
      user: { id: AUTH_USER_ID },
      profile: { id: USER_ID, full_name: "Owner", email: "o@acme.test" },
      organizationId: ORG_A,
      role: "owner",
    });

    const contactRes = await contacts.POST(
      new NextRequest("http://localhost:3000/api/contacts", {
        method: "POST",
        body: JSON.stringify({ firstName: "Asha", companyId: COMPANY_ID }),
      })
    );
    expect(contactRes.status).toBe(400);

    const taskRes = await tasks.PATCH(
      new NextRequest("http://localhost:3000/api/tasks", {
        method: "PATCH",
        body: JSON.stringify({ id: TASK_ID, status: "DONE" }),
      })
    );
    expect(taskRes.status).toBe(404);
  });

  it("inherits workspace currency when creating a deal on POST /api/deals", async () => {
    const deals = await import("../app/api/deals/route");
    let insertedDealPayload: Record<string, unknown> | null = null;

    const fromMock = vi.fn((table: string) => {
      if (table === "organizations") {
        return createQueryChain({ data: { currency: "USD" }, error: null });
      }
      if (table === "deals") {
        const chain = createQueryChain({
          data: { id: DEAL_ID, title: "Enterprise", value: 5000, currency: "USD", status: "OPEN" },
          error: null,
        });
        chain.insert = vi.fn((payload: Record<string, unknown>) => {
          insertedDealPayload = payload;
          return chain;
        });
        return chain;
      }
      return createQueryChain({ data: null, error: null });
    });

    mockGetWorkspaceContext.mockResolvedValue({
      supabase: { from: fromMock },
      user: { id: AUTH_USER_ID },
      profile: { id: USER_ID, full_name: "Owner", email: "o@acme.test" },
      organizationId: ORG_A,
      role: "owner",
    });

    const res = await deals.POST(
      new NextRequest("http://localhost:3000/api/deals", {
        method: "POST",
        body: JSON.stringify({
          title: "Enterprise",
          pipelineId: PIPELINE_ID,
          stageId: STAGE_ID,
          value: 5000,
          contactId: CONTACT_ID,
        }),
      })
    );
    expect(res.status).toBe(201);
    expect(insertedDealPayload).toMatchObject({ organization_id: ORG_A, currency: "USD" });
  });

  it("skips restricted module queries in GET /api/dashboard/summary for support role", async () => {
    const dashboard = await import("../app/api/dashboard/summary/route");
    const queriedTables: string[] = [];

    const supabaseMock = {
      from: vi.fn((table: string) => {
        queriedTables.push(table);
        if (table === "organizations") {
          return createQueryChain({ data: { name: "Acme", currency: "INR" }, error: null });
        }
        return createQueryChain({ data: [], error: null });
      }),
      rpc: vi.fn(async () => ({ data: { contacts: 3, open_tasks: 1, activities: 2 }, error: null })),
    };

    mockGetWorkspaceContext.mockResolvedValue({
      supabase: supabaseMock,
      user: { id: AUTH_USER_ID, email: "sup@acme.test" },
      profile: { id: USER_ID, full_name: "Support Agent", email: "sup@acme.test" },
      organizationId: ORG_A,
      role: "support",
    });

    const res = await dashboard.GET();
    expect(res.status).toBe(200);
    expect(queriedTables).toContain("organizations");
    expect(queriedTables).toContain("activities");
    expect(queriedTables).not.toContain("deals");
    expect(queriedTables).not.toContain("leads");
  });

  it("maps duplicate record constraint (23505) to 409, malformed JSON to 400, and masks internal DB errors as 500", async () => {
    const companies = await import("../app/api/companies/route");
    const contacts = await import("../app/api/contacts/route");

    mockGetWorkspaceContext.mockResolvedValue({
      supabase: {
        from: vi.fn((table: string) => {
          if (table === "companies") {
            return createQueryChain({
              data: null,
              error: { code: "23505", message: "duplicate key value violates unique constraint" },
            });
          }
          return createQueryChain({
            data: null,
            error: { code: "XX000", message: "postgres internal password=secret stack" },
          });
        }),
      },
      user: { id: AUTH_USER_ID },
      profile: { id: USER_ID, full_name: "Owner", email: "o@acme.test" },
      organizationId: ORG_A,
      role: "owner",
    });

    // Duplicate record -> 409 Conflict
    const dupRes = await companies.POST(
      new NextRequest("http://localhost:3000/api/companies", {
        method: "POST",
        body: JSON.stringify({ name: "Duplicate Corp" }),
      })
    );
    expect(dupRes.status).toBe(409);

    // Malformed JSON -> 400 Bad Request
    const badJsonRes = await contacts.POST(
      new NextRequest("http://localhost:3000/api/contacts", {
        method: "POST",
        body: "{bad-json",
      })
    );
    expect(badJsonRes.status).toBe(400);

    // Invalid payload -> 400 Bad Request with Zod issues
    const invalidPayloadRes = await contacts.POST(
      new NextRequest("http://localhost:3000/api/contacts", {
        method: "POST",
        body: JSON.stringify({ firstName: "", email: "not-an-email" }),
      })
    );
    expect(invalidPayloadRes.status).toBe(400);

    // Internal database failure -> 500 with sanitized generic message
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const dbErrRes = await contacts.GET(new NextRequest("http://localhost:3000/api/contacts"));
      expect(dbErrRes.status).toBe(500);
      const errBody = await dbErrRes.json();
      expect(errBody.error).toBe("Unable to load contacts");
      expect(JSON.stringify(errBody)).not.toContain("postgres internal");
    } finally {
      consoleSpy.mockRestore();
    }
  });
});

describe("Security regression tests: rate limiting & CSRF origin verification", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("prevents authenticated rate-limit bypass via X-Forwarded-For rotation, rejects unverified edge headers, and resists eviction floods", async () => {
    const { enforceRateLimit, resetRateLimitStore } = await import("./http/rate-limit");
    resetRateLimitStore();

    const policy = { key: "test.write", limit: 3, windowMs: 60_000 };
    for (let i = 0; i < 3; i++) {
      const req = new NextRequest("http://localhost:3000/api/contacts", {
        method: "POST",
        headers: { "x-forwarded-for": `198.51.100.${i + 1}` },
      });
      expect(await enforceRateLimit(policy, { request: req, subject: USER_ID })).toBeNull();
    }

    const bypassedAttempt = new NextRequest("http://localhost:3000/api/contacts", {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.99" },
    });
    const blocked = await enforceRateLimit(policy, { request: bypassedAttempt, subject: USER_ID });
    expect(blocked?.status).toBe(429);

    // Outside Vercel/Cloudflare, spoofed x-vercel-forwarded-for or cf-connecting-ip cannot override x-real-ip
    const unauthPolicy = { key: "test.unauth", limit: 2, windowMs: 60_000 };
    for (let i = 0; i < 2; i++) {
      const req = new NextRequest("http://localhost:3000/api/workspaces/active", {
        method: "POST",
        headers: {
          "x-vercel-forwarded-for": `198.51.100.${i + 1}`,
          "cf-connecting-ip": `198.51.100.${i + 50}`,
          "x-forwarded-for": `10.0.0.${i + 1}, 192.0.2.10`,
          "x-real-ip": "192.0.2.10",
        },
      });
      expect(await enforceRateLimit(unauthPolicy, { request: req })).toBeNull();
    }
    const spoofedThird = new NextRequest("http://localhost:3000/api/workspaces/active", {
      method: "POST",
      headers: {
        "x-vercel-forwarded-for": "198.51.100.250",
        "cf-connecting-ip": "198.51.100.251",
        "x-forwarded-for": "10.0.0.250, 192.0.2.10",
        "x-real-ip": "192.0.2.10",
      },
    });
    expect((await enforceRateLimit(unauthPolicy, { request: spoofedThird }))?.status).toBe(429);

    // Flood 5,100 spoofed unauthenticated IPs: must neither evict blocked user bucket nor evict blocked IP bucket
    for (let i = 0; i < 5100; i++) {
      const floodReq = new NextRequest("http://localhost:3000/api/auth/logout", {
        method: "POST",
        headers: { "x-real-ip": `192.0.${Math.floor(i / 250)}.${(i % 250) + 1}` },
      });
      await enforceRateLimit({ key: "test.flood", limit: 5, windowMs: 60_000 }, { request: floodReq });
    }
    expect((await enforceRateLimit(policy, { request: bypassedAttempt, subject: USER_ID }))?.status).toBe(429);
    expect((await enforceRateLimit(unauthPolicy, { request: spoofedThird }))?.status).toBe(429);
    resetRateLimitStore();
  });

  it("blocks cross-origin, same-site subdomain, forged forwarded-host, null origin, and cross-origin referer mutations", async () => {
    const contacts = await import("../app/api/contacts/route");
    const workspacesActive = await import("../app/api/workspaces/active/route");
    const logout = await import("../app/api/auth/logout/route");

    mockGetWorkspaceContext.mockResolvedValue({
      supabase: { from: vi.fn(() => createQueryChain({ data: null, error: null })) },
      user: { id: AUTH_USER_ID },
      profile: { id: USER_ID, full_name: "Owner", email: "o@acme.test" },
      organizationId: ORG_A,
      role: "owner",
    });

    const crossOriginContact = await contacts.POST(
      new NextRequest("https://app.sinc.test/api/contacts", {
        method: "POST",
        headers: { origin: "https://sub.sinc.test", host: "app.sinc.test" },
        body: JSON.stringify({ firstName: "Asha" }),
      })
    );
    expect(crossOriginContact.status).toBe(403);

    // Manipulated X-Forwarded-Host / X-Forwarded-Proto cannot self-authorize evil.example outside trusted proxy
    const forgedForwardedHost = await contacts.POST(
      new NextRequest("https://app.sinc.test/api/contacts", {
        method: "POST",
        headers: {
          origin: "https://evil.example",
          host: "app.sinc.test",
          "x-forwarded-host": "evil.example",
          "x-forwarded-proto": "https",
        },
        body: JSON.stringify({ firstName: "Asha" }),
      })
    );
    expect(forgedForwardedHost.status).toBe(403);

    // Null Origin and same-site Sec-Fetch-Site must be blocked
    const nullOrigin = await workspacesActive.POST(
      new NextRequest("https://app.sinc.test/api/workspaces/active", {
        method: "POST",
        headers: { origin: "null", host: "app.sinc.test" },
        body: JSON.stringify({ organizationId: ORG_A }),
      })
    );
    expect(nullOrigin.status).toBe(403);

    const sameSiteSubdomain = await workspacesActive.POST(
      new NextRequest("https://app.sinc.test/api/workspaces/active", {
        method: "POST",
        headers: { "sec-fetch-site": "same-site", host: "app.sinc.test" },
        body: JSON.stringify({ organizationId: ORG_A }),
      })
    );
    expect(sameSiteSubdomain.status).toBe(403);

    // Missing Origin + cross-origin Referer must be blocked
    const crossOriginReferer = await logout.POST(
      new NextRequest("https://app.sinc.test/api/auth/logout", {
        method: "POST",
        headers: { referer: "https://evil.example/csrf.html", host: "app.sinc.test" },
      })
    );
    expect(crossOriginReferer.status).toBe(403);

    // Legitimate same-origin request with Origin + Sec-Fetch-Site: same-origin succeeds
    const validSameOrigin = await contacts.POST(
      new NextRequest("https://app.sinc.test/api/contacts", {
        method: "POST",
        headers: {
          origin: "https://app.sinc.test",
          "sec-fetch-site": "same-origin",
          host: "app.sinc.test",
        },
        body: JSON.stringify({ firstName: "Asha" }),
      })
    );
    expect(validSameOrigin.status).toBe(201);
  });
});
