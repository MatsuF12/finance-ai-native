import { describe, expect, it } from "vitest";
import { isStatementBalanced } from "@/domains/finance/utils/statement-audit.util";

describe("FS-38: statement audit compares the sum of lines with the total", () => {
  it("zero difference passes", () => {
    expect(isStatementBalanced([-4250, -15000], -19250)).toBe(true);
  });

  it("FS-38 negative test: a one-cent difference fails the audit", () => {
    expect(isStatementBalanced([-4250, -15000], -19251)).toBe(false);
  });

  it("a missing total cannot be verified and fails", () => {
    expect(isStatementBalanced([-4250], null)).toBe(false);
  });

  it("no lines against a zero total passes", () => {
    expect(isStatementBalanced([], 0)).toBe(true);
  });
});
