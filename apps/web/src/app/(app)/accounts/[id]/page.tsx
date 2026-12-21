import { AccountDetailScreen, currentCompetenceMonth } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function AccountDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession();
  return (
    <main>
      <AccountDetailScreen
        accountId={id}
        competenceMonth={currentCompetenceMonth()}
        token={session?.access_token ?? null}
      />
    </main>
  );
}
