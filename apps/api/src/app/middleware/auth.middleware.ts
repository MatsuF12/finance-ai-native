import type { Context, MiddlewareHandler } from "hono";
import { jwtVerify } from "jose";
import { userIdentitySchema, type UserIdentity, type UserRepository } from "@/domains/auth";

export interface AuthEnv {
  Variables: { userId: string };
}

interface AuthDeps {
  jwtSecret: string;
  users: UserRepository;
}

export function createRequireAuth({ jwtSecret, users }: AuthDeps): MiddlewareHandler<AuthEnv> {
  const key = new TextEncoder().encode(jwtSecret);

  return async (c, next) => {
    const token = extractBearerToken(c.req.header("Authorization"));
    if (token === null) return unauthorized(c);

    const identity = await verifyIdentity(token, key);
    if (identity === null) return unauthorized(c);

    await users.upsert(identity);
    c.set("userId", identity.id);
    await next();
  };
}

function extractBearerToken(header: string | undefined): string | null {
  const match = /^Bearer (\S+)$/.exec(header ?? "");
  return match?.[1] ?? null;
}

async function verifyIdentity(token: string, key: Uint8Array): Promise<UserIdentity | null> {
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: [JWT_ALGORITHM],
      audience: JWT_AUDIENCE,
      requiredClaims: [REQUIRED_CLAIM],
    });
    const identity = userIdentitySchema.safeParse({
      id: payload.sub,
      email: payload.email,
    });
    return identity.success ? identity.data : null;
  } catch {
    return null;
  }
}

function unauthorized(c: Context<AuthEnv>) {
  return c.json({ error: "unauthorized" }, 401);
}

// Supabase signs access tokens with HS256 and sets aud to "authenticated".
// If Supabase asymmetric signing keys (ES256/RS256) are enabled, verify against JWKS, not this secret.
const JWT_ALGORITHM = "HS256";
const JWT_AUDIENCE = "authenticated";
const REQUIRED_CLAIM = "exp";
