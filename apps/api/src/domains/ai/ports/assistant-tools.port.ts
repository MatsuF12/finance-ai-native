import type { Result } from "@/shared/types";

export interface StatementLine {
  purchaseDate: string;
  description: string;
  amount: string;
  flagged: boolean;
}

export interface StatementPreview {
  importId: string;
  conflict: boolean;
  lines: StatementLine[];
}

export interface StatementUpload {
  bytes: Uint8Array;
  contentType: string;
  accountId: string | null;
  cardId: string | null;
  statementPeriod: string | null;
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

export interface ExtractionTools {
  extractStatement(upload: StatementUpload): Promise<Result<StatementPreview, string>>;
  persistConfirmedImport(importId: string, idempotencyKey: string | null): Promise<Result<ConfirmedWrite, string>>;
}

export interface StagingTools {
  discardImport(importId: string): Promise<Result<null, string>>;
}

export interface QuestionTools {
  readMonthSummary(): Promise<MonthSummary>;
  readLastConfirmedWrite(): Promise<ConfirmedWrite | null>;
}

export interface AssistantTools {
  extraction: ExtractionTools;
  questions: QuestionTools;
  staging: StagingTools;
}
