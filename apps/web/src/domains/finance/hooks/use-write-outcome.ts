export type WriteOutcome = { ok: true } | { ok: false; message: string };

export async function sendWrite(
  token: string | null,
  failure: string,
  request: (accessToken: string) => Promise<Response>,
): Promise<WriteOutcome> {
  if (token === null) return { ok: false, message: "Entre para salvar as alterações." };
  try {
    const response = await request(token);
    if (!response.ok) return { ok: false, message: failure };
    return { ok: true };
  } catch {
    return { ok: false, message: failure };
  }
}
