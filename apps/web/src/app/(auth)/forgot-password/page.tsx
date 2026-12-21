import { ForgotPasswordForm } from "@/domains/auth";

interface ForgotPasswordPageProps {
  searchParams: Promise<{ erro?: string }>;
}

export default async function ForgotPasswordPage({ searchParams }: ForgotPasswordPageProps) {
  const { erro } = await searchParams;
  return <ForgotPasswordForm expired={erro === "link-expirado"} />;
}
