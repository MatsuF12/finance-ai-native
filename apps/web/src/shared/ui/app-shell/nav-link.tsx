"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn.util";

interface NavLinkProps {
  href: string;
  label?: string;
  className?: string;
  children: ReactNode;
}

export function NavLink({ href, label, className, children }: NavLinkProps) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
  return (
    <Link href={href} aria-label={label} aria-current={active ? "page" : undefined} className={cn("group", className)}>
      {children}
    </Link>
  );
}
