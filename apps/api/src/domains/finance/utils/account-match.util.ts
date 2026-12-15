interface NamedAccount {
  id: string;
  name: string;
}

// Decided 2026-12-15, see pendencias-em-aberto.md (A3). Shorter names such as "Conta" never suggest.
const MIN_COUNTERPART_NAME_LENGTH = 6;

// The other account of the user that the line text names, as whole words (decision 2026-12-14 15:05).
// Only the account name counts, never the institution. Zero or several candidates suggest nothing.
export function suggestCounterpart(description: string, otherAccounts: NamedAccount[]): string | null {
  const text = wordsOf(description);
  const matches = otherAccounts.filter((account) => namesIn(text, account.name));
  return matches.length === 1 ? (matches[0]?.id ?? null) : null;
}

function namesIn(text: string, name: string): boolean {
  const label = wordsOf(name);
  return label.length >= MIN_COUNTERPART_NAME_LENGTH && ` ${text} `.includes(` ${label} `);
}

// Lower case, no accents, single spaces between words. Whole-word matching is then a padded substring match.
function wordsOf(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== "")
    .join(" ");
}
