import { extractText } from "unpdf";
import { PAGE_BREAK, readStatement } from "@/infra/extract/pdf-statement.parser";
import { statementRowsSchema } from "@/infra/extract/statement-row.types";
import type { ExtractSource } from "@/shared/types";

export function createUnpdfExtractSource(): ExtractSource {
  return {
    async extract(bytes) {
      const text = await readTextLayer(bytes);
      if (text === null) return { ok: false, error: "unreadable-pdf" };
      if (text.trim() === "") return { ok: false, error: "no-text-layer" };

      const reading = readStatement(text);
      if (!reading.ok) {
        console.error(JSON.stringify({ message: "statement extraction rejected", reason: reading.error }));
        return { ok: false, error: reading.error };
      }

      const checked = statementRowsSchema.safeParse(reading.rows);
      if (!checked.success) return { ok: false, error: "invalid-statement-line" };

      return {
        ok: true,
        value: { statementTotalCents: reading.statementTotalCents, rows: checked.data, confidenceLevel: "high" },
      };
    },
  };
}

async function readTextLayer(bytes: Uint8Array): Promise<string | null> {
  try {
    const { text } = await extractText(bytes.slice(), { mergePages: false });
    return (Array.isArray(text) ? text : [text]).join(PAGE_BREAK);
  } catch {
    return null;
  }
}
