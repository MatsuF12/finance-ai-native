import { describe, expect, it } from "vitest";
import worker from "@/app";
import { createEnv } from "@/app/tests/support/fakes.support";

describe("worker health", () => {
  it("GET /health returns 200 with status ok", async () => {
    const response = await worker.fetch(
      new Request("https://worker.test/health"),
      createEnv({ ENVIRONMENT: "development" }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});
