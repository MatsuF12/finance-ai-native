import { formatBrl } from "@/domains/finance/utils/format.util";

interface InformativeLimitProps {
  limit: string | null;
}

// FS-41: the limit is shown as a plain value with its label. No bar, no warning, no blocked state.
export function InformativeLimit({ limit }: InformativeLimitProps) {
  return <p>Limite informativo: {limit === null ? "não informado" : formatBrl(limit)}</p>;
}
