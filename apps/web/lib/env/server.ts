import { validateWebServerEnv, type ValidatedWebServerEnv } from "@sinc/validation";

function assertServerOnly() {
  if (typeof window !== "undefined") {
    throw new Error("Server environment module must never be executed or imported in browser code.");
  }
}

/** Validates and returns server-only + BFF environment configuration. */
export function getWebServerEnv(): ValidatedWebServerEnv {
  assertServerOnly();
  return validateWebServerEnv(process.env);
}

export function tryGetWebServerEnv(): ValidatedWebServerEnv | null {
  assertServerOnly();
  try {
    return validateWebServerEnv(process.env);
  } catch {
    return null;
  }
}

export function getDeploymentMode(): "saas" | "private" {
  assertServerOnly();
  return process.env.DEPLOYMENT_MODE === "private" ? "private" : "saas";
}

export function isProductionRuntime(): boolean {
  assertServerOnly();
  return process.env.NODE_ENV === "production";
}
