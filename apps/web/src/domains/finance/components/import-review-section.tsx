"use client";

import { ImportReviewTable } from "@/domains/finance/components/import-review-table";
import { useImportReview } from "@/domains/finance/hooks/use-import-review";
import type { ImportBody } from "@/domains/finance/types/finance-api.types";

interface ImportReviewSectionProps {
  item: ImportBody;
  token: string | null;
  onSaved: (importId: string) => void;
}

export function ImportReviewSection({ item, token, onSaved }: ImportReviewSectionProps) {
  const review = useImportReview(item, token, onSaved);

  return (
    <div>
      <ImportReviewTable
        lines={review.lines}
        onCategoryChange={review.changeCategory}
        onReview={(lineId) => void review.markReviewed(lineId)}
        onConfirmCounterpart={(lineId) => void review.confirmCounterpart(lineId)}
        onSave={() => void review.save()}
      />
      {review.message === null ? null : <p role="alert">{review.message}</p>}
    </div>
  );
}
