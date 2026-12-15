import { useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import type { ReviewLine } from "@/domains/finance/components/import-review-table";
import type { categoryLabel } from "@/domains/finance/utils/category-label.util";
import type { ImportBody, ImportLine } from "@/domains/finance/types/finance-api.types";

type ReviewCategory = Parameters<typeof categoryLabel>[0];
type CategoryEdits = Record<string, ReviewCategory>;

export type ReviewOutcome = { ok: true } | { ok: false; message: string };
export type LineOutcome = { ok: true; value: ImportBody } | { ok: false; message: string };

const REVIEW_FAILURE = "Não foi possível salvar os lançamentos. Revise as linhas sinalizadas e tente de novo.";

// The review screen keeps its edits here. Nothing is written until save (FS-17, FS-27).
export function useImportReview(initial: ImportBody, token: string | null, onSaved: (importId: string) => void) {
  const [item, setItem] = useState(initial);
  const [edits, setEdits] = useState<CategoryEdits>({});
  const [message, setMessage] = useState<string | null>(null);

  function changeCategory(lineId: string, category: ReviewCategory) {
    setEdits((current) => ({ ...current, [lineId]: category }));
  }

  async function markReviewed(lineId: string) {
    const outcome = await markLineReviewed(item.id, lineId, token);
    if (!outcome.ok) {
      setMessage(outcome.message);
      return;
    }
    setItem(outcome.value);
  }

  async function confirmCounterpart(lineId: string) {
    const counterpartAccountId = item.lines.find((line) => line.id === lineId)?.counterpart_account_id ?? null;
    if (counterpartAccountId === null) return;
    const outcome = await confirmLineCounterpart(item.id, lineId, counterpartAccountId, token);
    if (!outcome.ok) {
      setMessage(outcome.message);
      return;
    }
    setItem(outcome.value);
  }

  async function save() {
    const outcome = await saveImportReview(item.id, edits, token);
    if (!outcome.ok) {
      setMessage(outcome.message);
      return;
    }
    onSaved(item.id);
  }

  return {
    lines: toReviewLines(item.lines, edits),
    message,
    changeCategory,
    markReviewed,
    confirmCounterpart,
    save,
  };
}

export function toReviewLines(lines: ImportLine[], edits: CategoryEdits): ReviewLine[] {
  return lines.map((line) => ({
    id: line.id,
    purchaseDate: line.purchase_date,
    description: line.description,
    amount: line.amount,
    flagged: line.flagged,
    reviewed: line.reviewed,
    suggestedCategory: line.suggested_category,
    category: edits[line.id] ?? line.category,
    counterpartName: line.counterpart_name,
    counterpartStatus: line.counterpart_status,
  }));
}

// Saving posts the category edits, then completes the import. This is the only write to transactions (FS-27).
// The review screen never calls the assistant or the inference route.
export async function saveImportReview(
  importId: string,
  edits: CategoryEdits,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<ReviewOutcome> {
  if (token === null) return { ok: false, message: "Entre para salvar os lançamentos." };
  const headers = { Authorization: `Bearer ${token}` };
  try {
    for (const [lineId, category] of Object.entries(edits)) {
      const response = await client.imports[":id"].lines[":lineId"].category.$put(
        { param: { id: importId, lineId }, json: { category } },
        { headers },
      );
      if (!response.ok) return { ok: false, message: REVIEW_FAILURE };
    }
    const completed = await client.imports[":id"].complete.$post({ param: { id: importId } }, { headers });
    if (!completed.ok) return { ok: false, message: REVIEW_FAILURE };
    return { ok: true };
  } catch {
    return { ok: false, message: REVIEW_FAILURE };
  }
}

// Confirming the counterpart stores the choice only. The transfer leg is posted when the import is saved (FS-27).
export async function confirmLineCounterpart(
  importId: string,
  lineId: string,
  counterpartAccountId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<LineOutcome> {
  if (token === null) return { ok: false, message: "Entre para confirmar a transferência." };
  try {
    const response = await client.imports[":id"].lines[":lineId"].counterpart.$put(
      { param: { id: importId, lineId }, json: { counterpart_account_id: counterpartAccountId } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { ok: false, message: "Não foi possível confirmar a transferência." };
    return { ok: true, value: (await response.json()) as ImportBody };
  } catch {
    return { ok: false, message: "Não foi possível confirmar a transferência." };
  }
}

// Marking a flagged line as reviewed lets the import complete. It writes no transaction.
export async function markLineReviewed(
  importId: string,
  lineId: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<LineOutcome> {
  if (token === null) return { ok: false, message: "Entre para revisar a linha." };
  try {
    const response = await client.imports[":id"].lines[":lineId"].review.$post(
      { param: { id: importId, lineId } },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) return { ok: false, message: "Não foi possível marcar a linha como revisada." };
    return { ok: true, value: (await response.json()) as ImportBody };
  } catch {
    return { ok: false, message: "Não foi possível marcar a linha como revisada." };
  }
}
