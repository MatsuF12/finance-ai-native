import type { NextConfig } from "next";
import { buildSecurityHeaderRules } from "./src/shared/config/security-headers.config";
import { resolveApiUrl } from "./src/shared/config/web-env.config";

const production = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return buildSecurityHeaderRules({
      apiUrl: resolveApiUrl(process.env.NEXT_PUBLIC_API_URL, process.env.NODE_ENV),
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      production,
    });
  },
};

export default nextConfig;
