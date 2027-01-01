import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // AGENTS.md holds a Japanese version of these rules; keep Next.js from
  // adding the English block back.
  agentRules: false,
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
