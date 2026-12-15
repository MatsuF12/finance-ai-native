import Link from "next/link";

const NAV_LINKS = [
  { href: "/", label: "Painel" },
  { href: "/cards", label: "Cartões" },
  { href: "/accounts", label: "Contas" },
  { href: "/imports", label: "Importar" },
  { href: "/assistant", label: "Assistente" },
];

export function AppHeader() {
  return (
    <header className="border-b p-4">
      <nav aria-label="Principal">
        <ul className="flex gap-4">
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href}>{link.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
