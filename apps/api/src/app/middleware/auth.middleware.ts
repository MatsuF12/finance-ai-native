import type { Context, MiddlewareHandler } from "hono";
import { jwtVerify, type JWTVerifyGetKey } from "jose";
import { userIdentitySchema, type UserIdentity, type UserRepository } from "@/domains/auth";

export interface AuthEnv {
  Variables: { userId: string };
}

interface AuthDeps {
  jwtKeys: JWTVerifyGetKey;
  jwtIssuer: string;
  users: UserRepository;
}

export function createRequireAuth({ jwtKeys, jwtIssuer, users }: AuthDeps): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const token = extractBearerToken(c.req.header("Authorization"));
    if (token === null) return unauthorized(c);

    const identity = await verifyIdentity(token, jwtKeys, jwtIssuer);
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

async function verifyIdentity(token: string, keys: JWTVerifyGetKey, issuer: string): Promise<UserIdentity | null> {
  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: JWT_ALGORITHMS,
      audience: JWT_AUDIENCE,
      issuer,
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

const JWT_ALGORITHMS = ["ES256", "RS256"];
const JWT_AUDIENCE = "authenticated";
const REQUIRED_CLAIM = "exp";
