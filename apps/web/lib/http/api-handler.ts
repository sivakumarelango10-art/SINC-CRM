import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hasPermission, type Permission, type Role } from "@sinc/permissions";
import { getWorkspaceContext, type WorkspaceContext } from "@/lib/auth/get-workspace-context";
import { enforceRateLimit, RATE_LIMIT_POLICIES, type RateLimitPolicy } from "@/lib/http/rate-limit";

type ApiWorkspaceResult =
  | { ok: true; context: WorkspaceContext }
  | { ok: false; response: NextResponse };

type JsonParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

function tryAddHttpOrigin(allowed: Set<string>, rawOrigin: string): void {
  try {
    const parsed = new URL(rawOrigin);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      allowed.add(parsed.origin);
    }
  } catch {
    /* Ignore invalid origin candidates. */
  }
}

function resolveTrustedAllowedOrigins(request: NextRequest): Set<string> {
  const allowedOrigins = new Set<string>();
  tryAddHttpOrigin(allowedOrigins, request.nextUrl.origin);

  const isVercel = process.env.VERCEL === "1" || process.env.VERCEL === "true";
  const trustForwardedHost = isVercel || Boolean(process.env.TRUSTED_PROXY);

  if (trustForwardedHost) {
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
    const proto =
      forwardedProto === "https" || forwardedProto === "http"
        ? forwardedProto
        : request.nextUrl.protocol.replace(":", "");
    if (forwardedHost) {
      tryAddHttpOrigin(allowedOrigins, `${proto}://${forwardedHost}`);
    }
  }

  const hostHeader = request.headers.get("host")?.trim();
  if (hostHeader) {
    const proto = request.nextUrl.protocol.replace(":", "");
    tryAddHttpOrigin(allowedOrigins, `${proto}://${hostHeader}`);
  }

  for (const envUrl of [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
  ]) {
    if (envUrl) tryAddHttpOrigin(allowedOrigins, envUrl);
  }

  return allowedOrigins;
}

export function verifySameOriginMutation(request?: NextRequest): NextResponse | null {
  if (!request) return null;

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin") {
    return NextResponse.json(
      { error: "Cross-site state-changing requests are forbidden" },
      { status: 403 }
    );
  }

  const allowedOrigins = resolveTrustedAllowedOrigins(request);
  const originHeader = request.headers.get("origin")?.trim();
  if (originHeader) {
    let originUrl: URL;
    try {
      originUrl = new URL(originHeader);
    } catch {
      return NextResponse.json(
        { error: "Cross-origin state-changing requests are forbidden" },
        { status: 403 }
      );
    }
    if (!allowedOrigins.has(originUrl.origin)) {
      return NextResponse.json(
        { error: "Cross-origin state-changing requests are forbidden" },
        { status: 403 }
      );
    }
    return null;
  }

  const refererHeader = request.headers.get("referer")?.trim();
  if (refererHeader) {
    let refererUrl: URL;
    try {
      refererUrl = new URL(refererHeader);
    } catch {
      return NextResponse.json(
        { error: "Cross-origin state-changing requests are forbidden" },
        { status: 403 }
      );
    }
    if (!allowedOrigins.has(refererUrl.origin)) {
      return NextResponse.json(
        { error: "Cross-origin state-changing requests are forbidden" },
        { status: 403 }
      );
    }
  }

  return null;
}

export async function requireApiWorkspace(
  permission?: Permission,
  rateLimitOptions?: { request?: NextRequest; key: string; mode?: "read" | "write"; policy?: RateLimitPolicy }
): Promise<ApiWorkspaceResult> {
  const isMutatingMethod =
    rateLimitOptions?.request &&
    !["GET", "HEAD", "OPTIONS"].includes(rateLimitOptions.request.method.toUpperCase());
  if (rateLimitOptions?.mode === "write" || isMutatingMethod) {
    const csrfError = verifySameOriginMutation(rateLimitOptions?.request);
    if (csrfError) return { ok: false, response: csrfError };
  }

  const context = await getWorkspaceContext();
  if (!context) {
    if (rateLimitOptions) {
      const rl = await enforceRateLimit(
        rateLimitOptions.policy ?? {
          key: `${rateLimitOptions.key}:unauth`,
          ...(rateLimitOptions.mode === "write" ? RATE_LIMIT_POLICIES.write : RATE_LIMIT_POLICIES.read),
        },
        { request: rateLimitOptions.request }
      );
      if (rl) return { ok: false, response: rl };
    }
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication and workspace membership required" },
        { status: 401 }
      ),
    };
  }

  if (rateLimitOptions) {
    const rl = await enforceRateLimit(
      rateLimitOptions.policy ?? {
        key: rateLimitOptions.key,
        ...(rateLimitOptions.mode === "write" ? RATE_LIMIT_POLICIES.write : RATE_LIMIT_POLICIES.read),
      },
      { request: rateLimitOptions.request, subject: context.profile.id }
    );
    if (rl) return { ok: false, response: rl };
  }

  if (permission && !hasPermission(context.role as Role, permission)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { ok: true, context };
}

export async function parseJsonBody<T>(
  request: NextRequest,
  schema: z.ZodType<T>,
  invalidMessage: string
): Promise<JsonParseResult<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 }),
    };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: invalidMessage, issues: parsed.error.flatten() },
        { status: 400 }
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

export function mapDatabaseConstraintResponse(
  error: { code?: string } | null | undefined,
  referenceMessage?: string
): NextResponse | null {
  if (!error?.code) return null;
  if (error.code === "23505") {
    return NextResponse.json({ error: "A matching record already exists" }, { status: 409 });
  }
  if ((error.code === "23514" || error.code === "23503") && referenceMessage) {
    return NextResponse.json({ error: referenceMessage }, { status: 400 });
  }
  return null;
}
