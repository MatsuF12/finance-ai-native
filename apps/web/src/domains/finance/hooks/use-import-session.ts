import { useReducer } from "react";
import type { BatchOutcome } from "@/domains/finance/components/import-batch-bar";
import type { UploadOutcome } from "@/domains/finance/components/account-drop-card";

export interface QueuedImport {
  importId: string;
  fileName: string;
  accountName: string;
}

export interface ImportSession {
  queue: QueuedImport[];
  message: string | null;
}

export type ImportSessionEvent =
  { type: "uploaded"; outcome: UploadOutcome } | { type: "confirmed"; outcome: BatchOutcome };

const EMPTY_SESSION: ImportSession = { queue: [], message: null };

export function useImportSession() {
  const [session, dispatch] = useReducer(importSessionReducer, EMPTY_SESSION);
  return { session, dispatch };
}

export function importSessionReducer(state: ImportSession, event: ImportSessionEvent): ImportSession {
  switch (event.type) {
    case "uploaded":
      if (!event.outcome.ok) return { ...state, message: event.outcome.message };
      return {
        ...state,
        queue: [...state.queue, queuedOf(event.outcome)],
        message: null,
      };
    case "confirmed":
      if (!event.outcome.ok) return { ...state, message: event.outcome.message };
      return { ...state, queue: [], message: null };
  }
}

function queuedOf(outcome: Extract<UploadOutcome, { ok: true }>): QueuedImport {
  return { importId: outcome.importId, fileName: outcome.fileName, accountName: outcome.accountName };
}