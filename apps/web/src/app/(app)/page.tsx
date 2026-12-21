import { firstNameOf, toUserProfile } from "@/domains/auth";
import { currentCompetenceMonth, DashboardScreen } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function HomePage() {
  const session = await getServerSession();
  const firstName = session === null ? null : firstNameOf(toUserProfile(session.user).name);
  return (
    <main>
      <DashboardScreen
        competenceMonth={currentCompetenceMonth()}
        token={session?.access_token ?? null}
        firstName={firstName === "" ? null : firstName}
      />
    </main>
  );
}
