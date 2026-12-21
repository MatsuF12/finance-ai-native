import type { HTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn.util";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-card bg-surface-raised p-5 shadow-soft", className)} {...props} />;
}
