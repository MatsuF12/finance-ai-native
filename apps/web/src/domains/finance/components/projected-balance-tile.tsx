import Link from "next/link";
import { accountTotalsOf } from "@/domains/finance/utils/dashboard-metrics.util";
import type { AccountItem } from "@/domains/finance/types/finance-api.types";
import { DarkTile } from "@/shared/ui/dark-tile";
import { EmptyState } from "@/shared/ui/empty-state";
import { formatMoney } from "@/shared/utils/format.util";

interface ProjectedBalanceTileProps {
  accounts: AccountItem[];
}

export function ProjectedBalanceTile({ accounts }: ProjectedBalanceTileProps) {
  if (accounts.length === 0) {
    return (
      <EmptyState
        title="Adicione sua primeira conta"
        description="Com uma conta cadastrada, o painel mostra o saldo projetado."
        action={
          <Link href="/accounts" className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-on-accent">
            Cadastrar conta
          </Link>
        }
      />
    );
  }
  const { projectedCents, realCents } = accountTotalsOf(accounts);
  return (
    <DarkTile className="flex flex-col gap-1">
      <span className="text-xs text-on-charcoal-muted">Saldo projetado</span>
      <p className="text-3xl font-bold tabular-nums">{formatMoney(projectedCents)}</p>
      <span className="text-sm tabular-nums text-on-charcoal-muted">Saldo real {formatMoney(realCents)}</span>
    </DarkTile>
  );
}
