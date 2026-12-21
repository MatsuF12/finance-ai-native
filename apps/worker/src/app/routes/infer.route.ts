import { QuotaExhaustedError, inferRequestSchema, type InferenceProvider } from "@/domains/ai";

export async function handleInfer(request: Request, provider: InferenceProvider): Promise<Response> {
  const parsed = inferRequestSchema.safeParse(await readJson(request));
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

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
