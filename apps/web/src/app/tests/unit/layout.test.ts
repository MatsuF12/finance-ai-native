import { describe, expect, it, vi } from "vitest";
import { metadata } from "@/app/layout";

vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "--font-inter", className: "" }),
  Plus_Jakarta_Sans: () => ({ variable: "--font-jakarta", className: "" }),
}));

describe("root layout", () => {
  it("sets the application title", () => {
    expect(metadata.title).toBe("Finance AI-Native");
  });

  it("uses the canonical host as metadataBase", () => {
    expect(metadata.metadataBase?.toString()).toBe("https://financial.matsuf.dev/");
  });
});
