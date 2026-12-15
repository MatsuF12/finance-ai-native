import { AssistantChat } from "@/domains/finance";

// No session yet: the login is not decided, so token is null and the screen asks the user to sign in.
export default function AssistantPage() {
  return (
    <main className="p-8">
      <AssistantChat token={null} />
    </main>
  );
}
