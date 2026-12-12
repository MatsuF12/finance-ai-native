import { inferRequestSchema, type InferenceProvider } from "@/domains/ai";

export async function handleInfer(request: Request, provider: InferenceProvider): Promise<Response> {
  const parsed = inferRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400 });
  return Response.json(await provider.generate(parsed.data));
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
