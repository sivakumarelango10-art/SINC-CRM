import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { tryGetSupabasePublicConfig } from "@/lib/supabase/config";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export function resolveSafeRedirectUrl(nextParam: string | null, requestUrl: string): URL {
  const fallback = new URL("/app/onboarding", requestUrl);
  if (!nextParam) return fallback;
  const trimmed = nextParam.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  try {
    const requestOrigin = new URL(requestUrl).origin;
    const candidate = new URL(trimmed, requestUrl);
    if (candidate.origin === requestOrigin) {
      return candidate;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = request.nextUrl.searchParams.get("next");
  const destination = resolveSafeRedirectUrl(next, request.url);

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=auth_callback", request.url));
  }

  const { url, key } = tryGetSupabasePublicConfig();
  if (!url || !key) {
    return NextResponse.redirect(new URL("/login?error=auth_config", request.url));
  }

  const cookieStore = await cookies();
  const cookiesToApply: CookieToSet[] = [];
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (values: CookieToSet[]) => {
        cookiesToApply.push(...values);
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/login?error=auth_callback", request.url));
  }

  const response = NextResponse.redirect(destination);
  cookiesToApply.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });
  return response;
}
