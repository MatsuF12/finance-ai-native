import type { HTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn.util";

export function DarkTile({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("charcoal-surface rounded-tile p-5 text-on-charcoal shadow-lift", className)} {...props} />;
}
