import { SignJWT } from "jose";
import { createPgliteDb, migrate } from "@/infra/db";
import { createApp, createContainer } from "@/app";

export const TEST_JWT_SECRET = "test-only-secret-with-more-than-32-characters";

export interface TokenOptions {
  secret?: string;
  audience?: string;
  expiresInSeconds?: number | null; // null omits exp
}

export async function createTestApp() {
  const db = createPgliteDb();
  await migrate(db);
  const app = createApp(createContainer({ db, jwtSecret: TEST_JWT_SECRET }));
  return { app, db };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

export function signToken(userId: string, email: string, options: TokenOptions = {}) {
  const { secret = TEST_JWT_SECRET, audience = "authenticated", expiresInSeconds = 3600 } = options;
  const now = Math.floor(Date.now() / 1000);
  const token = new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setAudience(audience)
    .setIssuedAt(now);
  if (expiresInSeconds !== null) token.setExpirationTime(now + expiresInSeconds);

  return token.sign(new TextEncoder().encode(secret));
}
