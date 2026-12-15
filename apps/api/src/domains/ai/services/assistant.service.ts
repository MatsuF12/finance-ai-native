import type {
  AssistantTools,
  ConfirmedWrite,
  MonthSummary,
  QuestionTools,
  StatementPreview,
  StatementUpload,
} from "@/domains/ai/ports/assistant-tools.port";
import type {
  ChatMessage,
  InferenceFailure,
  InferencePort,
  InferenceReply,
  ToolSpec,
} from "@/domains/ai/ports/inference.port";
import { QUESTION_TOOL_SPECS, runQuestionToolCall } from "@/domains/ai/services/question-tool-calls";
import { sanitizeExtractedText } from "@/domains/ai/utils/sanitize-extracted-text.util";
import type { Result } from "@/shared/types";

export type AssistantError =
  | { code: "quota-exhausted" }
  | { code: "application-failure" }
  | { code: "account-not-found" }
  | { code: "statement-rejected"; reason: string };

export interface AssistantInput {
  message: string;
  statement: StatementUpload | null;
}

export interface AssistantReply {
  reply: string;
  importId: string | null;
}

export interface AssistantService {
  ask(userId: string, input: AssistantInput): Promise<Result<AssistantReply, AssistantError>>;
  // The user's confirmation is the only path to a persisted write (FS-26).
  confirm(userId: string, importId: string): Promise<Result<ConfirmedWrite, string>>;
}

interface AssistantServiceDeps {
  inference: InferencePort;
  toolsFor: (userId: string) => AssistantTools;
}

// FS-33: a timeout or 503 is retried twice before the user sees anything.
export const MAX_INFERENCE_RETRIES = 2;
// FS-19: the model may call read tools this many times before it must answer in text.
export const MAX_TOOL_ROUNDS = 3;

export function createAssistantService({ inference, toolsFor }: AssistantServiceDeps): AssistantService {
  return {
    async ask(userId, input) {
      const tools = toolsFor(userId);
      if (input.statement === null) return answerQuestion(tools.questions, inference, input.message);
      return summarizeStatement(tools.extraction, inference, input.statement);
    },
    async confirm(userId, importId) {
      return toolsFor(userId).extraction.persistConfirmedImport(importId);
    },
  };
}

// Extraction context: a PDF with intent to register. It stages the import and asks for a summary. Nothing is persisted.
// The model gets no tools here: persisting stays with the user's confirmation (FS-26).
async function summarizeStatement(
  tools: AssistantTools["extraction"],
  inference: InferencePort,
  statement: StatementUpload,
): Promise<Result<AssistantReply, AssistantError>> {
  const staged = await tools.extractStatement(statement);
  if (!staged.ok && staged.error === "account-not-found") return { ok: false, error: { code: "account-not-found" } };
  if (!staged.ok) return { ok: false, error: { code: "statement-rejected", reason: staged.error } };
  const generated = await generateWithRetry(inference, [
    { role: "user", content: buildExtractionPrompt(staged.value) },
  ]);
  if (!generated.ok) return { ok: false, error: failureOf(generated.error) };
  if (generated.value.kind !== "text") return { ok: false, error: { code: "application-failure" } };
  return { ok: true, value: { reply: generated.value.text, importId: staged.value.importId } };
}

// Questions context: plain text. It sees aggregates and the last confirmed write. The model may read through
// the read tools and gets their results back until it answers in text (FS-19, FS-31).
async function answerQuestion(
  tools: QuestionTools,
  inference: InferencePort,
  message: string,
): Promise<Result<AssistantReply, AssistantError>> {
  const [month, lastWrite] = await Promise.all([tools.readMonthSummary(), tools.readLastConfirmedWrite()]);
  const messages: ChatMessage[] = [{ role: "user", content: buildQuestionPrompt(message, month, lastWrite) }];
  for (let round = 0; ; round++) {
    const generated = await generateWithRetry(inference, messages, QUESTION_TOOL_SPECS);
    if (!generated.ok) return { ok: false, error: failureOf(generated.error) };
    if (generated.value.kind === "text") return { ok: true, value: { reply: generated.value.text, importId: null } };
    if (round === MAX_TOOL_ROUNDS) return { ok: false, error: { code: "application-failure" } };
    messages.push({ role: "assistant", toolCalls: generated.value.toolCalls });
    for (const call of generated.value.toolCalls) {
      messages.push({
        role: "tool",
        toolCallId: call.id,
        name: call.name,
        content: await runQuestionToolCall(tools, call),
      });
    }
  }
}

async function generateWithRetry(
  inference: InferencePort,
  messages: ChatMessage[],
  tools?: ToolSpec[],
): Promise<Result<InferenceReply, InferenceFailure>> {
  let result = await inference.generate(messages, tools);
  for (let retry = 0; retry < MAX_INFERENCE_RETRIES && isTransient(result); retry++) {
    result = await inference.generate(messages, tools);
  }
  return result;
}

function isTransient(result: Result<InferenceReply, InferenceFailure>): boolean {
  return !result.ok && result.error === "unavailable";
}

function failureOf(failure: InferenceFailure): AssistantError {
  if (failure === "quota-exhausted") return { code: "quota-exhausted" };
  return { code: "application-failure" };
}

// Extracted text reaches the model only through the sanitizer (FS-32).
function buildExtractionPrompt(preview: StatementPreview): string {
  const rows = preview.lines.map((line) => {
    const description = sanitizeExtractedText(line.description).text;
    const review = line.flagged ? " | revisar" : "";
    return `${line.purchaseDate} | ${description} | ${line.amount}${review}`;
  });
  return [EXTRACTION_INSTRUCTION, ...rows].join("\n");
}

function buildQuestionPrompt(message: string, month: MonthSummary, lastWrite: ConfirmedWrite | null): string {
  const lastImport =
    lastWrite === null
      ? "Nenhuma importação confirmada."
      : `Última importação confirmada: ${lastWrite.lineCount} linhas, total ${lastWrite.total}.`;
  return [
    QUESTION_INSTRUCTION,
    `Mês ${month.competenceMonth}: gasto total ${month.monthTotal}, quanto posso gastar ${month.spendLeft}.`,
    lastImport,
    `Pergunta: ${message}`,
  ].join("\n");
}

const EXTRACTION_INSTRUCTION =
  "Resuma em português os lançamentos abaixo para confirmação do usuário. Não altere valores nem datas.";
const QUESTION_INSTRUCTION = "Responda em português, com base apenas nos dados abaixo.";
