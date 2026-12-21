import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openDocumentRag } from "@/domains/rag/sources/user-documents/open-document-rag";

describe("openDocumentRag", () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "rag-open-"));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(directory, { recursive: true, force: true });
  });

  it("não abre o índice quando a configuração de embeddings é inválida", () => {
    const path = join(directory, "rag.sqlite");
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const deps = openDocumentRag({ RAG_INDEX_PATH: path, OLLAMA_URL: "não é uma url" });

    expect(deps).toBeUndefined();
    expect(existsSync(path)).toBe(false);
  });
});
