import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  env: { NEXT_PUBLIC_CLERK_TELEMETRY_DISABLED: "1" },
  webpack(compiler: { cache?: unknown }, { dev }) {
    // Release builds run from clean checkouts, where serializing the cache adds work.
    compiler.cache = dev ? { type: "memory" } : false;
    return compiler;
  },
};

export default config;
