import {
  formatCentsToDecimal,
  type BudgetSettings,
  type CardStatement,
  type CategoryBudget,
  type CategoryPosition,
  type Dashboard,
  type FinancialSummary,
  type Installment,
  type InstallmentPlanGroup,
  type ReserveMovement,
  type Transaction,
  type Transfer,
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

export function presentTransfer(transfer: Transfer) {
  return {
    id: transfer.id,
    type: transfer.type,
    status: transfer.status,
    classification_origin: transfer.classificationOrigin,
    amount: formatCentsToDecimal(transfer.amountCents),
    outflow_transaction_id: transfer.outflowTransactionId,
    inflow_transaction_id: transfer.inflowTransactionId,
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

export function presentCardStatement(statement: CardStatement) {
  return {
    period_start: statement.periodStart,
    closing_date: statement.closingDate,
    due_date: statement.dueDate,
    status: statement.status,
    type: statement.type,
    purchases_total: formatCentsToDecimal(statement.purchasesCents),
    purchase_count: statement.purchaseCount,
    imported_total: statement.importedTotalCents === null ? null : formatCentsToDecimal(statement.importedTotalCents),
    difference: statement.differenceCents === null ? null : formatCentsToDecimal(statement.differenceCents),
    paid_at: statement.paidAt,
    paid_amount: statement.paidCents === null ? null : formatCentsToDecimal(statement.paidCents),
    payable: statement.payable,
  };
}

export function presentInstallmentGroup(group: InstallmentPlanGroup) {
  return {
    plan_id: group.planId,
    description: group.description,
    count: group.count,
    total: formatCentsToDecimal(group.totalCents),
    paid_count: group.paidCount,
    remaining: formatCentsToDecimal(group.remainingCents),
    next_due_date: group.nextDueDate,
    installments: group.installments.map((installment) => ({
      id: installment.id,
      number: installment.number,
      amount: formatCentsToDecimal(installment.amountCents),
      planned_date: installment.plannedDate,
      actual_date: installment.actualDate,
      status: installment.status,
    })),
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
    daily_allowance:
      dashboard.dailyAllowanceCents === null ? null : formatCentsToDecimal(dashboard.dailyAllowanceCents),
    transactions: dashboard.transactions.map(presentTransaction),
    commitments: dashboard.commitments.map(presentInstallment),
    categories: dashboard.categories.map(presentCategoryPosition),
  };
}

export function presentSummary(summary: FinancialSummary) {
  return {
    id: summary.id,
    summary_date: summary.summaryDate,
    competence_month: summary.competenceMonth,
    spend_left: formatCentsToDecimal(summary.spendLeftCents),
    month_total: formatCentsToDecimal(summary.monthTotalCents),
    commitments_total: formatCentsToDecimal(summary.commitmentsCents),
    reserve_balance: formatCentsToDecimal(summary.reserveBalanceCents),
  };
}

export function presentReserveMovement(movement: ReserveMovement) {
  return {
    id: movement.id,
    type: movement.type,
    period_month: movement.periodMonth,
    category: movement.category,
    amount: formatCentsToDecimal(movement.amountCents),
  };
}

export function presentCategoryPosition(position: CategoryPosition) {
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
