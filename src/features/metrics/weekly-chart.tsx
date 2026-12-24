import { CalendarDays } from "lucide-react";

import type { WeeklyDatum } from "@/features/metrics/metrics";
import { Panel } from "@/features/metrics/panel";
import { cn } from "@/lib/utils";

export function WeeklyChart({ data }: { data: WeeklyDatum[] }) {
  const maxCount = Math.max(1, ...data.map((d) => d.count));

  return (
    <Panel aside="last 12 weeks" icon={CalendarDays} title="Weekly applications">
      <div className="flex items-end gap-1" style={{ height: "6rem" }}>
        {data.map((week) => {
          const isEmpty = week.count === 0;
          const heightPct = isEmpty ? 4 : Math.max(8, (week.count / maxCount) * 100);
          return (
            <div
              className="group relative flex flex-1 flex-col justify-end"
              key={week.weekStart}
              style={{ height: "100%" }}
              title={`${week.weekLabel}: ${week.count} application${week.count === 1 ? "" : "s"}`}
            >
              <div
                className={cn(
                  "w-full rounded-sm transition-colors duration-100",
                  isEmpty
                    ? "bg-secondary"
                    : "bg-primary/55 group-hover:bg-primary/80",
                )}
                style={{ height: `${heightPct}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>{data[0]?.weekLabel}</span>
        <span>{data[Math.floor(data.length / 2)]?.weekLabel}</span>
        <span>{data[data.length - 1]?.weekLabel}</span>
      </div>
    </Panel>
  );
}
