import type { ReactNode } from "react";

interface PageHeaderProps {
  titleId: string;
  title: string;
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ titleId, title, eyebrow, description, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow === undefined ? null : <p className="text-sm text-muted">{eyebrow}</p>}
        <h1 id={titleId} className="text-2xl font-semibold md:text-3xl">
          {title}
        </h1>
        {description === undefined ? null : <p className="text-sm text-muted">{description}</p>}
      </div>
      {actions === undefined ? null : <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
