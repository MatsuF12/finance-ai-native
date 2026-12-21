import type { RemoteState } from "@/shared/types";

export async function readRemote<T>(
  token: string | null,
  failure: string,
  request: (accessToken: string) => Promise<Response>,
): Promise<RemoteState<T>> {
  if (token === null) return { status: "unauthenticated" };
  try {
    const response = await request(token);
    if (!response.ok) return { status: "error", message: failure };
    return { status: "ready", data: (await response.json()) as T };
  } catch {
    return { status: "error", message: failure };
  }
}

export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}
