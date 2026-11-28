import { z } from "zod";

const nonEmptyUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
  .refine((val) => val.startsWith("https://") || val.startsWith("http://localhost") || val.startsWith("http://127.0.0.1"), {
    message: "URL must use https:// (or http://localhost for local development)",
  });

const postgresUrlSchema = z
  .string()
  .trim()
  .min(1, "Must not be empty")
  .refine((val) => val.startsWith("postgresql://") || val.startsWith("postgres://"), {
    message: "Must be a valid postgres:// or postgresql:// connection string",
  });

const nonPlaceholderSecret = (val: string) =>
  val.trim().length > 0 && !/^(changeme|replace-me|your-|placeholder|<.*>)$/i.test(val.trim());

export const publicEnvSchema = z
  .object({
    NEXT_PUBLIC_APP_URL: nonEmptyUrlSchema.optional(),
    NEXT_PUBLIC_SUPABASE_URL: nonEmptyUrlSchema,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().optional(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    const key = data.NEXT_PUBLIC_SUPABASE_ANON_KEY || data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!key || !nonPlaceholderSecret(key)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
        message: "Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY",
      });
    }
  });

export const webServerEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DEPLOYMENT_MODE: z.enum(["saas", "private"]).default("saas"),
    NEXT_PUBLIC_SUPABASE_URL: nonEmptyUrlSchema.optional(),
    SUPABASE_URL: nonEmptyUrlSchema.optional(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().optional(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().trim().optional(),
    SUPABASE_PUBLISHABLE_KEY: z.string().trim().optional(),
    SUPABASE_SECRET_KEY: z.string().trim().optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().trim().optional(),
    SUPABASE_JWKS_URL: nonEmptyUrlSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.NEXT_PUBLIC_SUPABASE_URL && !data.SUPABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["NEXT_PUBLIC_SUPABASE_URL"],
        message: "Set NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL",
      });
    }
    const pubKey =
      data.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      data.SUPABASE_PUBLISHABLE_KEY;
    if (!pubKey || !nonPlaceholderSecret(pubKey)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
        message: "Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_PUBLISHABLE_KEY",
      });
    }
  });

export const databaseEnvSchema = z.object({
  DATABASE_URL: postgresUrlSchema,
  DIRECT_URL: postgresUrlSchema,
});

export const workerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: postgresUrlSchema,
  WORKER_POLL_MS: z.coerce.number().int().min(1000).max(3_600_000).default(5000),
});

export type ValidatedPublicEnv = {
  appUrl?: string;
  supabaseUrl: string;
  supabaseKey: string;
};

export type ValidatedWebServerEnv = {
  nodeEnv: "development" | "test" | "production";
  deploymentMode: "saas" | "private";
  supabaseUrl: string;
  supabaseKey: string;
  hasSecretKey: boolean;
  jwksUrl?: string;
};

export type ValidatedWorkerEnv = {
  nodeEnv: "development" | "test" | "production";
  databaseUrl: string;
  pollMs: number;
};

function formatZodIssues(scope: string, error: z.ZodError): string {
  const details = error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
  return `Invalid ${scope} environment configuration (${details})`;
}

/** Validates only browser-safe NEXT_PUBLIC_* environment variables without exposing secret values. */
export function validatePublicEnv(raw: Record<string, string | undefined>): ValidatedPublicEnv {
  const cleaned = {
    NEXT_PUBLIC_APP_URL: raw.NEXT_PUBLIC_APP_URL || undefined,
    NEXT_PUBLIC_SUPABASE_URL: raw.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: raw.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: raw.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
  };
  const parsed = publicEnvSchema.safeParse(cleaned);
  if (!parsed.success) {
    throw new Error(formatZodIssues("public frontend", parsed.error));
  }
  const supabaseKey =
    parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY || parsed.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";
  return {
    appUrl: parsed.data.NEXT_PUBLIC_APP_URL,
    supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    supabaseKey,
  };
}

/** Validates server-side web BFF environment variables without returning raw secrets in errors. */
export function validateWebServerEnv(raw: Record<string, string | undefined>): ValidatedWebServerEnv {
  const cleaned = {
    NODE_ENV: raw.NODE_ENV || undefined,
    DEPLOYMENT_MODE: raw.DEPLOYMENT_MODE || undefined,
    NEXT_PUBLIC_SUPABASE_URL: raw.NEXT_PUBLIC_SUPABASE_URL || undefined,
    SUPABASE_URL: raw.SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: raw.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: raw.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
    SUPABASE_PUBLISHABLE_KEY: raw.SUPABASE_PUBLISHABLE_KEY || undefined,
    SUPABASE_SECRET_KEY: raw.SUPABASE_SECRET_KEY || undefined,
    SUPABASE_SERVICE_ROLE_KEY: raw.SUPABASE_SERVICE_ROLE_KEY || undefined,
    SUPABASE_JWKS_URL: raw.SUPABASE_JWKS_URL || undefined,
  };
  const parsed = webServerEnvSchema.safeParse(cleaned);
  if (!parsed.success) {
    throw new Error(formatZodIssues("web server", parsed.error));
  }
  const supabaseUrl = parsed.data.NEXT_PUBLIC_SUPABASE_URL || parsed.data.SUPABASE_URL || "";
  const supabaseKey =
    parsed.data.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    parsed.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    parsed.data.SUPABASE_PUBLISHABLE_KEY ||
    "";
  return {
    nodeEnv: parsed.data.NODE_ENV,
    deploymentMode: parsed.data.DEPLOYMENT_MODE,
    supabaseUrl,
    supabaseKey,
    hasSecretKey: Boolean(parsed.data.SUPABASE_SECRET_KEY || parsed.data.SUPABASE_SERVICE_ROLE_KEY),
    jwksUrl: parsed.data.SUPABASE_JWKS_URL,
  };
}

/** Validates Prisma CLI database configuration. */
export function validateDatabaseEnv(raw: Record<string, string | undefined>) {
  const parsed = databaseEnvSchema.safeParse({
    DATABASE_URL: raw.DATABASE_URL ?? "",
    DIRECT_URL: raw.DIRECT_URL ?? "",
  });
  if (!parsed.success) {
    throw new Error(formatZodIssues("database", parsed.error));
  }
  return parsed.data;
}

/** Validates standalone background worker configuration. */
export function validateWorkerEnv(raw: Record<string, string | undefined>): ValidatedWorkerEnv {
  const parsed = workerEnvSchema.safeParse({
    NODE_ENV: raw.NODE_ENV || undefined,
    DATABASE_URL: raw.DATABASE_URL ?? "",
    WORKER_POLL_MS: raw.WORKER_POLL_MS || undefined,
  });
  if (!parsed.success) {
    throw new Error(formatZodIssues("worker", parsed.error));
  }
  return {
    nodeEnv: parsed.data.NODE_ENV,
    databaseUrl: parsed.data.DATABASE_URL,
    pollMs: parsed.data.WORKER_POLL_MS,
  };
}
