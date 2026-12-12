// The web app reads these declarations from its own program, where `@/*` points at apps/web/src.
// Rewrite `@/` to relative paths so the API types resolve the same way in every consumer.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = fileURLToPath(new URL("../dist/", import.meta.url));
const ALIAS_PATTERN = /(["'])@\/([^"']+)\1/g;

for (const file of await listDeclarations(DIST)) {
  const source = await readFile(file, "utf8");
  const rewritten = source.replace(ALIAS_PATTERN, (_, quote, target) => {
    const path = relative(dirname(file), join(DIST, target)).split(sep).join("/");
    const specifier = path === "" || path.startsWith("..") ? path || "." : `./${path}`;
    return `${quote}${specifier}${quote}`;
  });
  if (rewritten !== source) await writeFile(file, rewritten);
}

async function listDeclarations(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return listDeclarations(path);
      return entry.name.endsWith(".d.ts") ? [path] : [];
    }),
  );
  return nested.flat();
}
