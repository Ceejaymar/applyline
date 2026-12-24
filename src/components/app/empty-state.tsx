import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type EmptyStateProps = {
  action?: ReactNode;
  description: string;
  icon?: LucideIcon;
  title: string;
};

/** Fills the space where a page's content would be. */
export function EmptyState({ action, description, icon: Icon, title }: EmptyStateProps) {
  return (
    <section className="grid min-h-80 place-items-center rounded-lg border border-dashed bg-card/70 p-8 text-center">
      <div className="grid place-items-center gap-3">
        {Icon ? (
          <div className="grid size-11 place-items-center rounded-md bg-secondary">
            <Icon className="size-5 text-muted-foreground" />
          </div>
        ) : null}
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
        </div>
        {action}
      </div>
    </section>
  );
}

/** A one-line placeholder for an empty section within a page or dialog. */
export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-dashed bg-background/55 p-3 text-sm text-muted-foreground">
      {children}
    </p>
  );
}
