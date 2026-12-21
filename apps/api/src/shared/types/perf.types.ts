export type PerfLabel = "db" | "budget" | "dashboard" | "chat" | "worker" | "storage" | "jwks";

export interface RequestSummary {
  method: string;
  route: string;
  status: number;
  ms: number;
}

export interface Perf {
  readonly enabled: boolean;
  withRequest<T>(requestId: string, work: () => Promise<T>): Promise<T>;
  requestId(): string | undefined;
  measure<T>(label: PerfLabel, work: () => Promise<T>): Promise<T>;
  logRequest(summary: RequestSummary): void;
}
