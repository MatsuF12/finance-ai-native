import { z } from "zod";
import type { Result } from "@/shared/types";

export const RAG_SOURCE_KINDS = ["document", "transaction", "personal-context"] as const;

export type RagSourceKind = (typeof RAG_SOURCE_KINDS)[number];

export interface TenantScope {
  readonly userId: string;
}

export type RagErrorCode =
  | "invalid-input"
  | "invalid-chunk-options"
  | "embedding-unavailable"
  | "embedding-invalid-response"
  | "embedding-dimension-mismatch"
  | "index-mismatch"
  | "store-failure";

export interface RagError {
  code: RagErrorCode;
  message: string;
}

const tenantScopeSchema = z.object({ userId: z.string().min(1) });

export function parseTenantScope(value: unknown): Result<TenantScope, RagError> {
  const parsed = tenantScopeSchema.safeParse(value);
  if (!parsed.success) {
    return { ok: false, error: { code: "invalid-input", message: "Escopo do usuário ausente ou inválido." } };
  }
  return { ok: true, value: { userId: parsed.data.userId } };
}
