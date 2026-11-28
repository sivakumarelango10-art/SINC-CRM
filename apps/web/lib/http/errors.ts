/** Extracts a server-loggable error message from Error instances or Supabase PostgREST error objects. */
export function getSafeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (error && typeof error === "object") {
    const record = error as { code?: unknown; message?: unknown };
    const code = typeof record.code === "string" ? `[${record.code}] ` : "";
    if (typeof record.message === "string" && record.message) {
      return `${code}${record.message}`;
    }
  }
  return "unknown error";
}
