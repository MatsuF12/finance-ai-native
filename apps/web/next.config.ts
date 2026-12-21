import type { NextConfig } from "next";
import { buildSecurityHeaderRules } from "./src/shared/config/security-headers.config";

const production = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return buildSecurityHeaderRules({ production });
  },
};

export default nextConfig;
