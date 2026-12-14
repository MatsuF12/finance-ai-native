export const APP_URL = "https://financial.matsuf.dev";

const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;
if (configuredUrl && configuredUrl !== APP_URL) {
  throw new Error(`NEXT_PUBLIC_APP_URL must be ${APP_URL}: the canonical host is fixed.`);
}
