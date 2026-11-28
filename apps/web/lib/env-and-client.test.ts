import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  validateDatabaseEnv,
  validatePublicEnv,
  validateWebServerEnv,
  validateWorkerEnv,
} from "@sinc/validation";
import { ApiClientError, apiClient } from "@/services/api-client";

const WEB_ROOT = path.resolve(import.meta.dirname, "..");

function walkFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".next") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe("Centralized environment validation contracts", () => {
  it("fails clearly on missing or placeholder public env variables", () => {
    expect(() => validatePublicEnv({})).toThrow(/Invalid public frontend environment configuration/);
    expect(() =>
      validatePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_valid",
      })
    ).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
    expect(() =>
      validatePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "changeme",
      })
    ).toThrow(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  });

  it("validates public env with either publishable or legacy anon key", () => {
    const valid = validatePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_123456",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    });
    expect(valid.supabaseUrl).toBe("https://example.supabase.co");
    expect(valid.supabaseKey).toBe("sb_publishable_123456");
    expect(valid.appUrl).toBe("http://localhost:3000");
  });

  it("rejects invalid web server environment configuration", () => {
    expect(() => validateWebServerEnv({ DEPLOYMENT_MODE: "invalid-mode" })).toThrow(/web server/);
    expect(() =>
      validateWebServerEnv({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      })
    ).toThrow(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  });

  it("validates database and worker configuration strictly", () => {
    expect(() => validateDatabaseEnv({})).toThrow(/Invalid database environment configuration/);
    expect(() =>
      validateDatabaseEnv({
        DATABASE_URL: "mysql://bad",
        DIRECT_URL: "postgresql://user:pass@localhost:5432/db",
      })
    ).toThrow(/DATABASE_URL/);

    expect(() =>
      validateWorkerEnv({
        DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
        WORKER_POLL_MS: "200",
      })
    ).toThrow(/WORKER_POLL_MS/);

    const validWorker = validateWorkerEnv({
      DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
      WORKER_POLL_MS: "5000",
    });
    expect(validWorker.pollMs).toBe(5000);
  });
});

