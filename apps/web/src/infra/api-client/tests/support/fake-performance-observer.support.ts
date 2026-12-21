import { vi } from "vitest";

export interface FakeResourceEntry {
  name: string;
  initiatorType: string;
  startTime: number;
  responseEnd: number;
  serverTiming: { name: string; description: string; duration: number }[];
}

export function installFakeObserver(supportedEntryTypes: string[] = ["resource"]) {
  const instances: FakeObserver[] = [];

  class FakeObserver {
    static supportedEntryTypes = supportedEntryTypes;
    readonly observe = vi.fn<(options: { type: string }) => void>();
    readonly disconnect = vi.fn<() => void>();

    constructor(private readonly callback: (list: { getEntries: () => unknown[] }) => void) {
      instances.push(this);
    }

    emit(entries: FakeResourceEntry[]): void {
      this.callback({ getEntries: () => entries });
    }
  }

  vi.stubGlobal("PerformanceObserver", FakeObserver);
  return { instances };
}

export function resourceEntry(
  requestId: string,
  timing: { startTime: number; responseEnd: number },
  name = "http://api.test/accounts",
): FakeResourceEntry {
  return {
    name,
    initiatorType: "fetch",
    startTime: timing.startTime,
    responseEnd: timing.responseEnd,
    serverTiming: [{ name: "rid", description: requestId, duration: 0 }],
  };
}
