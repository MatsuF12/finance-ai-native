import { ImportsScreen } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function ImportsPage() {
  const session = await getServerSession();
  return (
    <main>
      <ImportsScreen token={session?.access_token ?? null} />
    </main>
  );
}
