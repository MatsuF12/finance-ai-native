import type { ReactNode } from "react";
import { FieldError } from "@/shared/ui/field-error";

interface FieldBlockProps {
  errorId: string;
  error: string | undefined;
  children: ReactNode;
}

export function FieldBlock({ errorId, error, children }: FieldBlockProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {children}
      <FieldError id={errorId} message={error} />
    </div>
  );
}
