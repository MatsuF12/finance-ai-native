import type { InferRequest } from "@/domains/ai";
import type { Env, WorkersAiBinding, WorkersAiInput } from "@/shared";

export interface AiCall {
  model: string;
  input: WorkersAiInput;
}

export interface FakeAi extends WorkersAiBinding {
  calls: AiCall[];
}

export interface FakeFetchCall {
  url: string;
  body: unknown;
}

export const TEST_WORKER_SECRET = "test-worker-secret";

const DEFAULT_AI_OUTPUT = { choices: [{ message: { content: "ok" } }] };

export function createFakeAi(output: unknown = DEFAULT_AI_OUTPUT): FakeAi {
  const calls: AiCall[] = [];
  return {
    calls,
    async run(model, input) {
      calls.push({ model, input });
      return output;
    },
  };
}

export function createQuotaExhaustedAi(): WorkersAiBinding {
  return {
    async run() {
      throw quotaError();
    },
  };
}

export function createQuotaOnceAi(): WorkersAiBinding {
  let exhausted = true;
  return {
    async run() {
      if (exhausted) {
        exhausted = false;
        throw quotaError();
      }
      return DEFAULT_AI_OUTPUT;
    },
  };
}

export function promptBody(prompt: string): InferRequest {
  return { messages: [{ role: "user", content: prompt }] };
}

export function createFakeFetch(body: unknown = { message: { content: "ok" } }) {
  const calls: FakeFetchCall[] = [];
  const fakeFetch = async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body)) as unknown });
    return Response.json(body);
  };
  return { calls, fakeFetch };
}

export function createEnv(overrides: Partial<Env> = {}): Env {
  return { AI: createFakeAi(), ...overrides };
}

function quotaError(): Error {
  return Object.assign(new Error("you have used up your daily free allocation"), {
    code: 3036,
  });
}
