import { QuotaExhaustedError, inferRequestSchema, type InferenceProvider } from "@/domains/ai";

export async function handleInfer(request: Request, provider: InferenceProvider): Promise<Response> {
  const body = await readBody(request);
  if (body === "too-large") return Response.json({ error: "payload_too_large" }, { status: 413 });
  const parsed = inferRequestSchema.safeParse(parseJson(body));
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400 });
  try {
    return Response.json(await provider.generate(parsed.data));
  } catch (error) {
    if (error instanceof QuotaExhaustedError) return Response.json({ error: "quota_exhausted" }, { status: 429 });
    if (isUpstreamUnavailable(error)) return Response.json({ error: "unavailable" }, { status: 503 });
    return Response.json({ error: "internal_error" }, { status: 500 });
  }
}

function isUpstreamUnavailable(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("name" in error && (error.name === "TimeoutError" || error.name === "AbortError")) return true;
  return "status" in error && error.status === 503;
}

async function readBody(request: Request): Promise<string | "too-large"> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      return "too-large";
    }
    text += decoder.decode(value, { stream: true });
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const MAX_BODY_BYTES = 256 * 1024;
