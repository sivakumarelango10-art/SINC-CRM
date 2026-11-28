import type { NextConfig } from "next";

function buildContentSecurityPolicy(): string {
  const isProd = process.env.NODE_ENV === "production";
  const connectSources = new Set<string>(["'self'", "https://*.supabase.co", "wss://*.supabase.co"]);

  const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  if (rawSupabaseUrl) {
    try {
      const parsed = new URL(rawSupabaseUrl);
      connectSources.add(parsed.origin);
      connectSources.add(`${parsed.protocol === "https:" ? "wss:" : "ws:"}//${parsed.host}`);
    } catch {
      // Invalid URLs fail startup validation separately.
    }
  }

  if (!isProd) {
    connectSources.add("http://127.0.0.1:*");
    connectSources.add("http://localhost:*");
    connectSources.add("ws://127.0.0.1:*");
    connectSources.add("ws://localhost:*");
  }

  const scriptDirectives = ["'self'", "'unsafe-inline'"];
  if (!isProd) {
    scriptDirectives.push("'unsafe-eval'");
  }

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    `script-src ${scriptDirectives.join(" ")}`,
    `connect-src ${[...connectSources].join(" ")}`,
  ];

  if (isProd) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    const securityHeaders = [
      { key: "Content-Security-Policy", value: buildContentSecurityPolicy() },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-DNS-Prefetch-Control", value: "off" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];

    if (process.env.NODE_ENV === "production") {
      securityHeaders.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }

    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
