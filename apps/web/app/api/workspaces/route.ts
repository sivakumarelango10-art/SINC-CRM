import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSafeErrorMessage } from "@/lib/http/errors";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/http/rate-limit";

export async function GET(request?: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      const rateLimited = await enforceRateLimit(
        { key: "workspaces.list:unauth", ...RATE_LIMIT_POLICIES.read },
        { request }
      );
      if (rateLimited) return rateLimited;
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const rateLimited = await enforceRateLimit(
      { key: "workspaces.list", ...RATE_LIMIT_POLICIES.read },
      { request, subject: user.id }
    );
    if (rateLimited) return rateLimited;
    const { data: profile, error: profileError } = await supabase
      .from("users")
      .select("id")
      .eq("auth_user_id", user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile) return NextResponse.json({ data: [], activeOrganizationId: null });

    const { data, error } = await supabase
      .from("organization_members")
      .select("organization_id,role,organization:organizations(name,currency)")
      .eq("user_id", profile.id)
      .eq("status", "ACTIVE")
      .order("joined_at", { ascending: true });
    if (error) throw error;

    const cookieStore = await cookies();
    const requestedId = cookieStore.get("sinc_org_id")?.value;
    const active = (data ?? []).find((item) => item.organization_id === requestedId) ?? data?.[0] ?? null;
    return NextResponse.json({ data: data ?? [], activeOrganizationId: active?.organization_id ?? null });
  } catch (error) {
    console.error("workspaces.list failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to load workspaces" }, { status: 500 });
  }
}
