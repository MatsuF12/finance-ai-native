import { useReducer } from "react";
import type { BatchOutcome } from "@/domains/finance/components/import-batch-bar";
import type { UploadOutcome } from "@/domains/finance/components/account-drop-card";
import type { ImportBody } from "@/domains/finance/types/finance-api.types";

export interface ImportSession {
  // Uploaded files waiting for the batch confirmation.
  queue: string[];
  // Confirmed imports waiting for the user's review.
  reviews: ImportBody[];
  message: string | null;
}

export type ImportSessionEvent =
  | { type: "uploaded"; outcome: UploadOutcome }
  | { type: "confirmed"; outcome: BatchOutcome }
  | { type: "saved"; importId: string };

const EMPTY_SESSION: ImportSession = { queue: [], reviews: [], message: null };

export function useImportSession() {
  const [session, dispatch] = useReducer(importSessionReducer, EMPTY_SESSION);
  return { session, dispatch };
}

export function importSessionReducer(state: ImportSession, event: ImportSessionEvent): ImportSession {
  switch (event.type) {
    case "uploaded":
      if (!event.outcome.ok) return { ...state, message: event.outcome.message };
      return { ...state, queue: [...state.queue, event.outcome.importId], message: null };
    case "confirmed":
      if (!event.outcome.ok) return { ...state, message: event.outcome.message };
      return {
        ...state,
        queue: [],
        reviews: [...state.reviews, ...event.outcome.imports],
        message: failureNotice(event.outcome.failedCount),
      };
    case "saved":
      return {
        ...state,
        reviews: state.reviews.filter((item) => item.id !== event.importId),
        message: "Lançamentos salvos.",
      };
  }
}

function failureNotice(failedCount: number): string | null {
  if (failedCount === 0) return null;
  return `${failedCount} arquivo(s) não puderam ser lidos.`;
}
