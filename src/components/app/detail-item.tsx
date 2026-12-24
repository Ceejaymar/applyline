import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type DetailItemProps = {
  dimmed?: boolean;
  icon?: ReactNode;
  label: string;
  title?: string;
  value?: string;
};

export function DetailItem({ dimmed, icon, label, title, value }: DetailItemProps) {
  return (
    <div className={cn("grid gap-1 rounded-md border bg-background/55 p-3", dimmed && "opacity-50")}>
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="flex min-h-5 min-w-0 items-center gap-2 text-sm" title={title}>
        {icon}
        <span className="min-w-0 break-words">{value || "Not set"}</span>
      </span>
    </div>
  );
}
