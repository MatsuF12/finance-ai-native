import { ImportsScreen } from "@/domains/finance";

// No session yet: the login is not decided, so token is null and the screen asks the user to sign in.
export default function ImportsPage() {
  return (
    <main className="p-8">
      <ImportsScreen token={null} />
    </main>
  );
}
