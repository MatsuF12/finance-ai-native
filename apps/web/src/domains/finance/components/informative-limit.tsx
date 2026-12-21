import { formatBrl } from "@/domains/finance/utils/format.util";

interface InformativeLimitProps {
  limit: string | null;
}

export function InformativeLimit({ limit }: InformativeLimitProps) {
  return <p>Limite informativo: {limit === null ? "não informado" : formatBrl(limit)}</p>;
}
