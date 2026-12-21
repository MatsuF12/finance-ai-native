import type {
  AccountItem,
  BudgetBody,
  CommitmentItem,
  CommitmentsBody,
  DashboardBody,
  DashboardCategory,
  DashboardTransaction,
  SummaryItem,
} from "@/domains/finance/types/finance-api.types";

export const DEMO_TODAY = "2026-12-18";
export const DEMO_NOW = new Date(2026, 11, 18, 10, 0, 0);
export const DEMO_FIRST_NAME = "João";
export const DEMO_START_DAY = 1;

const DEMO_ACCOUNT_NUBANK = "d0000000-0000-4000-8000-000000000001";
const DEMO_ACCOUNT_ITAU = "d0000000-0000-4000-8000-000000000002";

const TIMESTAMP = "2026-12-01T12:00:00.000Z";

export const DEMO_ACCOUNTS: AccountItem[] = [
  {
    id: DEMO_ACCOUNT_NUBANK,
    name: "Conta principal",
    institution: "Nubank",
    type: "checking_account",
    anchor_balance: "5200.00",
    anchor_cutoff_date: "2026-12-01",
    actual_balance: "4820.35",
    projected_balance: "3060.15",
    projected_balance_at: "2026-12-31",
    created_at: TIMESTAMP,
    updated_at: TIMESTAMP,
  },
  {
    id: DEMO_ACCOUNT_ITAU,
    name: "Reserva",
    institution: "Itaú",
    type: "checking_account",
    anchor_balance: "500.00",
    anchor_cutoff_date: "2026-12-01",
    actual_balance: "500.00",
    projected_balance: "500.00",
    projected_balance_at: null,
    created_at: TIMESTAMP,
    updated_at: TIMESTAMP,
  },
];

const DEMO_CATEGORIES: DashboardCategory[] = [
  categoryPosition({
    category: "food",
    limit: "800.00",
    spent: "612.00",
    elapsedDays: 18,
    projected: "1054.67",
    warning: true,
  }),
  categoryPosition({
    category: "transport",
    limit: "600.00",
    spent: "480.00",
    elapsedDays: 18,
    projected: "826.67",
    warning: true,
  }),
  categoryPosition({
    category: "housing",
    limit: "6600.00",
    spent: "1248.00",
    elapsedDays: 18,
    projected: "2149.33",
    warning: false,
  }),
];

const DEMO_TRANSACTIONS: DashboardTransaction[] = [
  demoTransaction(
    "t0000000-0000-4000-8000-000000000001",
    "Supermercado Pão de Açúcar",
    "-287.40",
    "2026-12-17",
    "food",
  ),
  demoTransaction("t0000000-0000-4000-8000-000000000002", "Uber", "-38.90", "2026-12-16", "transport"),
  demoTransaction("t0000000-0000-4000-8000-000000000003", "Padaria Estrela", "-48.20", "2026-12-15", "food"),
  demoTransaction("t0000000-0000-4000-8000-000000000004", "Posto Ipiranga", "-441.10", "2026-12-12", "transport"),
  demoTransaction("t0000000-0000-4000-8000-000000000005", "Condomínio e luz", "-1248.00", "2026-12-10", "housing"),
  demoTransaction("t0000000-0000-4000-8000-000000000006", "Restaurante Sabor do Sul", "-276.40", "2026-12-09", "food"),
];

const DEMO_COMMITMENTS: CommitmentItem[] = [
  demoCommitment(
    "c0000000-0000-4000-8000-000000000001",
    "e0000000-0000-4000-8000-000000000001",
    "Academia",
    "-119.90",
    "2026-12-20",
    1,
    12,
  ),
  demoCommitment(
    "c0000000-0000-4000-8000-000000000002",
    "e0000000-0000-4000-8000-000000000002",
    "Financiamento do carro",
    "-1450.20",
    "2026-12-28",
    4,
    24,
  ),
  demoCommitment(
    "c0000000-0000-4000-8000-000000000003",
    "e0000000-0000-4000-8000-000000000003",
    "Notebook",
    "-189.90",
    "2027-01-05",
    3,
    10,
  ),
  demoCommitment(
    "c0000000-0000-4000-8000-000000000004",
    "e0000000-0000-4000-8000-000000000004",
    "Seguro residencial",
    "-64.00",
    "2027-02-10",
    1,
    1,
  ),
  demoCommitment(
    "c0000000-0000-4000-8000-000000000005",
    "e0000000-0000-4000-8000-000000000003",
    "Notebook",
    "-189.90",
    "2027-02-05",
    4,
    10,
  ),
  demoCommitment(
    "c0000000-0000-4000-8000-000000000006",
    "e0000000-0000-4000-8000-000000000005",
    "Plano de saúde",
    "-310.00",
    "2027-06-15",
    1,
    12,
  ),
  demoCommitment(
    "c0000000-0000-4000-8000-000000000007",
    "e0000000-0000-4000-8000-000000000006",
    "Internet",
    "-189.90",
    "2026-12-22",
    1,
    1,
  ),
];

