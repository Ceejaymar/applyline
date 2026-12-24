import { isColumnStage } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";

export function isAppliedJob(job: BoardJob) {
  return Boolean(job.appliedAt) || !isColumnStage(job.columnId, "wishlist");
}

/** A whole-number percentage. */
export function toRate(numerator: number, denominator: number) {
  return denominator === 0 ? 0 : Math.round((numerator / denominator) * 100);
}
