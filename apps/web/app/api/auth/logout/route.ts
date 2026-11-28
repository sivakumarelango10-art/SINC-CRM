import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { tryGetSupabasePublicConfig } from "@/lib/supabase/config";
import { isProductionRuntime } from "@/lib/env/server";
import { verifySameOriginMutation } from "@/lib/http/api-handler";
import { getSafeErrorMessage } from "@/lib/http/errors";
import { enforceRateLimit, RATE_LIMIT_POLICIES } from "@/lib/http/rate-limit";

export async function POST(request?: NextRequest) {
  try {
    const csrfError = verifySameOriginMutation(request);
    if (csrfError) return csrfError;

    const rateLimited = await enforceRateLimit(
      { key: "auth.logout", ...RATE_LIMIT_POLICIES.authAction },
      { request }
    );
    if (rateLimited) return rateLimited;

    const { url, key } = tryGetSupabasePublicConfig();
    if (url && key) {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    }
    const cookieStore = await cookies();
    cookieStore.set("sinc_org_id", "", {
      httpOnly: true,
      secure: isProductionRuntime(),
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("auth.logout failed", getSafeErrorMessage(error));
    return NextResponse.json({ error: "Unable to sign out" }, { status: 500 });
  }
}