export const DEMO_DASHBOARD: DashboardBody = {
  competence_month: "2026-12-01",
  spend_left: "3900.00",
  month_total: "2340.00",
  carryover: "0.00",
  commitments_total: "-1760.00",
  reserve_balance: "500.00",
  daily_allowance: "278.57",
  transactions: DEMO_TRANSACTIONS,
  commitments: DEMO_COMMITMENTS.filter((item) => item.planned_date <= "2026-12-31"),
  categories: DEMO_CATEGORIES,
};

export const DEMO_BUDGET: BudgetBody = {
  period: { start_day: DEMO_START_DAY, reserve_balance: "500.00" },
  categories: DEMO_CATEGORIES.map((position) => ({
    category: position.category,
    limit: position.limit,
    carryover_window_months: 0,
    reserve_mode: "confirmation",
  })),
};

export const DEMO_SUMMARIES: SummaryItem[] = [
  summaryRow("s0000000-0000-4000-8000-000000000001", "2026-12-18", "3900.00", "2340.00"),
  summaryRow("s0000000-0000-4000-8000-000000000002", "2026-12-17", "4187.40", "2052.60"),
  summaryRow("s0000000-0000-4000-8000-000000000003", "2026-12-16", "4226.30", "2013.70"),
];

export function demoCommitmentsOf(horizon: "3m" | "all"): CommitmentsBody {
  const items =
    horizon === "3m" ? DEMO_COMMITMENTS.filter((item) => item.planned_date <= "2027-03-31") : DEMO_COMMITMENTS;
  const total = items.reduce((sum, item) => sum + Math.round(Number(item.amount) * 100), 0);
  return {
    competence_month: "2026-12-01",
    horizon,
    total: (total / 100).toFixed(2),
    items,
  };
}

interface CategoryInput {
  category: DashboardCategory["category"];
  limit: string;
  spent: string;
  elapsedDays: number;
  projected: string;
  warning: boolean;
}

function categoryPosition(input: CategoryInput): DashboardCategory {
  const remaining = (Number(input.limit) - Number(input.spent)).toFixed(2);
  return {
    category: input.category,
    limit: input.limit,
    carryover: "0.00",
    spent: input.spent,
    available: input.limit,
    remaining,
    overrun: { amount: "0.00", origin: "none", alert: false },
    pace: {
      spent_to_date: input.spent,
      elapsed_days: input.elapsedDays,
      total_days: 31,
      projected: input.projected,
      warning: input.warning,
    },
  };
}

function demoTransaction(
  id: string,
  description: string,
  amount: string,
  purchaseDate: string,
  category: DashboardTransaction["category"],
): DashboardTransaction {
  return {
    id,
    type: "normal",
    origin: "MANUAL",
    confidence_level: "high",
    description,
    merchant: description,
    amount,
    purchase_date: purchaseDate,
    competence_month: "2026-12-01",
    statement_period: null,
    account_id: DEMO_ACCOUNT_NUBANK,
    card_id: null,
    category,
    location: null,
    tags: [],
    created_at: TIMESTAMP,
    updated_at: TIMESTAMP,
  };
}

function demoCommitment(
  id: string,
  planId: string,
  description: string,
  amount: string,
  plannedDate: string,
  number: number,
  count: number,
): CommitmentItem {
  return {
    id,
    plan_id: planId,
    description,
    number,
    count,
    amount,
    planned_date: plannedDate,
    status: "planned",
  };
}

function summaryRow(id: string, summaryDate: string, spendLeft: string, monthTotal: string): SummaryItem {
  return {
    id,
    summary_date: summaryDate,
    competence_month: "2026-12-01",
    spend_left: spendLeft,
    month_total: monthTotal,
    commitments_total: "-1760.00",
    reserve_balance: "500.00",
  };
}
