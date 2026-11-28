import { validatePublicEnv, type ValidatedPublicEnv } from "@sinc/validation";

/**
 * Browser-safe environment reader.
 * Uses static process.env.NEXT_PUBLIC_* references only so client bundles never import server secrets.
 */
export function getPublicEnv(): ValidatedPublicEnv {
  return validatePublicEnv({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}

export function tryGetPublicEnv(): ValidatedPublicEnv | null {
  try {
    return getPublicEnv();
  } catch {
    return null;
  }
}
