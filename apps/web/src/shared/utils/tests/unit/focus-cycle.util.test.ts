import { describe, expect, it } from "vitest";
import { nextFocusIndex } from "@/shared/utils/focus-cycle.util";

describe("nextFocusIndex (Tab wrap inside a dialog)", () => {
  it("moves forward one control at a time and wraps after the last", () => {
    expect(nextFocusIndex(0, 3, false)).toBe(1);
    expect(nextFocusIndex(2, 3, false)).toBe(0);
  });

  it("moves backward and wraps before the first", () => {
    expect(nextFocusIndex(2, 3, true)).toBe(1);
    expect(nextFocusIndex(0, 3, true)).toBe(2);
  });

  it("starts at the first control when the dialog itself has focus", () => {
    expect(nextFocusIndex(-1, 3, false)).toBe(0);
    expect(nextFocusIndex(-1, 3, true)).toBe(2);
  });

  it("returns -1 when the dialog has no focusable control", () => {
    expect(nextFocusIndex(-1, 0, false)).toBe(-1);
  });
});
