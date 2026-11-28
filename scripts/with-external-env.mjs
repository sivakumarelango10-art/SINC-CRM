import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const DEFAULT_EXTERNAL_ENV_FILE = "E:\\SINC-CRM-ENV\\.env";

const TARGET_ALLOWLIST = {
  web: [
    "APP_ENV",
    "DEPLOYMENT_MODE",
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SUPABASE_JWKS_URL",
  ],
  database: ["DATABASE_URL", "DIRECT_URL"],
  worker: ["APP_ENV", "DATABASE_URL", "DIRECT_URL", "WORKER_POLL_MS"],
  all: [
    "APP_ENV",
    "DEPLOYMENT_MODE",
    "NEXT_PUBLIC_APP_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_URL",
    "SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SUPABASE_JWKS_URL",
    "DATABASE_URL",
    "DIRECT_URL",
    "WORKER_POLL_MS",
  ],
};

/** @param {string} rawText @returns {Record<string, string>} */
export function parseDotEnv(rawText) {
  const parsed = {};
  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    parsed[key] = value;
  }
  return parsed;
}

/** @param {'web'|'database'|'worker'|'all'} target @param {Record<string, string | undefined>} [env] */
export function loadExternalEnvForTarget(target, env = process.env) {
  const allowlist = TARGET_ALLOWLIST[/** @type {keyof typeof TARGET_ALLOWLIST} */ (target)];
  if (!allowlist) {
    throw new Error(`Unknown env target "${target}". Expected one of: ${Object.keys(TARGET_ALLOWLIST).join(", ")}`);
  }

  const envFile = path.resolve(env.SINC_ENV_FILE || DEFAULT_EXTERNAL_ENV_FILE);
  if (!fs.existsSync(envFile)) {
    return { source: "process.env", envFile, loadedKeys: [] };
  }

  const parsed = parseDotEnv(fs.readFileSync(envFile, "utf8"));
  const loadedKeys = [];
  for (const key of allowlist) {
    if (env[key] === undefined && parsed[key] !== undefined && parsed[key] !== "") {
      env[key] = parsed[key];
      loadedKeys.push(key);
    }
  }
  return { source: "external-file", envFile, loadedKeys };
}

/** @param {string} arg */
function quoteShellArg(arg) {
  if (!/[\s"&|<>^()]/.test(arg)) return arg;
  return `"${arg.replace(/"/g, '\\"')}"`;
}

function main() {
  const args = process.argv.slice(2);
  const sepIndex = args.indexOf("--");
  const target = args[0];
  if (!target || sepIndex === -1 || sepIndex === args.length - 1) {
    console.error("Usage: node scripts/with-external-env.mjs <web|database|worker|all> -- <command> [args...]");
    process.exit(1);
  }

  loadExternalEnvForTarget(/** @type {'web'|'database'|'worker'|'all'} */ (target));

  const cmd = args[sepIndex + 1];
  const cmdArgs = args.slice(sepIndex + 2);
  const result =
    process.platform === "win32"
      ? spawnSync([cmd, ...cmdArgs.map(quoteShellArg)].join(" "), {
          stdio: "inherit",
          env: process.env,
          shell: true,
        })
      : spawnSync(cmd, cmdArgs, {
          stdio: "inherit",
          env: process.env,
          shell: false,
        });

  if (result.error) {
    console.error("Failed to launch command:", result.error.message);
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

if (process.argv[1]?.endsWith("with-external-env.mjs")) {
  main();
}
