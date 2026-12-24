import { PipelineGraph } from "@/features/metrics/pipeline-graph";
import type { PipelineMetrics } from "@/features/metrics/pipeline-metrics";
import { PipelineStack } from "@/features/metrics/pipeline-stack";
import { getPipelineStages } from "@/features/metrics/pipeline-stages";

function PipelineStatPills({ pipeline }: { pipeline: PipelineMetrics }) {
  const pills = [
    { label: "Applied", value: String(pipeline.appliedCount) },
    { label: "Interview rate", value: `${pipeline.interviewRate}%` },
    { label: "Offer rate", value: `${pipeline.offerRate}%` },
    { label: "Pending", value: String(pipeline.pendingAppliedCount) },
    { label: "Rejected", value: String(pipeline.rejectedCount) },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {pills.map((pill) => (
        <div
          className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs"
          key={pill.label}
        >
          <span className="text-muted-foreground">{pill.label}</span>
          <span className="font-semibold tabular-nums">{pill.value}</span>
        </div>
      ))}
    </div>
  );
}

export function PipelineView({ pipeline }: { pipeline: PipelineMetrics }) {
  if (pipeline.appliedCount === 0) {
    return (
      <div className="grid min-h-60 place-items-center rounded-lg border border-dashed bg-card/70 p-8 text-center">
        <p className="max-w-xs text-sm text-muted-foreground">
          Pipeline insights appear once jobs move into Applied or later.
        </p>
      </div>
    );
  }

  const stages = getPipelineStages(pipeline);

  return (
    <div className="grid gap-5">
      <PipelineStatPills pipeline={pipeline} />
      <section className="rounded-lg border bg-card p-5 shadow-sm sm:p-6 lg:p-8">
        <header className="mb-5 lg:mb-6">
          <h2 className="text-sm font-semibold">Pipeline map</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            How applications branch from Applied through each outcome.
          </p>
        </header>
        <div className="hidden md:block">
          <PipelineGraph stages={stages} />
        </div>
        <div className="md:hidden">
          <PipelineStack stages={stages} />
        </div>
        <p className="mt-5 text-[10px] text-muted-foreground/70 lg:mt-6">
          Interview and Offer counts include jobs that ever reached that stage.
        </p>
      </section>
    </div>
  );
}
