import type { ReactNode } from "react";
import type { RemoteState } from "@/shared/types";
import { Skeleton } from "@/shared/ui/skeleton";

interface RemoteViewProps<T> {
  state: RemoteState<T>;
  children: (data: T) => ReactNode;
  skeletonClassName?: string;
  skeleton?: ReactNode;
}

const MOCK_HINT =
  process.env.NEXT_PUBLIC_MOCK_AUTH === "1"
    ? "Modo dev:mock: nenhuma API responde. Os dados reais só aparecem com a API ligada."
    : null;

export function RemoteView<T>({ state, children, skeletonClassName, skeleton }: RemoteViewProps<T>) {
  switch (state.status) {
    case "ready":
      return children(state.data);
    case "loading":
      return skeleton ?? <Skeleton className={skeletonClassName} />;
    case "error":
      return (
        <div role="alert" className="flex flex-col gap-1 rounded-card border border-danger/20 bg-danger-soft p-4">
          <p className="text-sm font-semibold text-danger">Não foi possível carregar.</p>
          <p className="text-sm text-ink">{state.message}</p>
          {MOCK_HINT === null ? null : <p className="text-xs text-muted">{MOCK_HINT}</p>}
        </div>
      );
    case "unauthenticated":
      return null;
  }
}
