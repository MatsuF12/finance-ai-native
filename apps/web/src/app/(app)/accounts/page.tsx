import { AccountsScreen } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function AccountsPage() {
  const session = await getServerSession();
  return (
    <main>
      <AccountsScreen token={session?.access_token ?? null} />
    </main>
  );
}
