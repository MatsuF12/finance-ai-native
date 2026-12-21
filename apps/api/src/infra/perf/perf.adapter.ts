import { AsyncLocalStorage } from "node:async_hooks";
import type { Perf, PerfLabel, RequestSummary } from "@/shared/types";

export interface PerfOptions {
  enabled: boolean;
  write?: (line: string) => void;
}

export function createPerf({ enabled, write = writeLine }: PerfOptions): Perf {
  const scopes = new AsyncLocalStorage<Scope>();

  return {
    enabled,
    withRequest<T>(requestId: string, work: () => Promise<T>): Promise<T> {
      if (!enabled) return work();
      return scopes.run({ requestId, tallies: new Map() }, work);
    },
    requestId: () => scopes.getStore()?.requestId,
    measure: <T>(label: PerfLabel, work: () => Promise<T>): Promise<T> => measureIn(scopes.getStore(), label, work),
    logRequest(summary: RequestSummary): void {
      const scope = scopes.getStore();
      if (!enabled || scope === undefined) return;
      write(JSON.stringify(toLine(scope, summary)));
    },
  };
}

interface Tally {
  calls: number;
  ms: number;
}

interface Scope {
  requestId: string;
  tallies: Map<PerfLabel, Tally>;
}

interface RequestLine {
  event: "request";
  requestId: string;
  method: string;
  route: string;
  status: number;
  ms: number;
  db: Tally;
  services: Record<string, Tally>;
  external: Record<string, Tally>;
}

async function measureIn<T>(scope: Scope | undefined, label: PerfLabel, work: () => Promise<T>): Promise<T> {
  if (scope === undefined) return work();
  const startedAt = performance.now();
  try {
    return await work();
  } finally {
    const tally = scope.tallies.get(label) ?? { calls: 0, ms: 0 };
    tally.calls += 1;
    tally.ms += performance.now() - startedAt;
    scope.tallies.set(label, tally);
  }
}

function toLine(scope: Scope, summary: RequestSummary): RequestLine {
  return {
    event: "request",
    requestId: scope.requestId,
    method: summary.method,
    route: summary.route,
    status: summary.status,
    ms: round(summary.ms),
    db: tallyOf(scope, "db"),
    services: tallyGroup(scope, SERVICE_LABELS),
    external: tallyGroup(scope, EXTERNAL_LABELS),
  };
}

function tallyOf(scope: Scope, label: PerfLabel): Tally {
  const tally = scope.tallies.get(label) ?? { calls: 0, ms: 0 };
  return { calls: tally.calls, ms: round(tally.ms) };
}

function tallyGroup(scope: Scope, labels: readonly PerfLabel[]): Record<string, Tally> {
  const present = labels.filter((label) => scope.tallies.has(label));
  return Object.fromEntries(present.map((label) => [label, tallyOf(scope, label)]));
}

function round(ms: number): number {
  return Math.round(ms * 10) / 10;
}

function writeLine(line: string): void {
  console.log(line);
}

const SERVICE_LABELS: readonly PerfLabel[] = ["budget", "dashboard", "chat"];
const EXTERNAL_LABELS: readonly PerfLabel[] = ["worker", "storage", "jwks"];
