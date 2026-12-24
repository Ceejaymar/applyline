import { Activity } from "lucide-react";

import type { MetricsSummary } from "@/features/metrics/metrics";
import { Panel } from "@/features/metrics/panel";

export function ResponseStats({ metrics }: { metrics: MetricsSummary }) {
  const stats = [
    {
      label: "Applied",
      value: metrics.appliedJobCount,
      sub: null,
    },
    {
      label: "Responded",
      value: metrics.respondedJobCount,
      sub: metrics.appliedJobCount > 0 ? `${metrics.responseRate}%` : null,
    },
    {
      label: "Pending",
      value: metrics.pendingCount,
      sub: null,
    },
    {
      label: "Silent",
      value: metrics.noResponseCount,
      sub: null,
    },
  ];

  return (
    <Panel icon={Activity} title="Breakdown">
      <div className="grid grid-cols-2 gap-x-6 gap-y-5">
        {stats.map((stat) => (
          <div className="grid gap-0.5" key={stat.label}>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
            <p className="text-xl font-semibold tabular-nums">{stat.value}</p>
            {stat.sub ? (
              <p className="text-[11px] text-muted-foreground">{stat.sub} response rate</p>
            ) : null}
          </div>
        ))}
      </div>
    </Panel>
  );
}
