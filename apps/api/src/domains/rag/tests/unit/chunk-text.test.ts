import { describe, expect, it } from "vitest";
import { chunkText } from "@/domains/rag/chunking/chunk-text";

const lines = (count: number) => Array.from({ length: count }, (_, i) => `linha${i}\n`).join("");

describe("chunkText", () => {
  it("repete o início do chunk anterior conforme a sobreposição", () => {
    const result = chunkText(lines(6), { maxChars: 15, overlapChars: 7 });

    expect(result).toEqual({
      ok: true,
      value: [
        { index: 0, text: "linha0\nlinha1\n", start: 0, end: 14 },
        { index: 1, text: "linha1\nlinha2\n", start: 7, end: 21 },
        { index: 2, text: "linha2\nlinha3\n", start: 14, end: 28 },
        { index: 3, text: "linha3\nlinha4\n", start: 21, end: 35 },
        { index: 4, text: "linha4\nlinha5\n", start: 28, end: 42 },
      ],
    });
  });

  it("sem sobreposição, cada linha entra em um único chunk", () => {
    const result = chunkText(lines(4), { maxChars: 14, overlapChars: 0 });

    expect(result.ok && result.value.map((chunk) => chunk.text)).toEqual(["linha0\nlinha1\n", "linha2\nlinha3\n"]);
  });

  it("nenhum chunk passa de maxChars e cada um começa no início de uma linha", () => {
    const text = "curta\n" + "x".repeat(19) + "\nmédia linha\n" + "y".repeat(7);
    const result = chunkText(text, { maxChars: 20, overlapChars: 5 });
    if (!result.ok) throw new Error("expected chunks");

    for (const chunk of result.value) {
      expect(chunk.text.length).toBeLessThanOrEqual(20);
      expect(text.slice(chunk.start, chunk.end)).toBe(chunk.text);
      expect(chunk.start === 0 || text[chunk.start - 1] === "\n").toBe(true);
    }
  });

  it("divide uma linha maior que maxChars em pedaços", () => {
    const result = chunkText("x".repeat(25), { maxChars: 10, overlapChars: 0 });

    expect(result.ok && result.value.map((chunk) => chunk.text.length)).toEqual([10, 10, 5]);
  });

  it("corta linha longa na última quebra de espaço antes do limite", () => {
    const result = chunkText("aaaaa bbbbb ccccc ddddd", { maxChars: 12, overlapChars: 0 });

    expect(result.ok && result.value.map((chunk) => chunk.text)).toEqual(["aaaaa bbbbb ", "ccccc ddddd"]);
  });

  it("texto vazio ou só com espaços não gera chunks", () => {
    expect(chunkText("", { maxChars: 10, overlapChars: 2 })).toEqual({ ok: true, value: [] });
    expect(chunkText("  \n \n\t\n", { maxChars: 10, overlapChars: 2 })).toEqual({ ok: true, value: [] });
  });

  it("rejeita opções inválidas", () => {
    expect(chunkText("abc", { maxChars: 10, overlapChars: 10 })).toMatchObject({
      ok: false,
      error: { code: "invalid-chunk-options" },
    });
    expect(chunkText("abc", { maxChars: 0, overlapChars: 0 })).toMatchObject({
      ok: false,
      error: { code: "invalid-chunk-options" },
    });
  });
});
