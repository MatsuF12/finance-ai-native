import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import {
  categoryBodySchema,
  formatCentsToDecimal,
  importIdParamSchema,
  importLineParamSchema,
  MAX_PDF_UPLOAD_BYTES,
  uploadFormSchema,
  type CreateImportError,
  type PdfImport,
  type PdfImportLine,
} from "@/domains/finance";
import type { Container } from "@/app/container";
import { createRequireAuth, type AuthEnv } from "@/app/middleware/auth.middleware";

export function createImportsRoute(container: Container) {
  return new Hono<AuthEnv>()
    .use(createRequireAuth({ jwtSecret: container.jwtSecret, users: container.users }))
    .post("/", zValidator("form", uploadFormSchema), async (c) => {
      const { file } = c.req.valid("form");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result = await container.pdfImports.create(c.get("userId"), { contentType: file.type, bytes });
      if (!result.ok) return c.json(createErrorBody(result.error), CREATE_ERROR_STATUS[result.error]);
      return c.json(presentImport(result.value), 201);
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
    .post("/:id/complete", zValidator("param", importIdParamSchema), async (c) => {
      const result = await container.pdfImports.complete(c.get("userId"), c.req.valid("param").id);
      if (!result.ok) return c.json({ error: result.error }, result.error === "import-not-found" ? 404 : 409);
      return c.json(presentImport(result.value));
    });
}

function presentImport(item: PdfImport) {
  return {
    id: item.id,
    status: item.status,
    statement_total: item.statementTotalCents === null ? null : formatCentsToDecimal(item.statementTotalCents),
    created_at: item.createdAt.toISOString(),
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
  };
}

function createErrorBody(error: CreateImportError) {
  return { error, message: CREATE_ERROR_MESSAGES[error] };
}

const CREATE_ERROR_STATUS: Record<CreateImportError, ContentfulStatusCode> = {
  "unsupported-modality": 415,
  "file-too-large": 413,
  "duplicate-import": 409,
  "storage-failed": 503,
  "unreadable-pdf": 422,
  "no-text-layer": 422,
  "no-transactions": 422,
  "invalid-statement-line": 422,
};

const CREATE_ERROR_MESSAGES: Record<CreateImportError, string> = {
  "unsupported-modality": "Só PDF é aceito na importação.",
  "file-too-large": `O arquivo passa do limite de ${MAX_PDF_UPLOAD_BYTES / (1024 * 1024)} MB.`,
  "duplicate-import": "Este PDF já foi importado.",
  "storage-failed": "Não foi possível guardar o arquivo. Tente de novo.",
  "unreadable-pdf": "Não foi possível ler o arquivo como PDF.",
  "no-text-layer": "PDF sem texto extraível, provavelmente escaneado. OCR não existe no MVP.",
  "no-transactions": "Nenhuma linha de lançamento foi encontrada no PDF.",
  "invalid-statement-line": "Uma linha do extrato tem data ou valor inválido.",
};
