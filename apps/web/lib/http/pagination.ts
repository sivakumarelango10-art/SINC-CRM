import { paginationSchema } from "@sinc/validation";

export function parsePaginationParams(params: URLSearchParams) {
  return paginationSchema.safeParse({
    page: params.get("page") ?? undefined,
    limit: params.get("limit") ?? undefined,
    search: params.get("search") ?? undefined,
  });
}

/** Strips PostgREST filter/wildcard metacharacters and LIKE escape characters from user search input. */
export function sanitizeSearchTerm(raw: string): string {
  return raw.replace(/[%_,\\()]/g, " ").trim();
}

export function computeTotalPages(total: number, limit: number): number {
  if (limit <= 0) return 1;
  return Math.max(1, Math.ceil(total / limit));
}
