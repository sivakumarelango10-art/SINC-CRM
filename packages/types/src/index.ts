export type UUID = string;
export type DeploymentMode = "saas" | "private";
export type DealStage = "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type Paginated<T> = { data: T[]; page: number; limit: number; total: number; totalPages: number };
export type ApiSuccess<T> = { success: true; data: T; meta?: Record<string, unknown> };
export type ApiFailure = { success: false; error: { code: string; message: string; details?: unknown } };
