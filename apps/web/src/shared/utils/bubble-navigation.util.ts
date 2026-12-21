import { flushSync } from "react-dom";

const ROUTE_WAIT_TIMEOUT_MS = 1000;

export type BubbleDirection = "forward" | "back";

function waitForPath(path: string): Promise<void> {
  return new Promise((resolve) => {
    const started = performance.now();
    const check = () => {
      const timedOut = performance.now() - started > ROUTE_WAIT_TIMEOUT_MS;
      if (window.location.pathname === path || timedOut) {
        requestAnimationFrame(() => resolve());
        return;
      }
      requestAnimationFrame(check);
    };
    check();
  });
}

function placeBubble(origin: Element | null): void {
  const root = document.documentElement;
  const rect = origin?.getBoundingClientRect();
  root.style.setProperty("--vt-x", rect ? `${rect.left + rect.width / 2}px` : "50%");
  root.style.setProperty("--vt-y", rect ? `${rect.top + rect.height / 2}px` : "50%");
}

function ignoreSkippedTransition(error: unknown): void {
  if (error instanceof DOMException && error.name === "AbortError") return;
  throw error;
}

export function withBubbleTransition(origin: Element | null, path: string, navigate: () => void): void {
  placeBubble(origin);
  if (!document.startViewTransition) {
    navigate();
    return;
  }
  const transition = document.startViewTransition({
    types: ["bubble"],
    update: () => {
      navigate();
      return waitForPath(path);
    },
  });
  transition.ready.catch(ignoreSkippedTransition);
  transition.finished.catch(ignoreSkippedTransition);
}

export function toggleBubbleLayer(origin: Element | null, direction: BubbleDirection, update: () => void): void {
  placeBubble(origin);
  if (!document.startViewTransition) {
    update();
    return;
  }
  document.startViewTransition({
    types: [direction === "forward" ? "bubble" : "back"],
    update: () => flushSync(update),
  });
}
