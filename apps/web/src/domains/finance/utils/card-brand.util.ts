export interface CardBrandStyle {
  base: string;
  shade: string;
  text: string;
  icon: string;
}

export interface CardLook {
  brand: CardBrandStyle;
  premium: boolean;
}

const GRAPHITE: CardBrandStyle = { base: "#4A4A4A", shade: "#232323", text: "#FFFFFF", icon: "#171717" };
const NUBANK: CardBrandStyle = { base: "#820AD1", shade: "#4B057B", text: "#FFFFFF", icon: "#820AD1" };
const NUBANK_PATTERN = /\bnubank\b/;
const ULTRAVIOLETA_PATTERN = /\bultravioleta\b/;

const BRAND_RULES: Array<{ pattern: RegExp; style: CardBrandStyle }> = [
  { pattern: NUBANK_PATTERN, style: NUBANK },
  { pattern: /\bitau\b/, style: { base: "#EC7000", shade: "#D96700", text: "#171717", icon: "#EC7000" } },
  { pattern: /\bbradesco\b/, style: { base: "#CC092F", shade: "#7A041A", text: "#FFFFFF", icon: "#CC092F" } },
  { pattern: /\bsantander\b/, style: { base: "#EC0000", shade: "#780000", text: "#FFFFFF", icon: "#EC0000" } },
  {
    pattern: /\bbanco do brasil\b|\bbb\b/,
    style: { base: "#FCD500", shade: "#E8C400", text: "#171717", icon: "#0038A8" },
  },
  { pattern: /\bcaixa\b/, style: { base: "#005CA9", shade: "#003B6E", text: "#FFFFFF", icon: "#F7941D" } },
  { pattern: /\binter\b/, style: { base: "#FF7A00", shade: "#EB7000", text: "#171717", icon: "#FF7A00" } },
  { pattern: /\bc6\b/, style: { base: "#3A3A3A", shade: "#0A0A0A", text: "#FFFFFF", icon: "#0A0A0A" } },
  { pattern: /\bpicpay\b/, style: { base: "#21C25E", shade: "#1EB256", text: "#171717", icon: "#21C25E" } },
  { pattern: /\bmercado ?pago\b/, style: { base: "#009EE3", shade: "#0091D1", text: "#171717", icon: "#009EE3" } },
];

export function cardBrandStyle(issuer: string | null): CardBrandStyle {
  const normalized = normalizeIssuer(issuer);

  return BRAND_RULES.find((rule) => rule.pattern.test(normalized))?.style ?? GRAPHITE;
}

export function cardLook(name: string, issuer: string | null): CardLook {
  const ultravioleta = ULTRAVIOLETA_PATTERN.test(normalizeIssuer(name));
  const issuerIsNubank = NUBANK_PATTERN.test(normalizeIssuer(issuer));
  const issuerIsEmpty = normalizeIssuer(issuer) === "";

  if (ultravioleta && (issuerIsNubank || issuerIsEmpty)) return { brand: NUBANK, premium: true };
  return { brand: cardBrandStyle(issuer), premium: false };
}

function normalizeIssuer(issuer: string | null): string {
  return (issuer ?? "").normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
}
