import type { RemoteState } from "@/shared/types";

export interface BudgetRequest {
  competenceMonth: string;
  token: string | null;
  revision: number;
}

export interface BudgetSnapshot<T> extends BudgetRequest {
  state: RemoteState<T>;
}

export type BudgetLoader<T> = (competenceMonth: string, token: string | null) => Promise<RemoteState<T>>;

export function budgetPageState<T>(snapshot: BudgetSnapshot<T> | null, request: BudgetRequest): RemoteState<T> {
  if (snapshot === null || !isSameRequest(snapshot, request)) return { status: "loading" };
  return snapshot.state;
}

export function startBudgetLoad<T>(
  request: BudgetRequest,
  load: BudgetLoader<T>,
  onSettled: (snapshot: BudgetSnapshot<T>) => void,
): () => void {
  let current = true;
  void load(request.competenceMonth, request.token).then((state) => {
    if (current) onSettled({ ...request, state });
  });
  return () => {
    current = false;
  };
}

function isSameRequest(snapshot: BudgetRequest, request: BudgetRequest): boolean {
  return (
    snapshot.revision === request.revision &&
    snapshot.competenceMonth === request.competenceMonth &&
    snapshot.token === request.token
  );
}
