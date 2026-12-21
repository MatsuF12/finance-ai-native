import { cardLook } from "@/domains/finance/utils/card-brand.util";
import { NavIcon } from "@/shared/ui/app-shell/nav-icon";

interface BankCardVisualProps {
  name: string;
  issuer: string | null;
}

export function BankCardVisual({ name, issuer }: BankCardVisualProps) {
  const { brand, premium } = cardLook(name, issuer);

  return (
    <div
      className="relative flex aspect-[1.8/1] flex-col justify-between overflow-hidden rounded-card p-4 shadow-soft"
      style={
        premium
          ? {
              backgroundImage: `linear-gradient(135deg, ${brand.shade} 0%, #14021F 100%)`,
              border: "1px solid #C9A227",
              color: brand.text,
            }
          : { backgroundImage: `linear-gradient(135deg, ${brand.base} 0%, ${brand.shade} 100%)`, color: brand.text }
      }
    >
      {premium ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: "linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.35) 50%, transparent 65%)",
          }}
        />
      ) : null}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-br from-white/15 to-transparent"
      />
      <div className="relative flex items-center justify-between">
        <span
          aria-hidden="true"
          className="flex size-9 items-center justify-center rounded-full bg-white shadow-soft"
          style={{ color: brand.icon }}
        >
          <NavIcon name="card" className="size-5" />
        </span>
        {premium ? (
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C9A227]">Ultravioleta</span>
        ) : null}
      </div>
      <div className="relative flex min-w-0 flex-col">
        <h2 className="truncate text-base font-semibold">{name}</h2>
        {issuer === null ? null : <span className="truncate text-sm">{issuer}</span>}
      </div>
    </div>
  );
}
