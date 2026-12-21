import { describe, expect, it } from "vitest";
import { handleInfer } from "@/app/routes/infer.route";
import { inferRequestSchema } from "@/domains/ai";

const PROVIDER = {
  generate: async () => ({ text: "ok" }),
};

function post(body: string): Request {
  return new Request("https://worker.test/infer", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

describe("infer request", () => {
  it("answers 413 when the body exceeds 256 KB", async () => {
    const padding = "a".repeat(256 * 1024);
    const body = JSON.stringify({ messages: [{ role: "user", content: padding }] });

    const response = await handleInfer(post(body), PROVIDER);

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "payload_too_large" });
  });

  it("still answers a normal body", async () => {
    const body = JSON.stringify({ messages: [{ role: "user", content: "Quanto gastei?" }] });

    const response = await handleInfer(post(body), PROVIDER);

    expect(response.status).toBe(200);
  });

  it("accepts a system message ahead of the user message", () => {
    const parsed = inferRequestSchema.safeParse({
      messages: [
        { role: "system", content: "Responda em português." },
        { role: "user", content: "Quanto gastei?" },
      ],
    });

    expect(parsed.success).toBe(true);
  });
});
