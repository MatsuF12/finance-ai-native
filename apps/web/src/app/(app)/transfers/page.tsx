import { TransfersScreen } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function TransfersPage() {
  const session = await getServerSession();
  return (
    <main>
      <TransfersScreen token={session?.access_token ?? null} />
    </main>
  );
}
