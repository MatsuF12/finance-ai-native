import type { Env } from "@/shared";
import type { OllamaCallObserver } from "@/infra";
import { hasValidWorkerSecret } from "@/app/auth/worker-secret.middleware";
import { createInferenceProvider } from "@/app/inference/inference-provider.factory";
import { closeBudgets } from "@/app/scheduled/close-budgets.job";
import { generateSummaries } from "@/app/scheduled/summary.job";
import { handleInfer, handleInferStream } from "@/app/routes/infer.route";
import {
  isPerfLogEnabled,
  logPerf,
  normalizeMethod,
  normalizeRoute,
  REQUEST_ID_HEADER,
  resolveRequestId,
  responseErrorCode,
  type PerfContext,
  type SafeErrorCode,
} from "@/app/perf/perf-log.util";

export default {
  async scheduled(_controller, env): Promise<void> {
    for (const job of CRON_JOBS) {
      try {
        const report = await job.run(env);
        console.log(JSON.stringify({ message: "cron job finished", job: job.name, report }));
      } catch (error) {
        console.error(JSON.stringify({ message: "cron job failed", job: job.name, error: errorMessage(error) }));
      }
    }
  },
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!isPerfLogEnabled(env)) return routeRequest(request, env);
    return withPerfLog(request, env);
  },
} satisfies ExportedHandler<Env>;

async function withPerfLog(request: Request, env: Env): Promise<Response> {
  const started = performance.now();
  const perf: PerfContext = { requestId: resolveRequestId(request.headers.get(REQUEST_ID_HEADER)) };
  let status = 500;
  let error: SafeErrorCode | undefined;
  try {
    const response = await routeRequest(request, env, perf);
    response.headers.set(REQUEST_ID_HEADER, perf.requestId);
    status = response.status;
    error = await responseErrorCode(response);
    return response;
  } finally {
    logPerf({
      request_id: perf.requestId,
      method: normalizeMethod(request.method),
      route: normalizeRoute(new URL(request.url).pathname),
      status,
      duration_ms: Math.round(performance.now() - started),
      error,
      ollama: perf.ollama,
    });
  }
}

async function routeRequest(request: Request, env: Env, perf?: PerfContext): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === "/health") return Response.json({ status: "ok" });
  if (pathname === "/infer" && request.method === "POST") {
    if (!(await hasValidWorkerSecret(request, env))) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
    return inferWithConfiguredProvider(request, env, handleInfer, perf);
  }
  if (pathname === "/infer/stream" && request.method === "POST") {
    if (!(await hasValidWorkerSecret(request, env))) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
    return inferWithConfiguredProvider(request, env, handleInferStream, perf);
  }
  return new Response("Not found", { status: 404 });
}

async function inferWithConfiguredProvider(
  request: Request,
  env: Env,
  handle: typeof handleInfer,
  perf?: PerfContext,
): Promise<Response> {
  try {
    return await handle(request, createInferenceProvider(env, ollamaObserver(perf)));
  } catch {
    console.error(JSON.stringify({ message: "inference misconfigured", error_code: "inference_setup_failed" }));
    return Response.json({ error: "internal_error" }, { status: 500 });
  }
}

function ollamaObserver(perf: PerfContext | undefined): OllamaCallObserver | undefined {
  if (perf === undefined) return undefined;
  return (call) => {
    perf.ollama = call;
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "unknown error";
}

const CRON_JOBS = [
  { name: "budget close", run: closeBudgets },
  { name: "summary generation", run: generateSummaries },
] as const;
