import { cn } from "@/shared/utils/cn.util";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return <div aria-hidden="true" className={cn("h-24 animate-pulse rounded-card bg-black/10", className)} />;
}
