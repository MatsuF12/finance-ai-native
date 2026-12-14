import { CommitmentList } from "@/domains/finance/components/commitments-card";
import { formatBrl } from "@/domains/finance/utils/format.util";
import type { CommitmentsBody, ModalHorizon } from "@/domains/finance/types/finance-api.types";
import type { RemoteState } from "@/shared/types";

interface CommitmentsModalProps {
  state: RemoteState<CommitmentsBody>;
  horizon: ModalHorizon;
  onHorizonChange: (horizon: ModalHorizon) => void;
  onClose: () => void;
}

const HORIZON_OPTIONS: { value: ModalHorizon; label: string }[] = [
  { value: "3m", label: "Próximos 3 meses" },
  { value: "all", label: "Todos" },
];

export function CommitmentsModal({ state, horizon, onHorizonChange, onClose }: CommitmentsModalProps) {
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="commitments-modal-title">
      <h2 id="commitments-modal-title">Todos os compromissos</h2>
      <div role="group" aria-label="Período">
        {HORIZON_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={horizon === option.value}
            onClick={() => onHorizonChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <ModalBody state={state} />
      <button type="button" onClick={onClose}>
        Fechar
      </button>
    </div>
  );
}

function ModalBody({ state }: { state: RemoteState<CommitmentsBody> }) {
  if (state.status === "ready") {
    return (
      <>
        <p>Total: {formatBrl(state.data.total)}</p>
        <CommitmentList items={state.data.items} emptyText="Nenhum compromisso neste período." />
      </>
    );
  }
  if (state.status === "error") return <p role="alert">{state.message}</p>;
  if (state.status === "unauthenticated") return <p>Entre para ver os compromissos.</p>;
  return <p>Carregando compromissos…</p>;
}
