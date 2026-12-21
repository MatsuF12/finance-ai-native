import { cn } from "@/shared/utils/cn.util";

interface SkeletonProps {
  className?: string;
}

const DEFAULT_HEIGHT = "h-24";

export function Skeleton({ className }: SkeletonProps) {
  const hasHeight = className?.split(" ").some((token) => token.startsWith("h-")) ?? false;
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-card bg-black/10", hasHeight ? undefined : DEFAULT_HEIGHT, className)}
    />
  );
}
