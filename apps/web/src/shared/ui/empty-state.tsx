import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <section className="flex flex-col items-start gap-2 rounded-card bg-surface-raised p-5 shadow-soft">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-sm text-muted">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </section>
  );
}
