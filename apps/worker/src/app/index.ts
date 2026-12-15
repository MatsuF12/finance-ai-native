import type { Env } from "@/shared";
import { hasValidWorkerSecret } from "@/app/auth/worker-secret.middleware";
import { createInferenceProvider } from "@/app/inference/inference-provider.factory";
import { closeBudgets } from "@/app/scheduled/close-budgets.job";
import { generateSummaries } from "@/app/scheduled/summary.job";
import { handleInfer } from "@/app/routes/infer.route";

export default {
  // One daily cron (wrangler.jsonc). The budget close runs first, so the summary reads the closed figures.
  // A failed job is logged and does not stop the next one.
  async scheduled(_controller, env): Promise<void> {
    for (const job of [closeBudgets, generateSummaries]) {
      try {
        await job(env);
      } catch (error) {
        console.error(error);
      }
    }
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
