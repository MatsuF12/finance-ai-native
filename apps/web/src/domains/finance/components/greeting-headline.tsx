interface GreetingHeadlineProps {
  now: Date;
  firstName: string | null;
}

export function GreetingHeadline({ now, firstName }: GreetingHeadlineProps) {
  return (
    <header className="flex flex-col gap-1">
      {firstName === null ? null : <span className="text-sm font-medium text-muted">Olá, {firstName}</span>}
      <h1 className="font-headline text-3xl font-bold tracking-tight md:text-4xl">Seu mês em foco</h1>
      <p className="text-sm text-muted">Hoje, {DATE_FORMAT.format(now)}</p>
    </header>
  );
}

const DATE_FORMAT = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long" });
