import { redirect } from "next/navigation";
import { ProfileScreen, toUserProfile } from "@/domains/auth";
import { getServerSession } from "@/infra/supabase-server";

export default async function ProfilePage() {
  const session = await getServerSession();
  if (!session) redirect("/login");
  return <ProfileScreen profile={toUserProfile(session.user)} />;
}
