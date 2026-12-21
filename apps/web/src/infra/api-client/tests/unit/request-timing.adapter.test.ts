import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeObserver, resourceEntry } from "@/infra/api-client/tests/support/fake-performance-observer.support";

let clock = 0;

async function loadAdapter() {
  vi.resetModules();
  return import("@/infra/api-client/request-timing.adapter");
}

beforeEach(() => {
  clock = 0;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("trackTotalTiming", () => {
  it("delivers a total for a call that ends within 90 seconds", async () => {
    const observer = installFakeObserver();
    const { trackTotalTiming } = await loadAdapter();
    const onTotal = vi.fn<(totalMs: number) => void>();
    trackTotalTiming("id-within", onTotal);

    clock = 89_000;
    observer.instances[0]?.emit([resourceEntry("id-within", { startTime: 0, responseEnd: 1_234 })]);

    expect(onTotal).toHaveBeenCalledTimes(1);
    expect(onTotal).toHaveBeenCalledWith(1_234);
  });

  it("drops a call whose entry arrives after the 90-second TTL", async () => {
    const observer = installFakeObserver();
    const { trackTotalTiming } = await loadAdapter();
    const onTotal = vi.fn<(totalMs: number) => void>();
    trackTotalTiming("id-late", onTotal);

    clock = 90_000;
    observer.instances[0]?.emit([resourceEntry("id-late", { startTime: 0, responseEnd: 100 })]);

    expect(onTotal).not.toHaveBeenCalled();
  });

  it("keeps at most 100 pending calls and drops the oldest beyond that", async () => {
    const observer = installFakeObserver();
    const { trackTotalTiming } = await loadAdapter();
    const oldest = vi.fn<(totalMs: number) => void>();
    const newest = vi.fn<(totalMs: number) => void>();
    trackTotalTiming("id-0", oldest);
    for (let index = 1; index <= 100; index += 1) trackTotalTiming(`id-${index}`, vi.fn());
    trackTotalTiming("id-101", newest);

    observer.instances[0]?.emit([
      resourceEntry("id-0", { startTime: 0, responseEnd: 5 }),
      resourceEntry("id-101", { startTime: 0, responseEnd: 6 }),
    ]);

    expect(oldest).not.toHaveBeenCalled();
    expect(newest).toHaveBeenCalledTimes(1);
    expect(newest).toHaveBeenCalledWith(6);
  });

  it("stops delivering once the returned cancel function runs", async () => {
    const observer = installFakeObserver();
    const { trackTotalTiming } = await loadAdapter();
    const onTotal = vi.fn<(totalMs: number) => void>();
    const cancel = trackTotalTiming("id-cancel", onTotal);

    cancel();
    observer.instances[0]?.emit([resourceEntry("id-cancel", { startTime: 0, responseEnd: 9 })]);

    expect(onTotal).not.toHaveBeenCalled();
  });

  it("creates a single observer for many calls", async () => {
    const observer = installFakeObserver();
    const { trackTotalTiming } = await loadAdapter();

    trackTotalTiming("a", vi.fn());
    trackTotalTiming("b", vi.fn());
    trackTotalTiming("c", vi.fn());

    expect(observer.instances).toHaveLength(1);
    expect(observer.instances[0]?.observe).toHaveBeenCalledExactlyOnceWith({ type: "resource" });
  });

  it("falls back to no total, without throwing, when the observer refuses the resource type", async () => {
    vi.stubGlobal(
      "PerformanceObserver",
      class {
        static supportedEntryTypes = ["resource"];
        observe(): void {
          throw new TypeError("unsupported");
        }
      },
    );
    const { trackTotalTiming } = await loadAdapter();
    const onTotal = vi.fn<(totalMs: number) => void>();

    const cancel = trackTotalTiming("id-refused", onTotal);

    expect(() => cancel()).not.toThrow();
    expect(onTotal).not.toHaveBeenCalled();
  });

  it("does nothing when PerformanceObserver is missing", async () => {
    vi.stubGlobal("PerformanceObserver", undefined);
    const { trackTotalTiming } = await loadAdapter();
    const onTotal = vi.fn<(totalMs: number) => void>();

    trackTotalTiming("id-none", onTotal);

    expect(onTotal).not.toHaveBeenCalled();
  });
});
