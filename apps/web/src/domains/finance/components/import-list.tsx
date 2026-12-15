import type { ImportSummary } from "@/domains/finance/types/finance-api.types";
import { formatFileSize } from "@/domains/finance/utils/file-size.util";
import type { RemoteState } from "@/shared/types";

const STATUS_LABEL: Record<ImportSummary["status"], string> = {
  processing: "Processando",
  staged: "Aguardando confirmação do lote",
  audit_pending: "Auditoria pendente",
  under_review: "Em revisão",
  confirmed: "Confirmado",
  failed: "Falhou",
};

interface ImportListProps {
  state: RemoteState<ImportSummary[]>;
}

export function ImportList({ state }: ImportListProps) {
  switch (state.status) {
    case "ready":
      return <ImportRows imports={state.data} />;
    case "loading":
      return <p>Carregando importações…</p>;
    case "unauthenticated":
      return <p>Entre para ver suas importações.</p>;
    case "error":
      return <p role="alert">{state.message}</p>;
  }
}

function ImportRows({ imports }: { imports: ImportSummary[] }) {
  if (imports.length === 0) return <p>Nenhuma importação ainda.</p>;
  return (
    <table aria-label="Importações">
      <thead>
        <tr>
          <th scope="col">Arquivo</th>
          <th scope="col">Tamanho</th>
          <th scope="col">Data</th>
          <th scope="col">Situação</th>
        </tr>
      </thead>
      <tbody>
        {imports.map((item) => (
          <tr key={item.id}>
            <td>{item.original_filename ?? "Sem nome"}</td>
            <td>{formatFileSize(item.byte_size)}</td>
            <td>{new Date(item.created_at).toLocaleDateString("pt-BR")}</td>
            <td>{STATUS_LABEL[item.status]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
