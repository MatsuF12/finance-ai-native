export interface CronRunReport {
  processed: number;
  failed: number;
}

interface CronRunInput {
  job: string;
  userIds: string[];
  work: (userId: string) => Promise<void>;
}

export async function runPerUser({ job, userIds, work }: CronRunInput): Promise<CronRunReport> {
  const report: CronRunReport = { processed: 0, failed: 0 };
  for (const userId of userIds) {
    try {
      await work(userId);
      report.processed += 1;
    } catch (error) {
      report.failed += 1;
      console.error(JSON.stringify({ message: "cron user failed", job, userId, reason: failureReason(error) }));
    }
  }
  return report;
}

export function failureReason(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return error instanceof Error ? error.name : "unknown";
}
