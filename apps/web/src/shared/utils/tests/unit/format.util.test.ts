import { describe, expect, it } from "vitest";
import { formatMoney } from "@/shared/utils/format.util";

describe("formatMoney", () => {
  it("formats integer cents as pt-BR reais with thousands dots", () => {
    expect(formatMoney(482050)).toBe("R$ 4.820,50");
    expect(formatMoney(5)).toBe("R$ 0,05");
    expect(formatMoney(0)).toBe("R$ 0,00");
  });

  it("keeps the minus sign in front of the currency", () => {
    expect(formatMoney(-1334)).toBe("-R$ 13,34");
  });
});
