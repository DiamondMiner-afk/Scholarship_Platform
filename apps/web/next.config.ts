import path from "node:path";
import type { NextConfig } from "next";

const root = path.join(__dirname, "..", "..");

const nextConfig: NextConfig = {
  transpilePackages: ["@sw/catalog", "@sw/domain", "@sw/eligibility", "@sw/recommendation", "@sw/resume", "@sw/scores"],
  serverExternalPackages: ["unpdf"],
  turbopack: { root },
  outputFileTracingRoot: root,
  poweredByHeader: false,
};

export default nextConfig;
