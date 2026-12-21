import { originLabelOf, type TransferEntry } from "@/domains/finance/utils/transfer-entry.util";
import { decimalToCents } from "@/domains/finance/utils/format.util";
import { Button } from "@/shared/ui/button";
import { Chip } from "@/shared/ui/chip";
import { formatMoney } from "@/shared/utils/format.util";

interface ClassifiedTransferRowProps {
  entry: TransferEntry;
  onClassify: (id: string, type: "internal" | "external") => void;
}

export function ClassifiedTransferRow({ entry, onClassify }: ClassifiedTransferRowProps) {
  const { transfer } = entry;
  const isInternal = transfer.type === "internal";
  const nextType = isInternal ? "external" : "internal";
  return (
    <li className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-medium tabular-nums">{formatMoney(decimalToCents(transfer.amount))}</span>
        <span className="text-xs text-muted">Origem: {originLabelOf(transfer.classification_origin)}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Chip label={isInternal ? "Interna" : "Externa"} />
        {transfer.classification_origin === "manual" ? (
          <span className="text-xs text-muted">Manual, não muda na inferência</span>
        ) : null}
        <Button variant="secondary" onClick={() => onClassify(transfer.id, nextType)} className="px-4 py-2 text-xs">
          {isInternal ? "Mudar para externa" : "Mudar para interna"}
        </Button>
      </div>
    </li>
  );
}
