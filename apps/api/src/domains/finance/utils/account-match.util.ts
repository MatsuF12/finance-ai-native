interface NamedAccount {
  id: string;
  name: string;
}

const MIN_COUNTERPART_NAME_LENGTH = 6;

export function suggestCounterpart(description: string, otherAccounts: NamedAccount[]): string | null {
  const text = wordsOf(description);
  const matches = otherAccounts.filter((account) => namesIn(text, account.name));
  return matches.length === 1 ? (matches[0]?.id ?? null) : null;
}

function namesIn(text: string, name: string): boolean {
  const label = wordsOf(name);
  return label.length >= MIN_COUNTERPART_NAME_LENGTH && ` ${text} `.includes(` ${label} `);
}

function wordsOf(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== "")
    .join(" ");
}
