export type NavIconName =
  | "dashboard"
  | "bank"
  | "card"
  | "upload"
  | "sparkle"
  | "envelope"
  | "list"
  | "plus"
  | "transfer"
  | "user"
  | "pencil"
  | "bolt"
  | "logout"
  | "eye"
  | "eyeOff";

export interface NavItem {
  href: string;
  label: string;
  icon: NavIconName;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Painel", icon: "dashboard" },
  { href: "/accounts", label: "Contas", icon: "bank" },
  { href: "/cards", label: "Cartões", icon: "card" },
  { href: "/transactions", label: "Lançamentos", icon: "list" },
  { href: "/budget", label: "Orçamento", icon: "envelope" },
  { href: "/imports", label: "Importar PDF", icon: "upload" },
  { href: "/transfers", label: "Transferências", icon: "transfer" },
];

export const MOBILE_TAB_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Painel", icon: "dashboard" },
  { href: "/transactions", label: "Lançamentos", icon: "list" },
  { href: "/imports", label: "Importar", icon: "upload" },
];

export const MORE_ITEMS: readonly NavItem[] = [
  { href: "/accounts", label: "Contas", icon: "bank" },
  { href: "/cards", label: "Cartões", icon: "card" },
  { href: "/budget", label: "Orçamento", icon: "envelope" },
  { href: "/transfers", label: "Transferências", icon: "transfer" },
];
