import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // AGENTS.md holds a Japanese version of these rules; keep Next.js from
  // adding the English block back.
  agentRules: false,
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        // Other sites must not overlay these pages to steal clicks. Pages get
        // a stricter policy from src/proxy.ts instead.
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        // Browsers ignore this over http, so localhost is not affected.
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    },
  ],
};

export default nextConfig;
