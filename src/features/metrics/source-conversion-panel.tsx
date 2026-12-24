import { Target } from "lucide-react";

import { EmptyNote } from "@/components/app/empty-state";
import type { SourceConversionDatum } from "@/features/metrics/metrics";
import { Panel } from "@/features/metrics/panel";
import { cn } from "@/lib/utils";

export function SourceConversionPanel({ items }: { items: SourceConversionDatum[] }) {
  return (
    <Panel icon={Target} title="Source quality">
      {items.length > 0 ? (
        <div className="grid gap-0">
          <div className="flex items-center gap-3 pb-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
            <span className="min-w-0 flex-1">Source</span>
            <span className="w-8 shrink-0 text-right tabular-nums">Apps</span>
            <span className="w-14 shrink-0 text-right">Int. rate</span>
          </div>
          {items.map((source) => (
            <div
              className="flex items-center gap-3 border-t py-2 text-sm first:border-t-0"
              key={source.id}
            >
              <span className="min-w-0 flex-1 truncate">{source.label}</span>
              <span className="w-8 shrink-0 text-right tabular-nums text-muted-foreground">
                {source.applied}
              </span>
              <span
                className={cn(
                  "w-14 shrink-0 text-right tabular-nums font-medium",
                  source.interviewRate === null
                    ? "text-muted-foreground"
                    : source.interviewRate > 0
                      ? "text-foreground"
                      : "text-muted-foreground",
                )}
              >
                {source.interviewRate !== null ? `${source.interviewRate}%` : "—"}
              </span>
            </div>
          ))}
          <p className="mt-2 text-[10px] text-muted-foreground/70">
            Rate shown for sources with 3+ applications.
          </p>
        </div>
      ) : (
        <EmptyNote>No source data yet.</EmptyNote>
      )}
    </Panel>
  );
}
