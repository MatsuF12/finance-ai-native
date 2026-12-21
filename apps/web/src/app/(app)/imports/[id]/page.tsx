import { ImportReviewScreen } from "@/domains/finance";
import { getServerSession } from "@/infra/supabase-server";

export default async function ImportReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession();
  return (
    <main>
      <ImportReviewScreen importId={id} token={session?.access_token ?? null} />
    </main>
  );
}
