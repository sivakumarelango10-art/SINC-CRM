import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { uuidSchema } from "@sinc/validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeErrorMessage } from "@/lib/http/errors";

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
    }
    const parsed = uuidSchema.safeParse((body as { organizationId?: unknown } | null)?.organizationId);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid workspace identifier" }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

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
      .eq("organization_id", parsed.data)
      .eq("user_id", profile.id)
      .eq("status", "ACTIVE")
      .maybeSingle();
    if (membershipError) throw membershipError;
    if (!membership) {
      return NextResponse.json({ error: "You are not an active member of that workspace" }, { status: 403 });
    }

    const cookieStore = await cookies();
    cookieStore.set("sinc_org_id", parsed.data, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return NextResponse.json({ ok: true, organizationId: parsed.data });
  } catch (error) {
    console.error("workspaces.activate failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to switch workspace" }, { status: 500 });
  }
}
