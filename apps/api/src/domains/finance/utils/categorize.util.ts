import type { CategoryName } from "@/domains/finance/types/category.types";

export function suggestCategory(description: string): CategoryName | null {
  const rule = CATEGORY_RULES.find(({ pattern }) => pattern.test(description));
  return rule?.category ?? null;
}

const CATEGORY_RULES: readonly { category: CategoryName; pattern: RegExp }[] = [
  { category: "food", pattern: /\b(padaria|restaurante|supermercado|mercado|ifood|lanchonete)\b/i },
  { category: "transport", pattern: /\b(uber|posto|combustivel|estacionamento|metro)\b/i },
  { category: "housing", pattern: /\b(aluguel|condominio|enel|sabesp|internet)\b/i },
];
