export function isStatementBalanced(lineAmountsCents: readonly number[], statementTotalCents: number | null): boolean {
  if (statementTotalCents === null) return false;
  const sum = lineAmountsCents.reduce((total, amount) => total + amount, 0);
  return sum === statementTotalCents;
}
