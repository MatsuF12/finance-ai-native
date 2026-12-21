import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn.util";

type NoticeTone = "error" | "success" | "warning";

interface AuthNoticeProps {
  tone: NoticeTone;
  children: ReactNode;
}

export function AuthNotice({ tone, children }: AuthNoticeProps) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-card px-4 py-3 text-sm", TONE_CLASSES[tone])}
    >
      {children}
    </p>
  );
}

const TONE_CLASSES: Record<NoticeTone, string> = {
  error: "bg-danger-soft text-danger",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
};
