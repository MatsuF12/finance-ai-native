import Link from "next/link";
import { SignOutButton } from "@/domains/auth/components/sign-out-button";
import { UserAvatar } from "@/domains/auth/components/user-avatar";
import type { UserProfile } from "@/domains/auth/types/auth.types";

interface ProfileScreenProps {
  profile: UserProfile;
}

export function ProfileScreen({ profile }: ProfileScreenProps) {
  return (
    <section aria-labelledby="profile-title" className="flex max-w-xl flex-col gap-6">
      <header className="flex flex-col gap-3">
        <Link href="/" className="self-start text-sm font-medium text-primary hover:underline">
          Voltar ao painel
        </Link>
        <h1 id="profile-title" className="font-headline text-2xl font-bold tracking-tight md:text-3xl">
          Meu perfil
        </h1>
      </header>

      <div className="flex items-center gap-4 rounded-tile bg-surface-raised p-5 shadow-soft">
        <UserAvatar name={profile.name} size="lg" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="truncate text-base font-semibold">{profile.name}</p>
          <p className="truncate text-sm text-muted">{profile.email}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 rounded-tile bg-surface-raised p-5 shadow-soft">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold">Sessão</p>
          <p className="text-sm text-muted">Sessão iniciada neste dispositivo.</p>
        </div>
        <SignOutButton className="self-start" />
      </div>
    </section>
  );
}
