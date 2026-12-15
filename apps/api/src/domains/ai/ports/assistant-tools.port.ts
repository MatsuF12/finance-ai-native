import type { Result } from "@/shared/types";

// Money crosses this port as decimal strings. The domain keeps integer cents behind the adapter.
export interface StatementLine {
  purchaseDate: string;
  description: string;
  amount: string;
  flagged: boolean;
}

export interface StatementPreview {
  importId: string;
  lines: StatementLine[];
}

export interface StatementUpload {
  bytes: Uint8Array;
  contentType: string;
  accountId: string | null;
}

export interface ConfirmedWrite {
  importId: string;
  accountId: string | null;
  lineCount: number;
  total: string;
}

export interface MonthSummary {
  competenceMonth: string;
  monthTotal: string;
  spendLeft: string;
}

// Extraction context (FS-31): the only tools that read an upload or persist a write.
export interface ExtractionTools {
  extractStatement(upload: StatementUpload): Promise<Result<StatementPreview, string>>;
  persistConfirmedImport(importId: string): Promise<Result<ConfirmedWrite, string>>;
}

// Questions context (FS-31): read and aggregate only. No write tool is part of this type.
export interface QuestionTools {
  readMonthSummary(): Promise<MonthSummary>;
  readLastConfirmedWrite(): Promise<ConfirmedWrite | null>;
}

export interface AssistantTools {
  extraction: ExtractionTools;
  questions: QuestionTools;
}
