export const APP_URL = "https://financial.matsuf.dev";

// Local default for development; production sets NEXT_PUBLIC_API_URL.
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;
if (configuredUrl && configuredUrl !== APP_URL) {
  throw new Error(`NEXT_PUBLIC_APP_URL must be ${APP_URL}: the canonical host is fixed.`);
}
