import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import {
  batchConfirmBodySchema,
  categoryBodySchema,
  conflictBodySchema,
  counterpartBodySchema,
  formatCentsToDecimal,
  idempotencyKeySchema,
  importIdParamSchema,
  importLineParamSchema,
  MAX_PDF_UPLOAD_BYTES,
  originalFilenameSchema,
  uploadFormSchema,
  type CreateImportError,
  type PdfImport,
  type PdfImportLine,
  type PdfImportRecord,
} from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";
import { requireUserRateLimit } from "@/app/middleware/user-rate-limit.middleware";

export function createImportsRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtKeys: container.jwtKeys, jwtIssuer: container.jwtIssuer, users: container.users }))
    .post(
      "/",
      requireUserRateLimit(container.importLimiter, "imports"),
      zValidator("form", uploadFormSchema),
      async (c) => {
        const { file, account_id, card_id, statement_period } = c.req.valid("form");
        const filename = originalFilenameSchema.safeParse(file.name);
        if (!filename.success) return c.json({ error: "invalid-filename" }, 400);
        const bytes = new Uint8Array(await file.arrayBuffer());
        const result = await container.pdfImports.create(c.get("userId"), {
          contentType: file.type,
          bytes,
          accountId: account_id,
          cardId: card_id ?? null,
          statementPeriod: statement_period ?? null,
          originalFilename: filename.data,
        });
        if (!result.ok) return c.json(createErrorBody(result.error), CREATE_ERROR_STATUS[result.error]);
        return c.json(presentImport(result.value), 201);
      },
    )
    .get("/", async (c) => {
      const includeHidden = c.req.query("include_hidden") === "true";
      const records = await container.pdfImports.list(c.get("userId"), { includeHidden });
      return c.json(records.map(presentImportSummary));
    })
    .patch("/:id/hide", zValidator("param", importIdParamSchema), async (c) => {
      const result = await container.pdfImports.hide(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json(presentImport(result.value));
    })
    .delete("/:id", zValidator("param", importIdParamSchema), async (c) => {
      const result = await container.pdfImports.remove(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) {
        if (result.error === "confirmed-import") {
          return c.json({ error: result.error, message: REMOVE_CONFIRMED_MESSAGE }, 409);
        }
        return c.json({ error: result.error }, 404);
      }
      return c.json({ deleted: true });
    })
    .get("/:id", zValidator("param", importIdParamSchema), async (c) => {
      const result = await container.pdfImports.getById(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: result.error }, 404);
      return c.json(presentImport(result.value));
    })
    .post("/:id/lines/:lineId/review", zValidator("param", importLineParamSchema), async (c) => {
      const { id, lineId } = c.req.valid("param");
      const result = await container.pdfImports.markLineReviewed(c.get("userId"), id, lineId);
      if (!result.ok) return c.json({ error: result.error }, result.error === "invalid-status" ? 409 : 404);
      return c.json(presentImport(result.value));
    })
    .put(
      "/:id/lines/:lineId/category",
      zValidator("param", importLineParamSchema),
      zValidator("json", categoryBodySchema),
      async (c) => {
        const { id, lineId } = c.req.valid("param");
        const { category } = c.req.valid("json");
        const result = await container.pdfImports.setLineCategory(c.get("userId"), id, lineId, category);
        if (!result.ok) return c.json({ error: result.error }, result.error === "invalid-status" ? 409 : 404);
        return c.json(presentImport(result.value));
      },
    )
    .put(
      "/:id/lines/:lineId/counterpart",
      zValidator("param", importLineParamSchema),
      zValidator("json", counterpartBodySchema),
      async (c) => {
        const { id, lineId } = c.req.valid("param");
        const { counterpart_account_id } = c.req.valid("json");
        const result = await container.pdfImports.confirmCounterpart(
          c.get("userId"),
          id,
          lineId,
          counterpart_account_id,
        );
        if (!result.ok) return c.json({ error: result.error }, result.error === "invalid-status" ? 409 : 404);
        return c.json(presentImport(result.value));
      },
    )
    .post("/:id/extract", zValidator("param", importIdParamSchema), async (c) => {
      const userId = c.get("userId");
      const id = c.req.valid("param").id;
      const result = await container.pdfImports.extractStaged(userId, id);
      if (result.ok) return c.json(presentImport(result.value));
      if (result.error === "import-not-found") return c.json({ error: result.error }, 404);
      if (result.error === "invalid-status") return c.json({ error: result.error }, 409);
      const failed = await container.pdfImports.getById(userId, id);
      const message = failed.ok ? failed.value.failureMessage : null;
      return c.json({ error: "extraction-failed", failure_code: result.error, message }, 422);
    })
    .post("/:id/complete", zValidator("param", importIdParamSchema), async (c) => {
      const userId = c.get("userId");
      const key = idempotencyKeyOf(c.req.header(IDEMPOTENCY_HEADER));
      if (key === "invalid") return c.json({ error: "invalid-idempotency-key" }, 400);
      const result = await container.pdfImports.complete(userId, c.req.valid("param").id, key);
      if (!result.ok) return c.json({ error: result.error }, result.error === "import-not-found" ? 404 : 409);
      await container.transfers.runFallback(userId);
      return c.json(presentImport(result.value));
    })
    .post("/:id/discard", zValidator("param", importIdParamSchema), async (c) => {
      const result = await container.pdfImports.discard(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: result.error }, result.error === "import-not-found" ? 404 : 409);
      return c.json(presentImport(result.value));
    })
    .post(
      "/:id/conflict",
      zValidator("param", importIdParamSchema),
      zValidator("json", conflictBodySchema),
      async (c) => {
        const { resolution } = c.req.valid("json");
        const result = await container.pdfImports.resolveConflict(c.get("userId"), c.req.valid("param").id, resolution);
        if (!result.ok) return c.json({ error: result.error }, result.error === "import-not-found" ? 404 : 409);
        return c.json(presentImport(result.value));
      },
    )
    .post("/batch/confirm", zValidator("json", batchConfirmBodySchema), async (c) => {
      const userId = c.get("userId");
      const result = await container.pdfImports.confirmBatch(userId, c.req.valid("json").import_ids);
      if (!result.ok) return c.json({ error: result.error }, 404);
      if (result.value.some((entry) => entry.import.status === "failed")) {
        return c.json(
          {
            error: "extraction-failed",
            results: result.value.map((entry) => ({
              id: entry.import.id,
              status: entry.import.status,
              failure_code: entry.import.failureCode,
              message: entry.import.failureMessage,
            })),
          },
          422,
        );
      }
      return c.json(result.value.map((entry) => presentImport(entry.import)));
    });
}

