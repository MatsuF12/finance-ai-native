// The worker cron has no user, so it proves itself with the cron secret (ADR-046). The compare is constant-time.
export async function hasValidCronSecret(request: Request, expected: string | undefined): Promise<boolean> {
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

const SECRET_HEADER = "x-cron-secret";
