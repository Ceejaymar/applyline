import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type PanelProps = {
  /** Sits at the right end of the heading row. */
  aside?: ReactNode;
  children: ReactNode;
  icon: LucideIcon;
  title: string;
};

export function Panel({ aside, children, icon: Icon, title }: PanelProps) {
  return (
    <section className="grid gap-4 rounded-lg border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-secondary text-muted-foreground">
          <Icon className="size-4" />
        </span>
        <h2 className="text-sm font-semibold">{title}</h2>
        {aside ? <span className="ml-auto text-xs text-muted-foreground">{aside}</span> : null}
      </div>
      {children}
    </section>
  );
}
