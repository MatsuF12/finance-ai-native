import {
  formatCentsToDecimal,
  firstOfMonth,
  type DashboardService,
  type PdfImport,
  type PdfImportService,
  type TransferService,
} from "@/domains/finance";
import type { AssistantTools, ConfirmedWrite, StatementPreview } from "@/domains/ai";
import type { Clock } from "@/shared/types";

interface AssistantToolDeps {
  pdfImports: PdfImportService;
  transfers: TransferService;
  dashboard: DashboardService;
  clock: Clock;
}

// Tools are built per user, so every call is tenant-scoped by construction (FS-20).
export function createAssistantTools(deps: AssistantToolDeps): (userId: string) => AssistantTools {
  return (userId) => ({
    extraction: {
      async extractStatement({ bytes, contentType, accountId }) {
        // The chat shows the summary before the user confirms, so it extracts right after staging (FS-26).
        const created = await deps.pdfImports.create(userId, {
          bytes,
          contentType,
          accountId,
          originalFilename: null,
        });
        if (!created.ok) return created;
        const extracted = await deps.pdfImports.extractStaged(userId, created.value.id);
        if (!extracted.ok) return extracted;
        return { ok: true, value: toPreview(extracted.value) };
      },
      async persistConfirmedImport(importId) {
        const result = await deps.pdfImports.complete(userId, importId);
        if (!result.ok) return result;
        // Same pairing pass as the UI import route (FS-47).
        await deps.transfers.runFallback(userId);
        return { ok: true, value: toConfirmedWrite(result.value) };
      },
    },
    questions: {
      async readMonthSummary() {
        const competenceMonth = firstOfMonth(deps.clock.today());
        const dashboard = await deps.dashboard.build(userId, competenceMonth);
        return {
          competenceMonth,
          monthTotal: formatCentsToDecimal(dashboard.monthTotalCents),
          spendLeft: formatCentsToDecimal(dashboard.spendLeftCents),
        };
      },
      async readLastConfirmedWrite() {
        const found = await deps.pdfImports.latestConfirmed(userId);
        return found === null ? null : toConfirmedWrite(found);
      },
    },
  });
}

function toPreview(item: PdfImport): StatementPreview {
  return {
    importId: item.id,
    lines: item.lines.map((line) => ({
      purchaseDate: line.purchaseDate,
      description: line.description,
      amount: formatCentsToDecimal(line.amountCents),
      flagged: line.flagged,
    })),
  };
}

function toConfirmedWrite(item: PdfImport): ConfirmedWrite {
  const totalCents = item.lines.reduce((sum, line) => sum + line.amountCents, 0);
  return {
    importId: item.id,
    accountId: item.accountId,
    lineCount: item.lines.length,
    total: formatCentsToDecimal(totalCents),
  };
}
