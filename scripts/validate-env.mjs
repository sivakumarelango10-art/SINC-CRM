import fs from "node:fs";
import path from "node:path";
import { parseDotEnv } from "./with-external-env.mjs";

const envFile = path.resolve(process.env.SINC_ENV_FILE || "E:\\SINC-CRM-ENV\\.env");
const env = { ...process.env };

if (fs.existsSync(envFile)) {
  const parsed = parseDotEnv(fs.readFileSync(envFile, "utf8"));
  for (const [key, value] of Object.entries(parsed)) {
    if (env[key] === undefined && value !== "") {
      env[key] = value;
    }
  }
}

const checks = [
  {
    scope: "web-public",
    validate() {
      const url = env.NEXT_PUBLIC_SUPABASE_URL;
      const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !/^https?:\/\//.test(url)) throw new Error("Missing or invalid NEXT_PUBLIC_SUPABASE_URL");
      if (!key) throw new Error("Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or NEXT_PUBLIC_SUPABASE_ANON_KEY");
    },
  },
  {
    scope: "web-server",
    validate() {
      const url = env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL;
      const key =
        env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        env.SUPABASE_PUBLISHABLE_KEY;
      const mode = env.DEPLOYMENT_MODE || "saas";
      if (!url || !/^https?:\/\//.test(url)) throw new Error("Missing or invalid Supabase URL");
      if (!key) throw new Error("Missing public Supabase API key");
      if (mode !== "saas" && mode !== "private") throw new Error("DEPLOYMENT_MODE must be saas or private");
    },
  },
  {
    scope: "database",
    validate() {
      for (const name of ["DATABASE_URL", "DIRECT_URL"]) {
        const val = env[name];
        if (!val || (!val.startsWith("postgresql://") && !val.startsWith("postgres://"))) {
          throw new Error(`Missing or invalid ${name}`);
        }
      }
    },
  },
  {
    scope: "worker",
    validate() {
      const db = env.DATABASE_URL;
      const poll = Number(env.WORKER_POLL_MS ?? "5000");
      if (!db || (!db.startsWith("postgresql://") && !db.startsWith("postgres://"))) {
        throw new Error("Missing or invalid DATABASE_URL");
      }
      if (!Number.isInteger(poll) || poll < 1000) {
        throw new Error("WORKER_POLL_MS must be an integer >= 1000");
      }
    },
  },
];

let failed = 0;
for (const check of checks) {
  try {
    check.validate();
    console.log(`PASS [${check.scope}]`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL [${check.scope}]: ${err instanceof Error ? err.message : "unknown error"}`);
  }
}

console.log(`Env source: ${fs.existsSync(envFile) ? envFile : "process.env only (no external file)"}`);
process.exit(failed > 0 ? 1 : 0);
