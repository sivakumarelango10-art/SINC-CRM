import { getWebServerEnv, tryGetWebServerEnv } from "@/lib/env/server";

/**
 * Resolves validated Supabase configuration for server contexts only.
 * Throws cleanly if required environment variables are missing or invalid.
 */
export function getSupabasePublicConfig() {
  const env = getWebServerEnv();
  return { url: env.supabaseUrl, key: env.supabaseKey };
}

export function tryGetSupabasePublicConfig() {
  const env = tryGetWebServerEnv();
  if (!env) return { url: undefined, key: undefined };
  return { url: env.supabaseUrl, key: env.supabaseKey };
}
