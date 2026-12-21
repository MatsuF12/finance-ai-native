import { Skeleton } from "@/shared/ui/skeleton";

const BUSY_PROPS = { "aria-busy": true } as const;

export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" {...BUSY_PROPS}>
      <span className="sr-only" role="status">
        Carregando painel.
      </span>
      <div className="grid gap-4 md:grid-cols-2" aria-hidden="true">
        <Skeleton className="h-[60px] md:col-span-2" />
        <Skeleton className="h-[142px]" />
        <Skeleton className="h-[142px]" />
        <Skeleton className="h-[128px] md:col-span-2" />
        <Skeleton className="h-[92px] md:col-span-2" />
      </div>
      <div className="flex flex-col gap-4" aria-hidden="true">
        <Skeleton className="h-9" />
        <Skeleton className="h-12" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-[292px]" />
          <Skeleton className="h-[292px]" />
          <Skeleton className="h-[292px]" />
          <Skeleton className="h-[292px]" />
        </div>
      </div>
      <div className="flex flex-col gap-3" aria-hidden="true">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-[283px]" />
      </div>
    </div>
  );
}

export function AccountsSkeleton() {
  return (
    <div {...BUSY_PROPS}>
      <span className="sr-only" role="status">
        Carregando contas.
      </span>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <li key={index}>
            <Skeleton className="h-[224px]" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CardsSkeleton() {
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" {...BUSY_PROPS} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <li key={index}>
          <Skeleton className="h-[299px]" />
        </li>
      ))}
    </ul>
  );
}

export function TransactionsSkeleton() {
  return <Skeleton className="h-[461px]" />;
}

export function TransfersSkeleton() {
  return (
    <ul className="flex flex-col gap-3" {...BUSY_PROPS} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <li key={index}>
          <Skeleton className="h-[120px]" />
        </li>
      ))}
    </ul>
  );
}

export function BudgetSkeleton() {
  return (
    <div className="flex flex-col gap-6" {...BUSY_PROPS} aria-hidden="true">
      <Skeleton className="h-5 w-72" />
      <Skeleton className="h-20" />
      <Skeleton className="h-[120px]" />
      <Skeleton className="h-10 w-36" />
      <Skeleton className="h-[678px]" />
    </div>
  );
}

export function ImportsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" {...BUSY_PROPS} aria-hidden="true">
      <Skeleton className="h-[371px]" />
      <Skeleton className="h-[371px]" />
      <Skeleton className="h-[371px]" />
    </div>
  );
}
