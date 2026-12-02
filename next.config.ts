import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import type { NextConfig } from "next";

const nextConfig = (phase: string): NextConfig => {
  const isDevelopment = phase === PHASE_DEVELOPMENT_SERVER;

  return {
    distDir: isDevelopment ? ".next-dev" : ".next",
    typescript: { tsconfigPath: isDevelopment ? "tsconfig.dev.json" : "tsconfig.json" },
    reactStrictMode: true,
    poweredByHeader: false,
  };
};

export default nextConfig;
