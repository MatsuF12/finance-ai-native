import { BudgetScreen, currentCompetenceMonth } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function BudgetPage() {
  const session = await getServerSession();
  return (
    <main>
      <BudgetScreen competenceMonth={currentCompetenceMonth()} token={session?.access_token ?? null} />
    </main>
  );
}
