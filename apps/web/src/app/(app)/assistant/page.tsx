import { AssistantChat } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function AssistantPage() {
  const session = await getServerSession();
  return (
    <main>
      <AssistantChat token={session?.access_token ?? null} variant="page" />
    </main>
  );
}
