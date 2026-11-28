export class ApiClientError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.details = details;
  }
}

type QueryInput = URLSearchParams | Record<string, string | number | boolean | undefined | null>;

function buildUrl(path: string, query?: QueryInput): string {
  if (!query) return path;
  const params = query instanceof URLSearchParams ? query : new URLSearchParams();
  if (!(query instanceof URLSearchParams)) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        params.set(key, String(value));
      }
    }
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

async function parseSafeJson(response: Response): Promise<Record<string, unknown> | null> {
  const text = await response.text();
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function request<T>(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  options?: { query?: QueryInput; body?: unknown; fallbackError?: string }
): Promise<T> {
  const response = await fetch(buildUrl(path, options?.query), {
    method,
    cache: "no-store",
    headers: options?.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const payload = await parseSafeJson(response);
  if (!response.ok) {
    const serverMessage = typeof payload?.error === "string" ? payload.error : undefined;
    throw new ApiClientError(
      serverMessage || options?.fallbackError || `Request failed (${response.status})`,
      response.status,
      payload?.issues
    );
  }
  return (payload ?? {}) as T;
}

export const apiClient = {
  get: <T>(path: string, query?: QueryInput, fallbackError?: string) =>
    request<T>("GET", path, { query, fallbackError }),
  post: <T>(path: string, body?: unknown, fallbackError?: string) =>
    request<T>("POST", path, { body, fallbackError }),
  patch: <T>(path: string, body?: unknown, fallbackError?: string) =>
    request<T>("PATCH", path, { body, fallbackError }),
};
