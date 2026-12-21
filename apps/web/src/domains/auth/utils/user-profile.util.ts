import type { User } from "@supabase/supabase-js";
import type { UserProfile } from "@/domains/auth/types/auth.types";

export function toUserProfile(user: User): UserProfile {
  const metadata = user.user_metadata;
  const name = firstFilled(metadata.full_name, metadata.name) ?? user.email ?? "";
  return { name, email: user.email ?? "" };
}

export function firstNameOf(name: string): string {
  if (name.includes("@")) return "";
  return name.trim().split(/\s+/)[0] ?? "";
}

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0];
  if (!first) return "?";
  const last = words.length > 1 ? words[words.length - 1]?.[0] : undefined;
  return `${first}${last ?? ""}`.toUpperCase();
}

function firstFilled(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  return null;
}
