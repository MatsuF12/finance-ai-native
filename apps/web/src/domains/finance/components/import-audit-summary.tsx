import type { ImportAudit } from "@/domains/finance/utils/import-audit.util";
import { Chip } from "@/shared/ui/chip";
import { Card } from "@/shared/ui/card";
import { formatMoney } from "@/shared/utils/format.util";

interface ImportAuditSummaryProps {
  audit: ImportAudit;
}

export function ImportAuditSummary({ audit }: ImportAuditSummaryProps) {
  const difference = audit.totalCents === null ? null : audit.sumCents - audit.totalCents;
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-base font-semibold">Conferência do extrato</h2>
      <dl className="grid gap-4 text-sm sm:grid-cols-3">
        <Metric label="Soma das linhas" value={formatMoney(audit.sumCents)} />
        <Metric
          label="Total do PDF"
          value={audit.totalCents === null ? "Não identificado" : formatMoney(audit.totalCents)}
        />
        <Metric label="Diferença" value={difference === null ? "-" : formatMoney(difference)} />
      </dl>
      <AuditResult difference={difference} flaggedCount={audit.flaggedCount} />
    </Card>
  );
}

function AuditResult({ difference, flaggedCount }: { difference: number | null; flaggedCount: number }) {
  if (difference === null) {
    return <Chip label="Total do PDF não identificado. Revise as linhas antes de concluir." tone="warning" />;
  }
  if (difference === 0) return <Chip label="Soma confere com o total do PDF." tone="success" />;
  return (
    <Chip
      label={`Diferença de ${formatMoney(Math.abs(difference))}. ${flaggedCount} linha(s) marcada(s) para revisão.`}
      tone="warning"
    />
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
