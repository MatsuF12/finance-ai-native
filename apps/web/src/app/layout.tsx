import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/app/globals.css";
import { AppHeader } from "@/shared/ui/app-header";
import { APP_URL } from "@/shared/config/app.config";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: "Finance AI-Native",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <AppHeader />
        {children}
      </body>
    </html>
  );
}
