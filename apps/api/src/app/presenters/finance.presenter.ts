import {
  formatCentsToDecimal,
  type BudgetSettings,
  type CategoryBudget,
  type CategoryPosition,
  type Dashboard,
  type Installment,
  type Transaction,
} from "@/domains/finance";

export function presentTransaction(transaction: Transaction) {
  return {
    id: transaction.id,
    type: transaction.type,
    origin: transaction.origin,
    confidence_level: transaction.confidenceLevel,
    description: transaction.description,
    merchant: transaction.merchant,
    amount: formatCentsToDecimal(transaction.amountCents),
    purchase_date: transaction.purchaseDate,
    competence_month: transaction.competenceMonth,
    statement_period: transaction.statementPeriod,
    account_id: transaction.accountId,
    card_id: transaction.cardId,
    category: transaction.category,
    location: transaction.location,
    tags: transaction.tags,
    created_at: transaction.createdAt.toISOString(),
    updated_at: transaction.updatedAt.toISOString(),
  };
}

export function presentInstallment(installment: Installment) {
  return {
    id: installment.id,
    plan_id: installment.planId,
    description: installment.description,
    number: installment.number,
    count: installment.count,
    amount: formatCentsToDecimal(installment.amountCents),
    planned_date: installment.plannedDate,
    status: installment.status,
  };
}

export function presentPeriod(settings: BudgetSettings) {
  return {
    start_day: settings.startDay,
    reserve_balance: formatCentsToDecimal(settings.reserveBalanceCents),
  };
}

export function presentCategoryBudget(categoryBudget: CategoryBudget) {
  return {
    category: categoryBudget.category,
    limit: formatCentsToDecimal(categoryBudget.limitCents),
    carryover_window_months: categoryBudget.carryoverWindowMonths,
    reserve_mode: categoryBudget.reserveMode,
  };
}

export function presentDashboard(dashboard: Dashboard) {
  return {
    competence_month: dashboard.competenceMonth,
    spend_left: formatCentsToDecimal(dashboard.spendLeftCents),
    month_total: formatCentsToDecimal(dashboard.monthTotalCents),
    carryover: formatCentsToDecimal(dashboard.carryoverCents),
    commitments_total: formatCentsToDecimal(dashboard.commitmentsCents),
    reserve_balance: formatCentsToDecimal(dashboard.reserveBalanceCents),
    transactions: dashboard.transactions.map(presentTransaction),
    commitments: dashboard.commitments.map(presentInstallment),
    categories: dashboard.categories.map(presentCategoryPosition),
  };
}

function presentCategoryPosition(position: CategoryPosition) {
  return {
    category: position.category,
    limit: formatCentsToDecimal(position.limitCents),
    carryover: formatCentsToDecimal(position.carryoverCents),
    spent: formatCentsToDecimal(position.spentCents),
    available: formatCentsToDecimal(position.availableCents),
    remaining: formatCentsToDecimal(position.remainingCents),
    overrun: {
      amount: formatCentsToDecimal(position.overrun.amountCents),
      origin: position.overrun.origin,
      alert: position.overrun.alert,
    },
    pace: {
      spent_to_date: formatCentsToDecimal(position.pace.spentToDateCents),
      elapsed_days: position.pace.elapsedDays,
      total_days: position.pace.totalDays,
      projected: formatCentsToDecimal(position.pace.projectedCents),
      warning: position.pace.warning,
    },
  };
}
