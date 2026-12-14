export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export interface ObjectStorage {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
}

export interface ExtractedRow {
  purchaseDate: string;
  description: string;
  amountCents: number;
}

export type ConfidenceLevel = "high" | "reduced" | "undefined";

export interface ExtractedStatement {
  statementTotalCents: number | null;
  rows: ExtractedRow[];
  confidenceLevel: ConfidenceLevel;
}

export type ExtractError = "unreadable-pdf" | "no-text-layer" | "no-transactions" | "invalid-statement-line";

// One adapter per format (ADR-033). Only PDF is implemented; CSV is specified and not built.
export interface ExtractSource {
  extract(bytes: Uint8Array): Promise<Result<ExtractedStatement, ExtractError>>;
}

// Injected so date rules (budget window end, pace) are testable with a fixed day.
export interface Clock {
  today(): string;
}
