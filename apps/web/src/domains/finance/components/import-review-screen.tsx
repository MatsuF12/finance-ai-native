"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImportReviewSection } from "@/domains/finance/components/import-review-section";
import { RemoteView } from "@/domains/finance/components/remote-view";
import { ImportConflictPanel } from "@/domains/finance/components/import-conflict-panel";
import { ImportDiscardButton } from "@/domains/finance/components/import-discard-button";
import { useCards } from "@/domains/finance/hooks/use-cards";
import { useImportDetail } from "@/domains/finance/hooks/use-import-detail";
import { importOriginOf } from "@/domains/finance/utils/import-origin.util";
import { importStatusLabel, isConflict, isDiscardable, isReviewable } from "@/domains/finance/utils/import-status.util";

interface ImportReviewScreenProps {
  importId: string;
  token: string | null;
}

export function ImportReviewScreen({ importId, token }: ImportReviewScreenProps) {
  const router = useRouter();
  const detail = useImportDetail(importId, token);
  const { state: cards } = useCards(token);

  return (
    <section aria-labelledby="review-title" className="flex flex-col gap-6">
      <Link href="/imports" className="w-fit text-sm text-muted underline-offset-4 hover:underline">
        Voltar para importações
      </Link>
      <RemoteView state={detail.state} skeletonClassName="h-64">
        {(item) => (
          <>
            <header className="flex flex-col gap-1">
              <h1 id="review-title" className="text-2xl font-semibold">
                Revisar lançamentos extraídos
              </h1>
              <p className="text-sm text-muted">
                {item.original_filename ?? "Sem nome"} · {importStatusLabel(item.status)}
              </p>
              <p className="text-sm font-medium text-ink">
                {importOriginOf(item, cards.status === "ready" ? cards.data : null)}
              </p>
            </header>
            {isConflict(item.status) ? (
              <ImportConflictPanel
                importId={item.id}
                token={token}
                onResolved={(next) => (next.status === "discarded" ? router.push("/imports") : detail.reload())}
              />
            ) : null}
            {isReviewable(item.status) ? (
              <ImportReviewSection
                item={item}
                token={token}
                onSaved={() => router.push("/imports")}
                onFailed={detail.reload}
              />
            ) : null}
            {isConflict(item.status) || isReviewable(item.status) ? null : (
              <p role="status" className="rounded-card bg-surface-raised p-5 text-sm shadow-soft">
                Esta importação não está em revisão.
              </p>
            )}
            {isDiscardable(item.status) ? (
              <ImportDiscardButton importId={item.id} token={token} onDiscarded={() => router.push("/imports")} />
            ) : null}
          </>
        )}
      </RemoteView>
    </section>
  );
}
