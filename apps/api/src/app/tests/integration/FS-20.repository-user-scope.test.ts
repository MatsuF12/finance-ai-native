import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Every table with tenant data. "user" is the identity table itself, so it has no user_id to filter by.
const TENANT_TABLES = [
  "account",
  "card",
  "transaction",
  "pdf_import",
  "pdf_import_line",
  "category_history",
  "budget",
  "category_budget",
  "installment_plan",
  "installment",
  "statement",
  "reserve_movement",
  "transfer",
  "financial_summary",
];

// The cron reads owner ids across tenants (ADR-046). These constants are the only SQL allowed without user_id.
const CRON_LISTINGS: Record<string, string[]> = {
  "budget.repository.ts": ["OWNER_IDS_SQL"],
  "summary.repository.ts": ["OWNER_IDS_SQL"],
};

const DOMAINS_DIR = fileURLToPath(new URL("../../../domains", import.meta.url));
const SQL_VERB = /\b(SELECT|UPDATE|DELETE|INSERT)\b/;
const TENANT_TABLE = new RegExp(`\\b(${TENANT_TABLES.join("|")})\\b`);
const USER_SCOPE = /\buser_id\b/;
// Matches a template literal, with its name when it is a const declaration.
const TEMPLATE_LITERAL = /(?:const\s+(\w+)\s*=\s*)?`([^`]*)`/g;

interface SqlString {
  file: string;
  name: string | undefined;
  sql: string;
}

describe("FS-20: repository SQL is scoped by user_id", () => {
  it("FS-20 negative test: SQL on a tenant table without user_id fails, except the cron listings (ADR-046)", () => {
    const sqlStrings = repositorySqlStrings();

    expect(sqlStrings.length).toBeGreaterThan(50);
    const violations = sqlStrings.filter(isUnscoped).map((entry) => `${entry.file}: ${entry.sql.slice(0, 80)}`);
    expect(violations).toEqual([]);
  });
});

function isUnscoped(entry: SqlString): boolean {
  if (!SQL_VERB.test(entry.sql) || !TENANT_TABLE.test(entry.sql)) return false;
  if (USER_SCOPE.test(entry.sql)) return false;
  return !(entry.name !== undefined && (CRON_LISTINGS[entry.file]?.includes(entry.name) ?? false));
}

function repositorySqlStrings(): SqlString[] {
  const found: SqlString[] = [];
  for (const domain of readdirSync(DOMAINS_DIR, { withFileTypes: true })) {
    if (!domain.isDirectory()) continue;
    const repositoriesDir = join(DOMAINS_DIR, domain.name, "repositories");
    if (!existsSync(repositoriesDir)) continue;
    for (const file of readdirSync(repositoriesDir).filter((name) => name.endsWith(".ts"))) {
      found.push(...sqlStringsIn(file, readFileSync(join(repositoriesDir, file), "utf8")));
    }
  }
  return found;
}

function sqlStringsIn(file: string, source: string): SqlString[] {
  return [...source.matchAll(TEMPLATE_LITERAL)].map((match) => ({
    file,
    name: match[1],
    sql: match[2] ?? "",
  }));
}
