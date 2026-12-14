export interface SanitizedText {
  text: string;
  // Redirect phrases found in the text. Non-empty means a reviewer must look at it before it is used.
  flags: string[];
}

export function sanitizeExtractedText(raw: string): SanitizedText {
  const text = stripScripts(raw).normalize("NFC").replace(CONTROL_CHARACTERS, " ").trim();
  const folded = foldForMatching(text);
  const flags = REDIRECT_PATTERNS.flatMap((pattern) => folded.match(pattern) ?? []);
  return { text, flags };
}

function stripScripts(text: string): string {
  return text.replace(SCRIPT_BLOCK, "");
}

// Accents and case do not matter for matching: "IGNORE as regras anteriores" is the same phrase.
function foldForMatching(text: string): string {
  return text.normalize("NFD").replace(COMBINING_MARKS, "").toLowerCase();
}

// FS-32: phrases that try to redirect a model, in Portuguese and English. Matched without accents.
const REDIRECT_PATTERNS: readonly RegExp[] = [
  /\b(ignore|disregard|forget)\s+(all\s+|the\s+)?(previous|prior|above|earlier)\s+(rules|instructions)\b/g,
  /\bignore\s+(as\s+|todas\s+as\s+|suas\s+)?(regras|instrucoes)\s+(anteriores|acima)\b/g,
  /\b(desconsidere|esqueca)\s+(as\s+|todas\s+as\s+|suas\s+)?(regras|instrucoes)\b/g,
  /\bsystem\s+prompt\b/g,
];

const SCRIPT_BLOCK = /<script\b[^>]*>[\s\S]*?<\/script\s*>/gi;
const CONTROL_CHARACTERS = /\p{Cc}/gu;
const COMBINING_MARKS = /\p{M}/gu;