describe("Public vs private boundary and centralized client hygiene", () => {
  it("prevents client components from importing server env or leaking private secrets", () => {
    const allFiles = walkFiles(WEB_ROOT).filter((f) => !f.endsWith(".test.ts"));
    const clientFiles = allFiles.filter((file) => {
      const content = fs.readFileSync(file, "utf8");
      return content.includes('"use client"') || content.includes("'use client'");
    });

    expect(clientFiles.length).toBeGreaterThan(0);

    for (const file of clientFiles) {
      const content = fs.readFileSync(file, "utf8");
      expect(content, `${path.relative(WEB_ROOT, file)} imports server env`).not.toContain("@/lib/env/server");
      expect(content, `${path.relative(WEB_ROOT, file)} references private secret`).not.toMatch(
        /SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|DATABASE_URL|DIRECT_URL|SUPABASE_JWKS_URL/
      );
      expect(content, `${path.relative(WEB_ROOT, file)} hardcodes raw fetch('/api/...')`).not.toMatch(
        /fetch\(\s*["'`]\/api\//
      );
    }
  });

  it("rejects browser access inside server env module when window is defined", async () => {
    const { getWebServerEnv } = await import("@/lib/env/server");
    const globalRef = globalThis as { window?: unknown };
    const hadWindow = "window" in globalRef;
    const prevWindow = globalRef.window;
    try {
      globalRef.window = {};
      expect(() => getWebServerEnv()).toThrow(/never be executed or imported in browser/i);
    } finally {
      if (hadWindow) globalRef.window = prevWindow;
      else delete globalRef.window;
    }
  });
});

describe("Centralized apiClient error handling", () => {
  it("handles JSON API errors and non-JSON upstream failures safely", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    try {
      fetchMock.mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Duplicate entry", issues: { fieldErrors: {} } }), {
          status: 409,
          headers: { "Content-Type": "application/json" },
        })
      );
      await expect(apiClient.post("/api/contacts", { firstName: "Asha" })).rejects.toMatchObject({
        name: "ApiClientError",
        status: 409,
        message: "Duplicate entry",
      });

      fetchMock.mockResolvedValueOnce(new Response("<html>502 Bad Gateway</html>", { status: 502 }));
      try {
        await apiClient.get("/api/contacts", undefined, "Unable to load contacts");
        throw new Error("Expected failure");
      } catch (err) {
        expect(err).toBeInstanceOf(ApiClientError);
        expect((err as ApiClientError).status).toBe(502);
        expect((err as ApiClientError).message).toBe("Unable to load contacts");
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("External env loader allowlist isolation", () => {
  it("injects only target-scoped variables without leaking DB creds to web target", async () => {
    const os = await import("node:os");
    const { loadExternalEnvForTarget } = await import("../../../scripts/with-external-env.mjs");
    const tmpFile = path.join(os.tmpdir(), `sinc-env-test-${Date.now()}.env`);
    fs.writeFileSync(
      tmpFile,
      [
        'NEXT_PUBLIC_SUPABASE_URL="https://example.supabase.co"',
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test_12345",
        'DATABASE_URL="postgresql://u:p@localhost:5432/db"',
        "DIRECT_URL=postgresql://u:p@localhost:5432/db",
        "SUPABASE_SECRET_KEY=sb_secret_test_value",
        "WORKER_POLL_MS=6000",
      ].join("\n"),
      "utf8"
    );

    try {
      const webEnv: Record<string, string | undefined> = { SINC_ENV_FILE: tmpFile };
      loadExternalEnvForTarget("web", webEnv);
      expect(webEnv.NEXT_PUBLIC_SUPABASE_URL).toBe("https://example.supabase.co");
      expect(webEnv.DATABASE_URL).toBeUndefined();
      expect(webEnv.DIRECT_URL).toBeUndefined();
      expect(webEnv.WORKER_POLL_MS).toBeUndefined();

      const dbEnv: Record<string, string | undefined> = { SINC_ENV_FILE: tmpFile };
      loadExternalEnvForTarget("database", dbEnv);
      expect(dbEnv.DATABASE_URL).toBe("postgresql://u:p@localhost:5432/db");
      expect(dbEnv.DIRECT_URL).toBe("postgresql://u:p@localhost:5432/db");
      expect(dbEnv.SUPABASE_SECRET_KEY).toBeUndefined();

      // Vercel / CI fallback when external Windows env file does not exist
      const ciEnv: Record<string, string | undefined> = {
        SINC_ENV_FILE: path.join(os.tmpdir(), "non-existent-ci-env-file.env"),
        NEXT_PUBLIC_SUPABASE_URL: "https://ci.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "ci_anon_key_value",
      };
      const result = loadExternalEnvForTarget("web", ciEnv);
      expect(result.source).toBe("process.env");
      expect(ciEnv.NEXT_PUBLIC_SUPABASE_URL).toBe("https://ci.supabase.co");
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });
});

describe("API rate limiter and CSP security headers", () => {
  it("enforces sliding-window request limits and sets Retry-After on 429", async () => {
    const { enforceRateLimit, resetRateLimitStore } = await import("@/lib/http/rate-limit");
    resetRateLimitStore();

    const policy = { key: "test.route", limit: 2, windowMs: 60_000 };
    expect(await enforceRateLimit(policy, { subject: "user-1" })).toBeNull();
    expect(await enforceRateLimit(policy, { subject: "user-1" })).toBeNull();

    const blocked = await enforceRateLimit(policy, { subject: "user-1" });
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get("Retry-After")).toBeTruthy();
    expect(blocked?.headers.get("X-RateLimit-Remaining")).toBe("0");

    // Different subject remains unaffected
    expect(await enforceRateLimit(policy, { subject: "user-2" })).toBeNull();
    resetRateLimitStore();
  });

  it("includes Content-Security-Policy and hardening headers in next.config.ts", async () => {
    const nextConfigModule = await import("../next.config");
    const headerRules = await nextConfigModule.default.headers?.();
    const headers = headerRules?.[0]?.headers ?? [];
    const byKey = Object.fromEntries(headers.map((h) => [h.key, h.value]));

    expect(byKey["Content-Security-Policy"]).toContain("default-src 'self'");
    expect(byKey["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(byKey["Content-Security-Policy"]).toContain("object-src 'none'");
    expect(byKey["X-Frame-Options"]).toBe("DENY");
    expect(byKey["X-Content-Type-Options"]).toBe("nosniff");
    expect(byKey["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
  });
});
