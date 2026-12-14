import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("FS-14: canonical host is financial.matsuf.dev", () => {
  it("FS-14 negative test: no repo file references the retired host", async () => {
    const files = await listRepoFiles(REPO_ROOT);
    expect(files.length).toBeGreaterThan(0);

    const hits: string[] = [];
    for (const file of files) {
      if (RETIRED_HOST.test(await readFile(file, "utf8"))) hits.push(relative(REPO_ROOT, file));
    }

    expect(hits).toEqual([]);
  });

  it("web config exports the canonical APP_URL", async () => {
    const source = await readFile(WEB_CONFIG, "utf8");

    expect(source).toContain('export const APP_URL = "https://financial.matsuf.dev";');
  });
});

async function listRepoFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : listRepoFiles(path);
      return SKIPPED_FILES.has(entry.name) ? [] : [path];
    }),
  );
  return nested.flat();
}

const REPO_ROOT = resolve(fileURLToPath(new URL("../../../../../../", import.meta.url)));
const WEB_CONFIG = resolve(REPO_ROOT, "apps/web/src/shared/config/app.config.ts");
const RETIRED_HOST = /finance\.matsuf\.dev/;
const SKIPPED_DIRS = new Set(["node_modules", ".git", "dist", ".next", ".wrangler", "coverage"]);
const SKIPPED_FILES = new Set(["pnpm-lock.yaml"]);
