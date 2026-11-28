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

export async function requireApiWorkspace(
  permission?: Permission,
  rateLimitOptions?: { request?: NextRequest; key: string; mode?: "read" | "write"; policy?: RateLimitPolicy }
): Promise<ApiWorkspaceResult> {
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
