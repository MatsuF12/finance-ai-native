import { QuotaExhaustedError, inferRequestSchema, type InferenceProvider } from "@/domains/ai";

type ErrorCode = "quota_exhausted" | "unavailable" | "internal_error";

const ERROR_STATUS: Record<ErrorCode, number> = { quota_exhausted: 429, unavailable: 503, internal_error: 500 };

export async function handleInfer(request: Request, provider: InferenceProvider): Promise<Response> {
  const body = await readBody(request);
  if (body === "too-large") return Response.json({ error: "payload_too_large" }, { status: 413 });
  const parsed = inferRequestSchema.safeParse(parseJson(body));
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400 });
  try {
    return Response.json(await provider.generate(parsed.data));
  } catch (error) {
    const code = errorCodeOf(error);
    return Response.json({ error: code }, { status: ERROR_STATUS[code] });
  }
}

// NDJSON: `{"delta"}` lines as the model writes, then `{"output"}` or `{"error"}` once.
export async function handleInferStream(request: Request, provider: InferenceProvider): Promise<Response> {
  const body = await readBody(request);
  if (body === "too-large") return Response.json({ error: "payload_too_large" }, { status: 413 });
  const parsed = inferRequestSchema.safeParse(parseJson(body));
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400 });
  const { readable, writable } = new TransformStream<Uint8Array>();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  const write = (line: object) => writer.write(encoder.encode(`${JSON.stringify(line)}\n`)).catch(() => undefined);
  void (async () => {
    let emitted = false;
    try {
      const output = await provider.generate(parsed.data, {
        signal: request.signal,
        onDelta: (delta) => {
          emitted = true;
          void write({ delta });
        },
      });
      if (!emitted && "text" in output && output.text !== "") await write({ delta: output.text });
      await write({ output });
    } catch (error) {
      await write({ error: errorCodeOf(error) });
    } finally {
      await writer.close().catch(() => undefined);
    }
  })();
  return new Response(readable, { headers: { "content-type": "application/x-ndjson" } });
}

function errorCodeOf(error: unknown): ErrorCode {
  if (error instanceof QuotaExhaustedError) return "quota_exhausted";
  if (isUpstreamUnavailable(error)) return "unavailable";
  return "internal_error";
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
