"use client";

import { ImportAuditSummary } from "@/domains/finance/components/import-audit-summary";
import { ImportReviewTable } from "@/domains/finance/components/import-review-table";
import { useImportReview } from "@/domains/finance/hooks/use-import-review";
import type { ImportBody } from "@/domains/finance/types/finance-api.types";
import { auditOf } from "@/domains/finance/utils/import-audit.util";

interface ImportReviewSectionProps {
  item: ImportBody;
  token: string | null;
  onSaved: (importId: string) => void;
  onFailed: () => void;
}

export function ImportReviewSection({ item, token, onSaved, onFailed }: ImportReviewSectionProps) {
  const review = useImportReview(item, token, onSaved, onFailed);

  return (
    <div className="flex flex-col gap-6">
      <ImportAuditSummary audit={auditOf(item.lines, item.statement_total)} />
      <ImportReviewTable
        lines={review.lines}
        pendingCount={review.pendingCount}
        concluding={review.concluding}
        onCategoryChange={review.changeCategory}
        onReview={review.markReviewed}
        onAcceptCounterpart={review.acceptCounterpart}
        onRejectCounterpart={review.rejectCounterpart}
        onConclude={() => void review.conclude()}
      />
      {review.message === null ? null : (
        <p role="alert" className="rounded-card bg-danger-soft p-4 text-sm text-danger">
          {review.message}
        </p>
      )}
    </div>
  );
}
