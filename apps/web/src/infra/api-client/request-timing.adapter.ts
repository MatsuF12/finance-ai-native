export function trackTotalTiming(requestId: string, onTotal: (totalMs: number) => void): () => void {
  if (!ensureObserver()) return noop;
  const now = performance.now();
  pruneExpired(now);
  if (pending.size >= MAX_PENDING_REQUESTS) {
    const oldest = pending.keys().next();
    if (!oldest.done) pending.delete(oldest.value);
  }
  pending.set(requestId, { expiresAt: now + TOTAL_TIMING_TTL_MS, onTotal });
  return () => {
    pending.delete(requestId);
  };
}

let observer: PerformanceObserver | undefined;

function ensureObserver(): boolean {
  if (observer) return true;
  if (typeof PerformanceObserver !== "function") return false;
  if (!PerformanceObserver.supportedEntryTypes?.includes("resource")) return false;
  try {
    observer = new PerformanceObserver(onResourceEntries);
    observer.observe({ type: "resource" });
    return true;
  } catch {
    observer = undefined;
    return false;
  }
}

function onResourceEntries(list: PerformanceObserverEntryList): void {
  pruneExpired(performance.now());
  for (const entry of list.getEntries()) {
    const timing = entry as PerformanceResourceTiming;
    if (timing.initiatorType !== "fetch" || timing.responseEnd <= timing.startTime) continue;
    for (const item of timing.serverTiming ?? []) {
      if (item.name !== "rid") continue;
      const waiting = pending.get(item.description);
      if (!waiting) continue;
      pending.delete(item.description);
      waiting.onTotal(Math.round(timing.responseEnd - timing.startTime));
    }
  }
}

function pruneExpired(now: number): void {
  for (const [requestId, waiting] of pending) {
    if (now >= waiting.expiresAt) pending.delete(requestId);
  }
}

const noop = (): void => undefined;

interface PendingTiming {
  expiresAt: number;
  onTotal: (totalMs: number) => void;
}

const pending = new Map<string, PendingTiming>();
const TOTAL_TIMING_TTL_MS = 90_000;
const MAX_PENDING_REQUESTS = 100;
