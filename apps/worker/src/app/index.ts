import type { Env } from "@/shared";
import { hasValidWorkerSecret } from "@/app/auth/worker-secret.middleware";
import { createInferenceProvider } from "@/app/inference/inference-provider.factory";
import { closeBudgets } from "@/app/scheduled/close-budgets.job";
import { handleInfer } from "@/app/routes/infer.route";

export default {
  async scheduled(_controller, env): Promise<void> {
    await closeBudgets(env);
  },
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/health") return Response.json({ status: "ok" });
    if (pathname === "/infer" && request.method === "POST") {
      if (!(await hasValidWorkerSecret(request, env))) {
        return Response.json({ error: "unauthorized" }, { status: 401 });
      }
      return handleInfer(request, createInferenceProvider(env));
    }
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
