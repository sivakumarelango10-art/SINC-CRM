import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const SECRET_PATTERNS = [
  { name: "Supabase secret key", regex: /sb_secret_[A-Za-z0-9_-]{16,}/ },
  { name: "Supabase live publishable key", regex: /sb_publishable_[A-Za-z0-9_-]{20,}/ },
  { name: "JWT token literal", regex: /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/ },
  { name: "Postgres URI with credentials", regex: /postgres(?:ql)?:\/\/[^:\s]+:[^@\s<]+@(?!(?:localhost|127\.0\.0\.1|postgres(?::|@)))\S+/ },
  { name: "Private key block", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];

const trackedOutput = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" });
const files = trackedOutput.split("\0").filter(Boolean);

const findings = [];
for (const file of files) {
  if (/^\.env(?!\.example$)/.test(path.basename(file))) {
    findings.push(`${file}: Tracked real env file is forbidden in Git`);
    continue;
  }
  const fullPath = path.resolve(file);
  if (!fs.existsSync(fullPath)) continue;
  const content = fs.readFileSync(fullPath, "utf8");
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(lines[i])) {
        findings.push(`${file}:${i + 1}: Matched ${pattern.name}`);
      }
    }
  }
}

if (findings.length > 0) {
  console.error("SECRET SCAN FAILED:");
  for (const item of findings) console.error(" -", item);
  process.exit(1);
}

console.log(`SECRET SCAN PASSED (${files.length} tracked files checked, 0 secrets found).`);
