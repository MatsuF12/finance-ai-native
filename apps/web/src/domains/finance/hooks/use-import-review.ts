import { useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { CounterpartStatus, ReviewLine } from "@/domains/finance/components/import-review-table";
import type { CategoryName } from "@/domains/finance/utils/category-label.util";
import type { ImportBody, ImportLine } from "@/domains/finance/types/finance-api.types";

export type ReviewOutcome = { ok: true } | { ok: false; message: string };

type CounterpartDecision = "accepted" | "rejected";

export interface ReviewEdits {
  categories: Record<string, CategoryName>;
  reviewed: string[];
  decisions: Record<string, CounterpartDecision>;
}

const EMPTY_EDITS: ReviewEdits = { categories: {}, reviewed: [], decisions: {} };
const REVIEW_FAILURE = "Não foi possível concluir a importação. Revise as linhas sinalizadas e tente de novo.";

export function useImportReview(
  item: ImportBody,
  token: string | null,
  onSaved: (importId: string) => void,
  onFailed: () => void,
) {
  const [edits, setEdits] = useState<ReviewEdits>(EMPTY_EDITS);
  const [message, setMessage] = useState<string | null>(null);
  const [concluding, setConcluding] = useState(false);

  const lines = toReviewLines(item.lines, edits);
  const pendingCount = lines.filter((line) => line.flagged && !line.reviewed).length;

  function changeCategory(lineId: string, category: CategoryName) {
    setEdits((current) => ({ ...current, categories: { ...current.categories, [lineId]: category } }));
  }

  function markReviewed(lineId: string) {
    setEdits((current) => ({ ...current, reviewed: [...current.reviewed, lineId] }));
  }

  function acceptCounterpart(lineId: string) {
    setDecision(lineId, "accepted");
  }

  function rejectCounterpart(lineId: string) {
    setDecision(lineId, "rejected");
  }

  function setDecision(lineId: string, decision: CounterpartDecision) {
    setEdits((current) => ({ ...current, decisions: { ...current.decisions, [lineId]: decision } }));
  }

  async function conclude() {
    if (pendingCount > 0 || concluding) return;
    setConcluding(true);
    const outcome = await concludeImport(item, edits, token);
    setConcluding(false);
    if (!outcome.ok) {
      setMessage(outcome.message);
      onFailed();
      return;
    }
    onSaved(item.id);
  }

  return {
    lines,
    message,
    pendingCount,
    concluding,
    changeCategory,
    markReviewed,
    acceptCounterpart,
    rejectCounterpart,
    conclude,
  };
}

export function toReviewLines(lines: ImportLine[], edits: ReviewEdits): ReviewLine[] {
  return lines.map((line) => ({
    id: line.id,
    purchaseDate: line.purchase_date,
    description: line.description,
    amount: line.amount,
    flagged: line.flagged,
    reviewed: line.reviewed || edits.reviewed.includes(line.id),
    suggestedCategory: line.suggested_category,
    category: edits.categories[line.id] ?? line.category,
    counterpartName: line.counterpart_name,
    counterpartStatus: counterpartStatusOf(line, edits.decisions[line.id]),
  }));
}

export async function concludeImport(
  item: ImportBody,
  edits: ReviewEdits,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<ReviewOutcome> {
  if (token === null) return { ok: false, message: "Entre para concluir a importação." };
  const headers = { Authorization: `Bearer ${token}` };
  try {
    for (const lineId of reviewsToPost(item.lines, edits)) {
      const response = await client.imports[":id"].lines[":lineId"].review.$post(
        { param: { id: item.id, lineId } },
        { headers },
      );
      if (!response.ok) return { ok: false, message: REVIEW_FAILURE };
    }
    for (const counterpart of counterpartsToConfirm(item.lines, edits)) {
      const response = await client.imports[":id"].lines[":lineId"].counterpart.$put(
        {
          param: { id: item.id, lineId: counterpart.lineId },
          json: { counterpart_account_id: counterpart.accountId },
        },
        { headers },
      );
      if (!response.ok) return { ok: false, message: REVIEW_FAILURE };
    }
    for (const [lineId, category] of Object.entries(edits.categories)) {
      const response = await client.imports[":id"].lines[":lineId"].category.$put(
        { param: { id: item.id, lineId }, json: { category } },
        { headers },
      );
      if (!response.ok) return { ok: false, message: REVIEW_FAILURE };
    }
    const idempotent = { ...headers, "Idempotency-Key": crypto.randomUUID() };
    const completed = await client.imports[":id"].complete.$post({ param: { id: item.id } }, { headers: idempotent });
    if (!completed.ok) return { ok: false, message: REVIEW_FAILURE };
    return { ok: true };
  } catch {
    return { ok: false, message: REVIEW_FAILURE };
  }
}

function counterpartStatusOf(line: ImportLine, decision: CounterpartDecision | undefined): CounterpartStatus {
  if (line.counterpart_status === "confirmed" || decision === "accepted") return "confirmed";
  if (decision === "rejected") return "rejected";
  return line.counterpart_status;
}

function reviewsToPost(lines: ImportLine[], edits: ReviewEdits): string[] {
  return lines
    .filter((line) => line.flagged && !line.reviewed && edits.reviewed.includes(line.id))
    .map((line) => line.id);
}

function counterpartsToConfirm(lines: ImportLine[], edits: ReviewEdits): { lineId: string; accountId: string }[] {
  return lines.flatMap((line) => {
    const accountId = line.counterpart_account_id;
    const accepted = edits.decisions[line.id] === "accepted";
    if (!accepted || accountId === null || line.counterpart_status === "confirmed") return [];
    return [{ lineId: line.id, accountId }];
  });
}
