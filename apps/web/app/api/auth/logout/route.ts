import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { getSafeErrorMessage } from "@/lib/http/errors";

export async function POST() {
  try {
    const { url, key } = getSupabasePublicConfig();
    if (url && key) {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut();
    }
    const cookieStore = await cookies();
    cookieStore.set("sinc_org_id", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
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
