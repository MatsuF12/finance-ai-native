import Link from "next/link";
import type { AccountItem } from "@/domains/finance/types/finance-api.types";
import type { TransferEntry } from "@/domains/finance/utils/transfer-entry.util";
import { decimalToCents, formatDayMonth } from "@/domains/finance/utils/format.util";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { cn } from "@/shared/utils/cn.util";
import { formatMoney } from "@/shared/utils/format.util";

interface PendingTransferCardProps {
  entry: TransferEntry;
  accounts: AccountItem[];
  onClassify: (id: string, type: "external") => void;
}

export function PendingTransferCard({ entry, accounts, onClassify }: PendingTransferCardProps) {
  const { transfer, leg } = entry;
  const isOutflow = transfer.outflow_transaction_id !== null;
  const cents = decimalToCents(transfer.amount);
  const signedCents = isOutflow ? -cents : cents;
  const accountName = accounts.find((account) => account.id === leg?.account_id)?.name ?? "Conta";

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xs text-muted">
            {leg === null ? "Data indisponível" : formatDayMonth(leg.purchase_date)} · {accountName}
          </span>
          <span className="truncate text-sm font-medium">{leg?.description ?? "Perna sem detalhes"}</span>
        </div>
        <span className={cn("text-sm font-semibold tabular-nums", isOutflow ? "text-danger" : "text-success")}>
          {formatMoney(signedCents)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Chip label="Pendente" tone="warning" />
        <span className="text-sm text-muted">
          Sem par encontrado. Importe o extrato do outro banco ou confirme manualmente.
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => onClassify(transfer.id, "external")}>
          {isOutflow ? "Confirmar como despesa externa" : "Confirmar como receita externa"}
        </Button>
        <Link
          href="/imports"
          className="inline-flex items-center rounded-full px-4 py-2.5 text-sm font-semibold text-primary"
        >
          Importar PDF
        </Link>
      </div>
    </Card>
  );
}
