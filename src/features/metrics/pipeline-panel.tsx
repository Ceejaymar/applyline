import { ChevronRight, TrendingUp } from "lucide-react";

import type { MetricsSummary } from "@/features/metrics/metrics";
import { Panel } from "@/features/metrics/panel";
import { cn } from "@/lib/utils";

function FunnelStep({
  barClass = "bg-primary/55",
  count,
  dimmed,
  label,
  max,
  rate,
}: {
  barClass?: string;
  count: number;
  dimmed?: boolean;
  label: string;
  max: number;
  rate?: number;
}) {
  const width = max > 0 ? `${Math.max(2, (count / max) * 100)}%` : "2%";

  return (
    <div className={cn("grid gap-1.5", dimmed && "opacity-40")}>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">
          {count}
          {rate !== undefined ? (
            <span className="ml-1.5 text-xs text-muted-foreground">({rate}%)</span>
          ) : null}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
        <div className={cn("h-full rounded-full", barClass)} style={{ width }} />
      </div>
    </div>
  );
}

export function PipelinePanel({
  metrics,
  onViewPipeline,
}: {
  metrics: MetricsSummary;
  onViewPipeline?: () => void;
}) {
  const noApplied = metrics.appliedJobCount === 0;

  return (
    <Panel aside={`${metrics.totalJobs} tracked`} icon={TrendingUp} title="Pipeline">
      <div className="grid gap-3">
        <FunnelStep
          barClass="bg-teal-500/50"
          count={metrics.appliedJobCount}
          label="Applied"
          max={metrics.appliedJobCount}
        />
        <FunnelStep
          barClass="bg-blue-500/50"
          count={metrics.interviewJobCount}
          dimmed={noApplied}
          label="Interview"
          max={metrics.appliedJobCount}
          rate={noApplied ? undefined : metrics.interviewRate}
        />
        <FunnelStep
          barClass="bg-emerald-500/50"
          count={metrics.offerJobCount}
          dimmed={noApplied}
          label="Offer"
          max={metrics.appliedJobCount}
          rate={noApplied ? undefined : metrics.offerRate}
        />
        <hr className="border-border" />
        <FunnelStep
          barClass="bg-rose-500/45"
          count={metrics.rejectionCount}
          dimmed={noApplied}
          label="Rejected"
          max={metrics.appliedJobCount}
        />
        <FunnelStep
          barClass="bg-amber-500/45"
          count={metrics.noResponseCount}
          dimmed={noApplied}
          label="No Response"
          max={metrics.appliedJobCount}
        />
      </div>
      {onViewPipeline ? (
        <div className="border-t pt-3">
          <button
            className="flex items-center gap-0.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            onClick={onViewPipeline}
            type="button"
          >
            View full pipeline
            <ChevronRight className="size-3" />
          </button>
        </div>
      ) : null}
    </Panel>
  );
}
