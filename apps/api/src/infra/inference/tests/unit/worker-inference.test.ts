import { describe, expect, it } from "vitest";
import { createWorkerInference } from "@/infra/inference";
import { createPerf } from "@/infra/perf";

const REQUEST_ID = "3f2c9d1e-8a4b-4c6d-9e0f-1a2b3c4d5e6f";
const WORKER = { baseUrl: "https://worker.example.test", secret: "worker-secret-for-tests" };

describe("worker inference: request id and timing", () => {
  it("forwards the X-Request-ID of the traced request to the worker", async () => {
    const perf = createPerf({ enabled: true, write: () => {} });
    const sent: string[] = [];
    const worker = createWorkerInference({ ...WORKER, perf, fetchImpl: recordingFetch(sent) });

    const result = await perf.withRequest(REQUEST_ID, () => worker.generate([], undefined));

    expect(result).toEqual({ ok: true, value: { kind: "text", text: "ok" } });
    expect(sent).toEqual([REQUEST_ID]);
  });

  it("sends no request id outside a traced request", async () => {
    const perf = createPerf({ enabled: false, write: () => {} });
    const sent: string[] = [];
    const worker = createWorkerInference({ ...WORKER, perf, fetchImpl: recordingFetch(sent) });

    await worker.generate([], undefined);

    expect(sent).toEqual([""]);
  });

  it("counts the worker call in the request line, failures included", async () => {
    const lines: string[] = [];
    const perf = createPerf({ enabled: true, write: (line) => lines.push(line) });
    const worker = createWorkerInference({
      ...WORKER,
      perf,
      fetchImpl: async () => {
        throw new Error("socket-detail");
      },
    });

    const result = await perf.withRequest(REQUEST_ID, async () => {
      const outcome = await worker.generate([], undefined);
      perf.logRequest({ method: "POST", route: "/assistant/messages", status: 502, ms: 3 });
      return outcome;
    });

    expect(result).toEqual({ ok: false, error: "unavailable" });
    const line = JSON.parse(lines[0] ?? "{}") as { external: Record<string, { calls: number }> };
    expect(line.external.worker?.calls).toBe(1);
    expect(lines.join("\n")).not.toContain("socket-detail");
  });
});

function recordingFetch(sent: string[]): typeof fetch {
  return async (_input, init) => {
    sent.push(new Headers(init?.headers).get("x-request-id") ?? "");
    return new Response(JSON.stringify({ text: "ok" }), { status: 200 });
  };
}
