export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export interface ObjectStorage {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  delete(key: string): Promise<void>;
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

export type ExtractError =
  | "unreadable-pdf"
  | "no-text-layer"
  | "no-transactions"
  | "invalid-statement-line"
  | "conferencia-divergente"
  | "sinal-indeterminado";

export interface ExtractSource {
  extract(bytes: Uint8Array): Promise<Result<ExtractedStatement, ExtractError>>;
}

export interface Clock {
  today(): string;
}

export type { Perf, PerfLabel, RequestSummary } from "@/shared/types/perf.types";
