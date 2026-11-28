import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { uuidSchema } from "@sinc/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isProductionRuntime } from "@/lib/env/server";
import { parseJsonBody, verifySameOriginMutation } from "@/lib/http/api-handler";
import { getSafeErrorMessage } from "@/lib/http/errors";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/http/rate-limit";

const activateWorkspaceSchema = z.object({
  organizationId: uuidSchema,
});

export async function POST(request: NextRequest) {
  try {
    const csrfError = verifySameOriginMutation(request);
    if (csrfError) return csrfError;

    const parsedBody = await parseJsonBody(request, activateWorkspaceSchema, "Invalid workspace identifier");
    if (!parsedBody.ok) return parsedBody.response;
    const organizationId = parsedBody.data.organizationId;

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      const rateLimited = await enforceRateLimit(
        { key: "workspaces.active:unauth", ...RATE_LIMIT_POLICIES.workspaceSwitch },
        { request }
      );
      if (rateLimited) return rateLimited;
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const rateLimited = await enforceRateLimit(
      { key: "workspaces.active", ...RATE_LIMIT_POLICIES.workspaceSwitch },
      { request, subject: user.id }
    );
    if (rateLimited) return rateLimited;

    const { data: profile, error: profileError } = await supabase
      .from("users")
      .select("id")
      .eq("auth_user_id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile) {
      return NextResponse.json({ error: "User profile unavailable" }, { status: 409 });
    }

    const { data: membership, error: membershipError } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("organization_id", organizationId)
      .eq("user_id", profile.id)
      .eq("status", "ACTIVE")
      .maybeSingle();
    if (membershipError) throw membershipError;
    if (!membership) {
      return NextResponse.json({ error: "You are not an active member of that workspace" }, { status: 403 });
    }

    const cookieStore = await cookies();
    cookieStore.set("sinc_org_id", organizationId, {
      httpOnly: true,
      secure: isProductionRuntime(),
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return NextResponse.json({ ok: true, organizationId });
  } catch (error) {
    console.error("workspaces.activate failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to switch workspace" }, { status: 500 });
  }
}
