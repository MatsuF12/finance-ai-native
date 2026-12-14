export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export interface ObjectStorage {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
}
