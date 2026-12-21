import { describe, expect, it } from "vitest";
import { createPerf } from "@/infra/perf/perf.adapter";

const REQUEST_A = "3f2c9d1e-8a4b-4c6d-9e0f-1a2b3c4d5e6f";
const REQUEST_B = "0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8";

interface Tally {
  calls: number;
  ms: number;
}

interface Line {
  event: string;
  requestId: string;
  method: string;
  route: string;
  status: number;
  ms: number;
  db: Tally;
  services: Record<string, Tally>;
  external: Record<string, Tally>;
}

describe("perf adapter: one isolated scope per request", () => {
  it("writes nothing and only runs the work when disabled", async () => {
    const lines: string[] = [];
    const perf = createPerf({ enabled: false, write: (line) => lines.push(line) });

    const value = await perf.withRequest(REQUEST_A, async () => {
      expect(perf.requestId()).toBeUndefined();
      const inner = await perf.measure("db", async () => 7);
      perf.logRequest({ method: "GET", route: "/x", status: 200, ms: 1 });
      return inner;
    });

    expect(value).toBe(7);
    expect(lines).toEqual([]);
  });

  it("tallies nothing and writes nothing outside a request scope", async () => {
    const lines: string[] = [];
    const perf = createPerf({ enabled: true, write: (line) => lines.push(line) });

    await perf.measure("db", () => wait(1));
    perf.logRequest({ method: "GET", route: "/x", status: 200, ms: 1 });

    expect(perf.requestId()).toBeUndefined();
    expect(lines).toEqual([]);
  });

  it("keeps concurrent requests apart across awaits", async () => {
    const lines: string[] = [];
    const perf = createPerf({ enabled: true, write: (line) => lines.push(line) });
    const seen: string[] = [];

    await Promise.all([
      perf.withRequest(REQUEST_A, async () => {
        await perf.measure("db", () => wait(5));
        await perf.measure("db", () => wait(5));
        seen.push(String(perf.requestId()));
        perf.logRequest({ method: "GET", route: "/a", status: 200, ms: 1 });
      }),
      perf.withRequest(REQUEST_B, async () => {
        await perf.measure("db", () => wait(1));
        await perf.measure("budget", () => wait(1));
        seen.push(String(perf.requestId()));
        perf.logRequest({ method: "GET", route: "/b", status: 200, ms: 1 });
      }),
    ]);

    const a = findLine(lines, REQUEST_A);
    const b = findLine(lines, REQUEST_B);
    expect(a.db.calls).toBe(2);
    expect(a.services).toEqual({});
    expect(b.db.calls).toBe(1);
    expect(b.services).toEqual({ budget: { calls: 1, ms: expect.any(Number) } });
    expect(seen.sort()).toEqual([REQUEST_A, REQUEST_B].sort());
  });

  it("keeps the tally of a failed call on its request and leaves the next one clean", async () => {
    const lines: string[] = [];
    const perf = createPerf({ enabled: true, write: (line) => lines.push(line) });

    await perf.withRequest(REQUEST_A, async () => {
      try {
        await perf.measure("worker", async () => {
          throw new Error("secret-detail");
        });
      } catch {}
      perf.logRequest({ method: "POST", route: "/assistant/messages", status: 500, ms: 2 });
    });
    await perf.withRequest(REQUEST_B, async () => {
      perf.logRequest({ method: "GET", route: "/dashboard", status: 200, ms: 1 });
    });

    expect(findLine(lines, REQUEST_A).external).toEqual({ worker: { calls: 1, ms: expect.any(Number) } });
    expect(findLine(lines, REQUEST_B).external).toEqual({});
    expect(lines.join("\n")).not.toContain("secret-detail");
  });

  it("writes only fixed fields and rounds durations", async () => {
    const lines: string[] = [];
    const perf = createPerf({ enabled: true, write: (line) => lines.push(line) });

    await perf.withRequest(REQUEST_A, async () => {
      await perf.measure("storage", () => wait(1));
      perf.logRequest({ method: "PUT", route: "/budget/categories/:category", status: 200, ms: 12.345 });
    });

    const line = findLine(lines, REQUEST_A);
    expect(Object.keys(line).sort()).toEqual(
      ["db", "event", "external", "method", "ms", "requestId", "route", "services", "status"].sort(),
    );
    expect(line).toMatchObject({ event: "request", method: "PUT", route: "/budget/categories/:category", ms: 12.3 });
    expect(Object.keys(line.external)).toEqual(["storage"]);
  });
});

function findLine(lines: string[], requestId: string): Line {
  const line = lines.map((text) => JSON.parse(text) as Line).find((parsed) => parsed.requestId === requestId);
  if (line === undefined) throw new Error(`no line for ${requestId}`);
  return line;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
