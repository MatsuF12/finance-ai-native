import { useState } from "react";
import { createApiClient } from "@/infra/api-client";
import { API_URL } from "@/shared/config/app.config";
import { bearer } from "@/domains/finance/utils/remote-read.util";
import type { EnvelopeName } from "@/domains/finance/utils/budget-envelope.util";

export interface CategoryBudgetInput {
  category: EnvelopeName;
  limit: string;
  carryoverWindowMonths: number;
  reserveMode: "automatic" | "confirmation";
}

const SAVE_FAILURE = "Não foi possível salvar o orçamento.";

export function useBudgetEditor(token: string | null) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(request: () => Promise<boolean>): Promise<boolean> {
    setPending(true);
    setMessage(null);
    const saved = await request();
    setPending(false);
    if (!saved) setMessage(SAVE_FAILURE);
    return saved;
  }

  function saveCategory(input: CategoryBudgetInput): Promise<boolean> {
    return run(() => putCategoryBudget(input, token));
  }

  function saveStartDay(startDay: number): Promise<boolean> {
    return run(() => putBudgetPeriod(startDay, token));
  }

  return { saveCategory, saveStartDay, pending, message };
}

export async function putCategoryBudget(
  input: CategoryBudgetInput,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<boolean> {
  if (token === null) return false;
  try {
    const response = await client.budget.categories[":category"].$put(
      {
        param: { category: input.category },
        json: {
          limit: input.limit,
          carryover_window_months: input.carryoverWindowMonths,
          reserve_mode: input.reserveMode,
        },
      },
      { headers: bearer(token) },
    );
    return response.ok;
  } catch {
    return false;
  }
}

export type CategoryCreateResult = "saved" | "duplicate" | "invalid" | "failed";

export async function postBudgetCategory(
  name: string,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<CategoryCreateResult> {
  if (token === null) return "failed";
  try {
    const response = await client.budget.categories.$post({ json: { name } }, { headers: bearer(token) });
    if (response.status === 201) return "saved";
    if (response.status === 409) return "duplicate";
    if (response.status === 400) return "invalid";
    return "failed";
  } catch {
    return "failed";
  }
}

export async function putBudgetPeriod(
  startDay: number,
  token: string | null,
  client = createApiClient(API_URL),
): Promise<boolean> {
  if (token === null) return false;
  try {
    const response = await client.budget.period.$put({ json: { start_day: startDay } }, { headers: bearer(token) });
    return response.ok;
  } catch {
    return false;
  }
}
