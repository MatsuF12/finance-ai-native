import { currentCompetenceMonth, TransactionsScreen } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const { novo } = await searchParams;
  const session = await getServerSession();
  return (
    <main>
      <TransactionsScreen
        competenceMonth={currentCompetenceMonth()}
        openForm={novo === "1"}
        token={session?.access_token ?? null}
      />
    </main>
  );
}
