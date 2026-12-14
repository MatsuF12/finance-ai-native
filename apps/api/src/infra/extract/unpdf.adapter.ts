import { extractText } from "unpdf";
import { parseStatementRows, parseStatementTotal } from "@/infra/extract/pdf-statement.parser";
import { statementRowsSchema } from "@/infra/extract/statement-row.types";
import type { ExtractSource } from "@/shared/types";

// ADR-033: PDF adapter. Text layer only, no OCR and no LLM (FS-38).
export function createUnpdfExtractSource(): ExtractSource {
  return {
    async extract(bytes) {
      const text = await readTextLayer(bytes);
      if (text === null) return { ok: false, error: "unreadable-pdf" };
      if (text.trim() === "") return { ok: false, error: "no-text-layer" };

      const rows = parseStatementRows(text);
      if (rows.length === 0) return { ok: false, error: "no-transactions" };

      // One bad line fails the whole statement. Nothing is passed on silently.
      const checked = statementRowsSchema.safeParse(rows);
      if (!checked.success) return { ok: false, error: "invalid-statement-line" };

      // The layout matched and every line parsed (ADR-033: high confidence for a recognized layout).
      return {
        ok: true,
        value: { statementTotalCents: parseStatementTotal(text), rows: checked.data, confidenceLevel: "high" },
      };
    },
  };
}

async function readTextLayer(bytes: Uint8Array): Promise<string | null> {
  try {
    // pdf.js may take over the buffer it reads, so it gets a copy. The stored original stays intact.
    const { text } = await extractText(bytes.slice(), { mergePages: true });
    return text;
  } catch {
    return null;
  }
}
