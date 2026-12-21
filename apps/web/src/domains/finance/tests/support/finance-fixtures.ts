import type {
  AccountItem,
  BudgetCategory,
  DashboardBody,
  DashboardCategory,
  TransactionItem,
} from "@/domains/finance/types/finance-api.types";

export function transactionOf(overrides: Partial<TransactionItem> = {}): TransactionItem {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    type: "normal",
    origin: "MANUAL",
    confidence_level: "high",
    description: "Mercado",
    merchant: "Mercado Central",
    amount: "-100.00",
    purchase_date: "2026-12-10",
    competence_month: "2026-12-01",
    statement_period: null,
    account_id: "acc-1",
    card_id: null,
    category: null,
    location: null,
    tags: [],
    created_at: "2026-12-10T12:00:00.000Z",
    updated_at: "2026-12-10T12:00:00.000Z",
    ...overrides,
  };
}

export function accountOf(overrides: Partial<AccountItem> = {}): AccountItem {
  return {
    id: "acc-1",
    name: "Nubank",
    institution: "Nubank",
    type: "checking_account",
    anchor_balance: "0.00",
    anchor_cutoff_date: "2026-12-01",
    actual_balance: "0.00",
    projected_balance: "0.00",
    projected_balance_at: null,
    created_at: "2026-12-01T12:00:00.000Z",
    updated_at: "2026-12-01T12:00:00.000Z",
    ...overrides,
  };
}

export function categoryOf(overrides: Partial<DashboardCategory> = {}): DashboardCategory {
  return {
    category: "food",
    limit: "500.00",
    carryover: "0.00",
    spent: "0.00",
    available: "500.00",
    remaining: "500.00",
    overrun: { amount: "0.00", origin: "none", alert: false },
    pace: {
      spent_to_date: "0.00",
      elapsed_days: 10,
      total_days: 31,
      projected: "0.00",
      warning: false,
    },
    ...overrides,
  };
}

export function budgetCategoryOf(overrides: Partial<BudgetCategory> = {}): BudgetCategory {
  return {
    category: "food",
    limit: "500.00",
    carryover_window_months: 0,
    reserve_mode: "confirmation",
    ...overrides,
  };
}

export function dashboardOf(overrides: Partial<DashboardBody> = {}): DashboardBody {
  return {
    competence_month: "2026-12-01",
    spend_left: "0.00",
    month_total: "0.00",
    carryover: "0.00",
    commitments_total: "0.00",
    reserve_balance: "0.00",
    daily_allowance: "0.00",
    transactions: [],
    commitments: [],
    categories: [],
    ...overrides,
  };
}
