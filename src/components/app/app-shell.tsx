import type { ReactNode } from "react";
import { BriefcaseBusiness, ChartPie, Settings, Users } from "lucide-react";

import { NavLink } from "@/components/app/nav-link";
import { ThemeToggle } from "@/components/app/theme-toggle";

const navItems = [
  { href: "/", label: "Board", icon: BriefcaseBusiness },
  { href: "/metrics", label: "Metrics", icon: ChartPie },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
];

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <header className="sticky top-0 z-40 shrink-0 border-b bg-background/94 backdrop-blur">
        <div className="flex h-14 items-center gap-2 px-5 sm:gap-4">
          <div className="flex items-center gap-2 sm:min-w-44">
            <div
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-md bg-primary text-sm font-bold text-primary-foreground"
            >
              AL
            </div>
            <span className="text-base font-semibold tracking-normal">Applyline</span>
          </div>
          <nav className="flex flex-1 items-center gap-1" aria-label="Primary">
            {navItems.map((item) => (
              <NavLink href={item.href} key={item.href}>
                <item.icon
                  aria-hidden="true"
                  className="size-5"
                  fill="currentColor"
                  fillOpacity={0.25}
                />
                <span className="sr-only sm:not-sr-only">{item.label}</span>
              </NavLink>
            ))}
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-auto px-5 py-5">{children}</main>
    </div>
  );
}
