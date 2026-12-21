import { CardDetailScreen } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function CardDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession();
  return (
    <main>
      <CardDetailScreen cardId={id} token={session?.access_token ?? null} />
    </main>
  );
}
