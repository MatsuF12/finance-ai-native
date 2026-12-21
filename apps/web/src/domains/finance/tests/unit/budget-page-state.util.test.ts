import { describe, expect, it } from "vitest";
import {
  budgetPageState,
  startBudgetLoad,
  type BudgetRequest,
  type BudgetSnapshot,
} from "@/domains/finance/utils/budget-page-state.util";
import type { RemoteState } from "@/shared/types";

const first: BudgetRequest = { competenceMonth: "2026-12-01", token: "user-a", revision: 0 };

describe("budgetPageState", () => {
  it("is loading before the first answer", () => {
    expect(budgetPageState(null, first)).toEqual({ status: "loading" });
  });

  it("shows the snapshot of the same month, session and revision", () => {
    const snapshot: BudgetSnapshot<string> = { ...first, state: { status: "ready", data: "saved" } };

    expect(budgetPageState(snapshot, first)).toEqual({ status: "ready", data: "saved" });
  });

  it("after a save (new revision) is loading, never the value from before the save", () => {
    const beforeSave: BudgetSnapshot<string> = { ...first, state: { status: "ready", data: "no limit" } };
    const afterSave: BudgetRequest = { ...first, revision: 1 };

    expect(budgetPageState(beforeSave, afterSave)).toEqual({ status: "loading" });
  });

  it("isolates another session: the previous user's snapshot is not shown", () => {
    const userA: BudgetSnapshot<string> = { ...first, state: { status: "ready", data: "user A" } };

    expect(budgetPageState(userA, { ...first, token: "user-b" })).toEqual({ status: "loading" });
  });

  it("isolates another month: the previous month's snapshot is not shown", () => {
    const december: BudgetSnapshot<string> = { ...first, state: { status: "ready", data: "december" } };

    expect(budgetPageState(december, { ...first, competenceMonth: "2027-01-01" })).toEqual({ status: "loading" });
  });

  it("keeps an error for the same request, without showing data", () => {
    const failed: BudgetSnapshot<string> = { ...first, state: { status: "error", message: "falhou" } };

    expect(budgetPageState(failed, first)).toEqual({ status: "error", message: "falhou" });
  });
});

describe("startBudgetLoad", () => {
  it("does not settle while the answer is late", async () => {
    const answer = deferred<RemoteState<string>>();
    const settled: string[] = [];
    startBudgetLoad(
      first,
      () => answer.promise,
      (snapshot) => settled.push(snapshotLabel(snapshot)),
    );

    await flush();
    expect(settled).toEqual([]);

    answer.resolve({ status: "ready", data: "late" });
    await flush();
    expect(settled).toEqual(["0:late"]);
  });

  it("drops an older answer that arrives after a newer request started", async () => {
    const older = deferred<RemoteState<string>>();
    const newer = deferred<RemoteState<string>>();
    const settled: string[] = [];
    const onSettled = (snapshot: BudgetSnapshot<string>) => settled.push(snapshotLabel(snapshot));

    const cancelOlder = startBudgetLoad(first, () => older.promise, onSettled);
    cancelOlder();
    startBudgetLoad({ ...first, revision: 1 }, () => newer.promise, onSettled);

    newer.resolve({ status: "ready", data: "after save" });
    await flush();
    older.resolve({ status: "ready", data: "before save" });
    await flush();

    expect(settled).toEqual(["1:after save"]);
  });

  it("calls the loader once per started request", async () => {
    const calls: string[] = [];
    startBudgetLoad(
      first,
      async (competenceMonth, token) => {
        calls.push(`${competenceMonth}|${token}`);
        return { status: "unauthenticated" };
      },
      () => undefined,
    );

    await flush();
    expect(calls).toEqual(["2026-12-01|user-a"]);
  });
});

function snapshotLabel(snapshot: BudgetSnapshot<string>): string {
  const label = snapshot.state.status === "ready" ? snapshot.state.data : snapshot.state.status;
  return `${snapshot.revision}:${label}`;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((next) => {
    resolve = next;
  });
  return { promise, resolve };
}

function flush(): Promise<void> {
  return new Promise((done) => setTimeout(done, 0));
}
