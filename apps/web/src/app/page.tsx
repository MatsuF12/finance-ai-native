import { currentCompetenceMonth, DashboardScreen } from "@/domains/finance";

// The dashboard is the first screen (FS-09). No session yet: the Supabase login is not decided, so token is null.
export default function HomePage() {
  return (
    <main className="p-8">
      <DashboardScreen competenceMonth={currentCompetenceMonth()} token={null} />
    </main>
  );
}
