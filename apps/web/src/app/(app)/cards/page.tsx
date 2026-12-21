import { CardsScreen } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function CardsPage() {
  const session = await getServerSession();
  return (
    <main>
      <CardsScreen token={session?.access_token ?? null} />
    </main>
  );
}
