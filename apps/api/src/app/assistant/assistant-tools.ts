import {
  formatCentsToDecimal,
  type DashboardService,
  type Installment,
  type InstallmentRepository,
  type PdfImport,
  type PdfImportService,
  type TransferService,
} from "@/domains/finance";
import { addDays } from "@/domains/finance/utils/date.util";
import { budgetMonthOf } from "@/domains/finance/utils/budget-period.util";
import type { BudgetService } from "@/domains/finance/services/budget.service";
import type {
  AssistantTools,
  CommitmentItem,
  CommitmentsInput,
  ConfirmedWrite,
  StatementPreview,
} from "@/domains/ai";
import type { Clock } from "@/shared/types";

interface AssistantToolDeps {
  pdfImports: PdfImportService;
  transfers: TransferService;
  dashboard: DashboardService;
  budgets: BudgetService;
  installmentsFor: (userId: string) => InstallmentRepository;
  clock: Clock;
}

export function createAssistantTools(deps: AssistantToolDeps): (userId: string) => AssistantTools {
  return (userId) => ({
    extraction: {
      async extractStatement({ bytes, contentType, accountId, cardId, statementPeriod }) {
        const created = await deps.pdfImports.create(userId, {
          bytes,
          contentType,
          accountId,
          cardId,
          statementPeriod,
          originalFilename: null,
        });
        if (!created.ok) return created;
        if (created.value.status === "conflict") return { ok: true, value: toPreview(created.value) };
        const extracted = await deps.pdfImports.extractStaged(userId, created.value.id);
        if (!extracted.ok) return extracted;
        return { ok: true, value: toPreview(extracted.value) };
      },
      async persistConfirmedImport(importId, idempotencyKey) {
        const result = await deps.pdfImports.complete(userId, importId, idempotencyKey);
        if (!result.ok) return result;
        await deps.transfers.runFallback(userId);
        return { ok: true, value: toConfirmedWrite(result.value) };
      },
    },
    staging: {
      async discardImport(importId) {
        const result = await deps.pdfImports.discard(userId, importId);
        if (!result.ok) return result;
        return { ok: true, value: null };
      },
    },
    questions: {
      async readMonthSummary() {
        const budget = await deps.budgets.get(userId);
        const competenceMonth = budgetMonthOf(deps.clock.today(), budget.startDay);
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
      async readCommitments(ownerId, input) {
        const window = commitmentWindowOf(input, deps.clock.today());
        const rows = await deps.installmentsFor(ownerId).listCommitments({
          from: window.from,
          until: addDays(window.until, 1),
        });
        return rows.map(toCommitmentItem);
      },
    },
  });
}

function commitmentWindowOf(input: CommitmentsInput, today: string): { from: string; until: string } {
  if (input.days !== undefined) return { from: today, until: addDays(today, input.days - 1) };
  if (input.from === undefined || input.until === undefined) {
    throw new Error("commitments window needs days, or from and until");
  }
  return { from: input.from, until: input.until };
}

function toCommitmentItem(item: Installment): CommitmentItem {
  return {
    description: item.description,
    number: item.number,
    count: item.count,
    amount: formatCentsToDecimal(item.amountCents),
    plannedDate: item.plannedDate,
  };
}

function toPreview(item: PdfImport): StatementPreview {
  return {
    importId: item.id,
    conflict: item.status === "conflict",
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
