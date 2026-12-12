import { readdir, readFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("FS-13: web reaches the API only through its typed contract", () => {
  it("FS-13 negative test: no file under apps/web/src imports apps/api except `import type { AppType }`", async () => {
    const files = await listSourceFiles(WEB_SRC);
    expect(files.length).toBeGreaterThan(0);

    const violations: string[] = [];
    for (const file of files) {
      violations.push(...(await findApiImportViolations(file)));
    }

    expect(violations).toEqual([]);
  });
});

async function findApiImportViolations(file: string): Promise<string[]> {
  const source = await readFile(file, "utf8");
  const where = relative(WEB_SRC, file);
  const violations: string[] = [];

  for (const [, header = "", specifier = ""] of source.matchAll(STATEMENT_PATTERN)) {
    if (!isApiSpecifier(specifier, file)) continue;
    if (!ALLOWED_HEADER_PATTERN.test(header.trim())) {
      violations.push(`${where} imports "${specifier}" (header: ${header.trim()})`);
    }
  }
  for (const match of source.matchAll(BARE_PATTERN)) {
    const specifier = match[1] ?? match[2] ?? "";
    if (isApiSpecifier(specifier, file)) violations.push(`${where} imports "${specifier}" (bare)`);
  }

  return violations;
}

function isApiSpecifier(specifier: string, file: string): boolean {
  if (specifier === API_PACKAGE || specifier.startsWith(`${API_PACKAGE}/`)) return true;
  if (!specifier.startsWith(".")) return false;

  const target = resolve(dirname(file), specifier);
  return target === API_SRC || target.startsWith(`${API_SRC}${sep}`);
}

async function listSourceFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return listSourceFiles(path);
      return SOURCE_EXTENSIONS.some((extension) => entry.name.endsWith(extension)) ? [path] : [];
    }),
  );
  return nested.flat();
}

// Static import/export ... from "x", side-effect import "x", and dynamic import("x") or require("x").
const STATEMENT_PATTERN = /\b(?:import|export)\b([^'";]*?)\bfrom\s*["']([^"']+)["']/g;
const BARE_PATTERN = /\bimport\s*["']([^"']+)["']|\b(?:import|require)\(\s*["']([^"']+)["']\s*\)/g;
const ALLOWED_HEADER_PATTERN = /^type\s*\{\s*AppType\s*\}$/;
const API_PACKAGE = "@finance/api";
const API_SRC = resolve(fileURLToPath(new URL("../../../", import.meta.url)));
const WEB_SRC = resolve(fileURLToPath(new URL("../../../../../web/src", import.meta.url)));
const SOURCE_EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs"];
