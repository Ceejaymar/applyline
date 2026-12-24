import type { Metadata } from "next";

import { AppShell } from "@/components/app/app-shell";
import { StoragePersistenceManager } from "@/components/app/storage-persistence-manager";
import { ThemeProvider } from "@/components/app/theme-provider";
import { Toaster } from "@/components/app/toaster";
import { JobDrawer } from "@/features/jobs/job-drawer";
import { BoardDataProvider } from "@/lib/use-jobs";

import "./globals.css";

export const metadata: Metadata = {
  title: "Applyline",
  description: "A local-first job application tracker.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <StoragePersistenceManager />
          <BoardDataProvider>
            <AppShell>{children}</AppShell>
            <JobDrawer />
          </BoardDataProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