const IDEMPOTENCY_HEADER = "Idempotency-Key";

const REMOVE_CONFIRMED_MESSAGE =
  "Importação confirmada não pode ser excluída. Oculte a importação para tirá-la da lista.";

function idempotencyKeyOf(header: string | undefined): string | null | "invalid" {
  if (header === undefined) return null;
  return idempotencyKeySchema.safeParse(header).success ? header : "invalid";
}

function presentImportSummary(item: PdfImportRecord) {
  return {
    id: item.id,
    account_id: item.accountId,
    card_id: item.cardId,
    period_start: item.periodStart,
    period_end: item.periodEnd,
    original_filename: item.originalFilename,
    byte_size: item.byteSize,
    content_type: item.contentType,
    status: item.status,
    failure_code: item.failureCode,
    failure_message: item.failureMessage,
    created_at: item.createdAt.toISOString(),
  };
}

function presentImport(item: PdfImport) {
  return {
    ...presentImportSummary(item),
    statement_total: item.statementTotalCents === null ? null : formatCentsToDecimal(item.statementTotalCents),
    lines: item.lines.map(presentLine),
  };
}

function presentLine(line: PdfImportLine) {
  return {
    id: line.id,
    line_position: line.linePosition,
    purchase_date: line.purchaseDate,
    description: line.description,
    amount: formatCentsToDecimal(line.amountCents),
    flagged: line.flagged,
    reviewed: line.reviewed,
    suggested_category: line.suggestedCategory,
    category: line.category,
    counterpart_account_id: line.counterpartAccountId,
    counterpart_name: line.counterpartName,
    counterpart_status: line.counterpartStatus,
  };
}

function createErrorBody(error: CreateImportError) {
  return { error, message: CREATE_ERROR_MESSAGES[error] };
}

const CREATE_ERROR_STATUS: Record<CreateImportError, ContentfulStatusCode> = {
  "unsupported-modality": 415,
  "file-too-large": 413,
  "account-not-found": 404,
  "account-required": 422,
  "card-not-found": 404,
  "card-account-mismatch": 422,
  "invalid-statement-cycle": 422,
  "duplicate-import": 409,
  "storage-failed": 503,
  "invalid-pdf": 400,
};

const CREATE_ERROR_MESSAGES: Record<CreateImportError, string> = {
  "unsupported-modality": "Só PDF é aceito na importação.",
  "file-too-large": `O arquivo passa do limite de ${MAX_PDF_UPLOAD_BYTES / (1024 * 1024)} MB.`,
  "account-not-found": "Conta não encontrada.",
  "account-required": "Escolha a conta do cartão antes de enviar a fatura.",
  "card-not-found": "Cartão não encontrado.",
  "card-account-mismatch": "Este cartão está vinculado a outra conta.",
  "invalid-statement-cycle": "O ciclo informado não é um ciclo válido deste cartão.",
  "duplicate-import": "Este PDF já foi importado.",
  "storage-failed": "Não foi possível guardar o arquivo. Tente de novo.",
  "invalid-pdf": "O arquivo não é um PDF válido.",
};
