import { toRate } from "@/features/metrics/metric-helpers";
import type { PipelineMetrics } from "@/features/metrics/pipeline-metrics";

export type PipelineStageId =
  | "applied"
  | "archived"
  | "interview"
  | "noResponse"
  | "offer"
  | "pending"
  | "rejected";

export type PipelineStage = {
  color?: string;
  count: number;
  id: PipelineStageId;
  isEmphasized?: boolean;
  label: string;
  /** Share of applied jobs. */
  percent: number | null;
};

/** What the pipeline map shows, shared by its wide and narrow layouts. */
export function getPipelineStages(
  pipeline: PipelineMetrics,
): Record<PipelineStageId, PipelineStage> {
  const [applied, interview, offer] = pipeline.funnelStages;
  const [rejected, noResponse, archived] = pipeline.outcomes;
  const { appliedCount, pendingAppliedCount } = pipeline;

  return {
    applied: {
      color: applied.color,
      count: appliedCount,
      id: "applied",
      isEmphasized: true,
      label: "Applied",
      percent: appliedCount === 0 ? null : 100,
    },
    pending: {
      color: applied.color,
      count: pendingAppliedCount,
      id: "pending",
      label: "Pending",
      percent: appliedCount === 0 ? null : toRate(pendingAppliedCount, appliedCount),
    },
    interview: {
      color: interview.color,
      count: pipeline.interviewReachedCount,
      id: "interview",
      label: "Interview",
      percent: pipeline.interviewRate,
    },
    noResponse: {
      color: noResponse.color,
      count: pipeline.noResponseCount,
      id: "noResponse",
      label: "No Response",
      percent: pipeline.noResponseRate,
    },
    rejected: {
      color: rejected.color,
      count: pipeline.rejectedCount,
      id: "rejected",
      label: "Rejected",
      percent: pipeline.rejectionRate,
    },
    archived: {
      color: archived.color,
      count: pipeline.archivedCount,
      id: "archived",
      label: "Archived",
      percent: pipeline.archivedRate,
    },
    offer: {
      color: offer.color,
      count: pipeline.offerCount,
      id: "offer",
      isEmphasized: true,
      label: "Offer",
      percent: pipeline.offerRate,
    },
  };
}

export function getStageAriaLabel({ count, label, percent }: PipelineStage) {
  const jobs = `${count} ${count === 1 ? "job" : "jobs"}`;

  return percent === null
    ? `${label}, ${jobs}`
    : `${label}, ${jobs}, ${percent} percent of applied`;
}
