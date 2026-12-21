export interface RepeatTracker {
  record(key: string, now: number): number;
}

export function createRepeatTracker(): RepeatTracker {
  const windows = new Map<string, RepeatWindow>();
  return {
    record(key, now) {
      const current = windows.get(key);
      if (current && now - current.startedAt < REPEAT_WINDOW_MS) {
        current.count += 1;
        return current.count;
      }
      windows.delete(key);
      windows.set(key, { startedAt: now, count: 1 });
      evictOldWindows(windows, now);
      return 1;
    },
  };
}

export function normalizeRoute(url: string): string {
  const segments = pathSegmentsOf(url);
  if (segments === null) return "/:unparsed";
  return `/${segments.map((segment) => (KNOWN_SEGMENTS.has(segment) ? segment : ":param")).join("/")}`;
}

export function withRequestId(input: RequestInfo | URL, init: RequestInit | undefined, requestId: string): RequestInit {
  const base = init?.headers ?? (input instanceof Request ? input.headers : undefined);
  const headers = new Headers(base);
  headers.set("X-Request-ID", requestId);
  return { ...init, headers };
}

export function newRequestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function evictOldWindows(windows: Map<string, RepeatWindow>, now: number): void {
  for (const [key, window] of windows) {
    if (now - window.startedAt >= REPEAT_WINDOW_MS) windows.delete(key);
  }
  for (const key of windows.keys()) {
    if (windows.size <= MAX_TRACKED_KEYS) break;
    windows.delete(key);
  }
}

function pathSegmentsOf(url: string): string[] | null {
  try {
    return new URL(url).pathname.split("/").filter((segment) => segment.length > 0);
  } catch {
    return null;
  }
}

interface RepeatWindow {
  startedAt: number;
  count: number;
}

const KNOWN_SEGMENTS = new Set([
  "accounts",
  "assistant",
  "batch",
  "budget",
  "categories",
  "cards",
  "commitments",
  "complete",
  "confirm",
  "conflict",
  "dashboard",
  "discard",
  "health",
  "imports",
  "installments",
  "lines",
  "messages",
  "movements",
  "overview",
  "pairing",
  "payment",
  "period",
  "projection",
  "reserve",
  "review",
  "statements",
  "summaries",
  "transactions",
  "transfers",
]);

const REPEAT_WINDOW_MS = 5_000;
const MAX_TRACKED_KEYS = 50;
