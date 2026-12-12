import type { Env } from "@/shared";

export async function hasValidWorkerSecret(request: Request, env: Env): Promise<boolean> {
  const expected = env.WORKER_SHARED_SECRET;
  const provided = request.headers.get(SECRET_HEADER);
  if (!expected || provided === null) return false;
  const [expectedDigest, providedDigest] = await Promise.all([digest(expected), digest(provided)]);
  return equalBytes(expectedDigest, providedDigest);
}

async function digest(value: string): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(value);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}

function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  let difference = 0;
  for (let index = 0; index < a.length; index++) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

const SECRET_HEADER = "x-worker-secret";
