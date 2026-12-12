import { describe, expect, it } from "vitest";
import { metadata } from "@/app/layout";

describe("root layout", () => {
  it("sets the application title", () => {
    expect(metadata.title).toBe("Finance AI-Native");
  });
});
