import { afterEach, describe, expect, it } from "vitest";
import type { ChatMessage } from "@/domains/ai";
import { createWorkerInference } from "@/infra/inference";
import { createFakeInference, type FakeInference } from "@/app/tests/support/inference.support";
import { createAccountFor, createTestApp, USER_A, type TestApp } from "@/app/tests/support/test-app.support";
import { postAssistantMessage } from "@/app/tests/support/assistant.support";

const APPLICATION_MESSAGE = "Não consegui processar sua mensagem. Entre em contato com a administração.";
const QUOTA_MESSAGE = "Limite de uso da IA atingido. Tente mais tarde.";
const TRANSIENT = { ok: false, error: "unavailable" } as const;
const OI: ChatMessage[] = [{ role: "user", content: "oi" }];

describe("FS-33: inference error handling", () => {
  let testApp: TestApp | undefined;

  afterEach(async () => {
    await testApp?.db.close();
    testApp = undefined;
  });

  async function appWith(inference: FakeInference): Promise<TestApp> {
    testApp = await createTestApp({ inference });
    return testApp;
  }

  it("FS-33 negative test: a timeout on the first call is retried before the user sees a message", async () => {
    const inference = createFakeInference([TRANSIENT]);
    const app = await appWith(inference);

    const response = await postAssistantMessage(app, USER_A, { message: "Quanto gastei?" });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ reply: "Resumo do modelo." });
    expect(inference.prompts).toHaveLength(2);
  }, 20_000);

  it("retries a second time when the second call also times out", async () => {
    const inference = createFakeInference([TRANSIENT, TRANSIENT]);
    const app = await appWith(inference);

    const response = await postAssistantMessage(app, USER_A, { message: "Quanto gastei?" });

    expect(response.status).toBe(200);
    expect(inference.prompts).toHaveLength(3);
  });

  it("after two retries, a transient failure maps to the contact-administration message", async () => {
    const inference = createFakeInference([TRANSIENT, TRANSIENT, TRANSIENT]);
    const app = await appWith(inference);

    const response = await postAssistantMessage(app, USER_A, { message: "Quanto gastei?" });

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ error: "application-failure", message: APPLICATION_MESSAGE });
    expect(inference.prompts).toHaveLength(3);
  });

  it("an exhausted quota shows the quota message and is not retried", async () => {
    const inference = createFakeInference([{ ok: false, error: "quota-exhausted" }]);
    const app = await appWith(inference);

    const response = await postAssistantMessage(app, USER_A, { message: "Quanto gastei?" });

    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({ error: "quota-exhausted", message: QUOTA_MESSAGE });
    expect(inference.prompts).toHaveLength(1);
  });

  it("a generic failure shows the contact-administration message without a retry", async () => {
    const inference = createFakeInference([{ ok: false, error: "failed" }]);
    const app = await appWith(inference);

    const response = await postAssistantMessage(app, USER_A, { message: "Quanto gastei?" });

    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ message: APPLICATION_MESSAGE });
    expect(inference.prompts).toHaveLength(1);
  });

  it("an unconfigured worker is a generic failure, with no fetch", async () => {
    let fetched = false;
    const adapter = createWorkerInference({
      baseUrl: undefined,
      secret: undefined,
      fetchImpl: async () => {
        fetched = true;
        return Response.json({ text: "x" });
      },
    });

    expect(await adapter.generate(OI)).toEqual({ ok: false, error: "failed" });
    expect(fetched).toBe(false);
  });

  it.each([
    [503, "unavailable"],
    [429, "quota-exhausted"],
    [500, "failed"],
  ])("the adapter maps HTTP %i from the worker to %s", async (status, failure) => {
    const adapter = createWorkerInference({
      baseUrl: "https://worker.test",
      secret: "s",
      fetchImpl: async () => new Response("body", { status }),
    });

    expect(await adapter.generate(OI)).toEqual({ ok: false, error: failure });
  });

  it("the adapter maps a timeout or a network error to unavailable, and sends the shared secret", async () => {
    const seen: Headers[] = [];
    const adapter = createWorkerInference({
      baseUrl: "https://worker.test",
      secret: "shared",
      timeoutMs: 5,
      fetchImpl: async (_url, init) => {
        seen.push(new Headers(init?.headers));
        throw new Error("aborted");
      },
    });

    expect(await adapter.generate(OI)).toEqual({ ok: false, error: "unavailable" });
    expect(seen[0]?.get("x-worker-secret")).toBe("shared");
  });

  it("the adapter returns the worker text on success", async () => {
    const adapter = createWorkerInference({
      baseUrl: "https://worker.test",
      secret: "shared",
      fetchImpl: async () => Response.json({ text: "pronto" }),
    });

    expect(await adapter.generate(OI)).toEqual({ ok: true, value: { kind: "text", text: "pronto" } });
  });

  it("a statement the reader cannot parse says what to check, with its own error code", async () => {
    testApp = await createTestApp({ inference: createFakeInference() });
    const accountId = await createAccountFor(testApp, USER_A);

    const response = await postAssistantMessage(testApp, USER_A, { lines: ["Saldo do dia sem lançamento"], accountId });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: "no-transactions",
      message: "Não consegui ler este extrato. Confira se é o PDF original do banco, sem senha, e envie de novo.",
    });
  });
});
