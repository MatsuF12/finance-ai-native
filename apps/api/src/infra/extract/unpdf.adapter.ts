import { extractText } from "unpdf";
import { parseStatementRows, parseStatementTotal } from "@/infra/extract/pdf-statement.parser";
import { statementRowsSchema } from "@/infra/extract/statement-row.types";
import type { ExtractSource } from "@/shared/types";

export function createUnpdfExtractSource(): ExtractSource {
  return {
    async extract(bytes) {
      const text = await readTextLayer(bytes);
      if (text === null) return { ok: false, error: "unreadable-pdf" };
      if (text.trim() === "") return { ok: false, error: "no-text-layer" };

      const rows = parseStatementRows(text);
      if (rows.length === 0) return { ok: false, error: "no-transactions" };

      const checked = statementRowsSchema.safeParse(rows);
      if (!checked.success) return { ok: false, error: "invalid-statement-line" };

      return {
        ok: true,
        value: { statementTotalCents: parseStatementTotal(text), rows: checked.data, confidenceLevel: "high" },
      };
    },
  };
}

async function readTextLayer(bytes: Uint8Array): Promise<string | null> {
  try {
    const { text } = await extractText(bytes.slice(), { mergePages: true });
    return text;
  } catch {
    return null;
  }
}
