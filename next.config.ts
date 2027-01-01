import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // AGENTS.md holds a Japanese version of these rules; keep Next.js from
  // adding the English block back.
  agentRules: false,
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        // Other sites must not overlay these pages to steal clicks.
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        // Browsers ignore this over http, so localhost is not affected.
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    },
  ],
};

export default nextConfig;
