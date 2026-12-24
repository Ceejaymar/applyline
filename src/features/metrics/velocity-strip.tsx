import { Timer } from "lucide-react";

import type { MetricsSummary } from "@/features/metrics/metrics";

export function VelocityStrip({ metrics }: { metrics: MetricsSummary }) {
  const stats = [
    {
      label: "Avg days to any response",
      value: metrics.avgDaysToFirstResponse,
      suffix: "d",
    },
    {
      label: "Avg days in current stage",
      value: metrics.averageDaysInCurrentStatus,
      suffix: "d",
    },
    {
      label: "Avg days to interview",
      value: metrics.avgDaysToInterview,
      suffix: "d",
    },
  ];

  return (
    <section className="rounded-lg border bg-card shadow-sm">
      <div className="flex items-stretch divide-x">
        {stats.map((stat) => (
          <div className="grid flex-1 gap-1 px-4 py-3.5" key={stat.label}>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Timer className="size-3 shrink-0" />
              {stat.label}
            </div>
            <p className="text-lg font-semibold tabular-nums">
              {stat.value !== null && stat.value !== undefined
                ? `${stat.value}${stat.suffix}`
                : "—"}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
