import { z } from "zod";
import type { QuestionTools } from "@/domains/ai/ports/assistant-tools.port";
import type { ToolCall, ToolSpec } from "@/domains/ai/ports/inference.port";
import { toModelToolSpecs, createToolRegistry, type ToolRegistry } from "@/domains/ai/tools";
import type { ToolContext } from "@/domains/ai/tools/tool.types";
import { allowedTools, enforceAllowlist, type AllowlistRequest } from "@/domains/ai/tools/allowlist";
import { MAX_SEARCH_LIMIT, searchChunks, type SearchDeps } from "@/domains/rag";

const NO_ARGUMENTS = z.strictObject({});
const MAX_QUERY_LENGTH = 500;
const MAX_COMMITMENT_DAYS = 31;
const SEARCH_DOCUMENTS_INPUT = z.strictObject({
  query: z.string().trim().min(1).max(MAX_QUERY_LENGTH),
  limit: z.number().int().min(1).max(MAX_SEARCH_LIMIT),
});
const READ_COMMITMENTS_INPUT = z
  .strictObject({
    from: z.iso.date().optional(),
    until: z.iso.date().optional(),
    days: z.number().int().min(1).max(MAX_COMMITMENT_DAYS).optional(),
  })
  .refine(
    (input) =>
      input.days !== undefined
        ? input.from === undefined && input.until === undefined
        : input.from !== undefined && input.until !== undefined && input.from <= input.until,
    { message: "use days, or from and until" },
  );

export function createQuestionRegistry(tools: QuestionTools, documents?: SearchDeps): ToolRegistry {
  const registry = createToolRegistry();
  registry.register({
    name: "read_month_summary",
    description: "Gasto total do mês de competência e quanto ainda pode ser gasto.",
    risk: "read",
    contexts: ["question"],
    inputSchema: NO_ARGUMENTS,
    execute: async () => ({ ok: true, value: await tools.readMonthSummary() }),
  });
  registry.register({
    name: "read_last_confirmed_write",
    description: "Resumo da última importação confirmada pelo usuário.",
    risk: "read",
    contexts: ["question"],
    inputSchema: NO_ARGUMENTS,
    execute: async () => ({ ok: true, value: await tools.readLastConfirmedWrite() }),
  });
  registry.register({
    name: "read_commitments",
    description:
      "Parcelas de compromissos ainda não pagos do usuário. Use days (1 a 31, a partir de hoje) ou from e until (YYYY-MM-DD, inclusivos).",
    risk: "read",
    contexts: ["question"],
    inputSchema: READ_COMMITMENTS_INPUT,
    execute: async (input, ctx) => ({
      ok: true,
      value: { commitments: await tools.readCommitments(ctx.userId, input) },
    }),
  });
  if (documents !== undefined) {
    registry.register({
      name: "search_documents",
      description: "Trechos de extratos e documentos enviados pelo usuário, com período e número da linha.",
      risk: "read",
      contexts: ["question"],
      inputSchema: SEARCH_DOCUMENTS_INPUT,
      execute: async (input, ctx) => {
        const result = await searchChunks(documents, { userId: ctx.userId }, { ...input, sources: ["document"] });
        if (!result.ok) return result;
        return {
          ok: true,
          value: { results: result.value.map((hit) => ({ documentId: hit.sourceId, excerpt: hit.text })) },
        };
      },
    });
  }
  return registry;
}

export function questionToolSpecs(registry: ToolRegistry, request: AllowlistRequest): ToolSpec[] {
  return toModelToolSpecs(allowedTools(registry, request));
}

export async function runQuestionToolCall(
  registry: ToolRegistry,
  request: AllowlistRequest,
  ctx: ToolContext,
  call: ToolCall,
): Promise<string> {
  if (registry.get(call.name) === undefined) return JSON.stringify({ error: "unknown-tool" });
  const allowed = enforceAllowlist(registry, request, call.name);
  if (!allowed.ok) return JSON.stringify({ error: allowed.error.code });
  const result = await registry.run(call.name, parseJson(call.arguments), ctx, request.context);
  return JSON.stringify(result.ok ? result.value : { error: result.error.code });
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
