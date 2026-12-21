import { overrunLabel } from "@/domains/finance/utils/overrun-label.util";
import { categoryLabel } from "@/domains/finance/utils/category-label.util";
import { decimalToCents } from "@/domains/finance/utils/format.util";
import type { DashboardCategory } from "@/domains/finance/types/finance-api.types";
import { Card } from "@/shared/ui/card";
import { Chip } from "@/shared/ui/chip";
import { formatMoney } from "@/shared/utils/format.util";

interface EnvelopeListTileProps {
  categories: DashboardCategory[];
}

export function EnvelopeListTile({ categories }: EnvelopeListTileProps) {
  return (
    <Card className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Orçamento por categoria</h3>
      {categories.length === 0 ? <p className="text-sm text-muted">Nenhum orçamento definido.</p> : null}
      <ul className="flex flex-col gap-3">
        {categories.map((category) => (
          <EnvelopeRow key={category.category} category={category} />
        ))}
      </ul>
    </Card>
  );
}

function EnvelopeRow({ category }: { category: DashboardCategory }) {
  const limitCents = decimalToCents(category.limit);
  const overrunCents = decimalToCents(category.overrun.amount);
  return (
    <li className="flex flex-col gap-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-medium">
          <span aria-hidden="true" className="size-2.5 rounded-full bg-accent" />
          {categoryLabel(category.category)}
        </span>
        <span className="tabular-nums">
          {formatMoney(decimalToCents(category.spent))} de {formatMoney(limitCents)}
        </span>
      </div>
      {overrunCents > 0 ? <OverrunNotice origin={category.overrun.origin} cents={overrunCents} /> : null}
      {category.pace.warning ? (
        <p className="rounded-sm bg-warning-soft p-3 text-warning">
          Ritmo atual projeta {formatMoney(decimalToCents(category.pace.projected))} até o fim do período, acima do
          limite de {formatMoney(limitCents)}.
        </p>
      ) : null}
    </li>
  );
}

function OverrunNotice({ origin, cents }: { origin: DashboardCategory["overrun"]["origin"]; cents: number }) {
  const label = overrunLabel(origin);
  return (
    <div className="flex flex-col gap-2 rounded-sm bg-danger-soft p-3 text-danger">
      <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
        <span>Estourou {formatMoney(cents)}</span>
        {origin === "reserve" ? <Chip label="coberto pela reserva" /> : null}
      </div>
      {origin !== "reserve" && label !== null ? <p className="text-xs">{label}</p> : null}
    </div>
  );
}
