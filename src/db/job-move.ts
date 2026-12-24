import { isColumnStage, isSameStage, type ArchivedReason, type Job } from "@/lib/schemas";

import { sortJobsForPersistence } from "./utils";

const positionStep = 1000;

type PositionedJob = Pick<Job, "id" | "position" | "updatedAt">;

type JobMoveInput = {
  archivedReason?: ArchivedReason;
  columnId: string;
  job: Job;
  /** Every job currently in the target column. May include the job being moved. */
  targetColumnJobs: PositionedJob[];
  /** Index in the target column's manual order, not counting the moved job. */
  targetIndex?: number;
  timestamp: string;
};

export type JobMovePlan = {
  /** Changes for the moved job, including its new position. */
  jobUpdates: Partial<Job>;
  /** New positions for other jobs. Empty unless the column had to be renumbered. */
  repositions: Array<{ id: string; position: number }>;
};

function getPositionBetween(previous?: PositionedJob, next?: PositionedJob) {
  if (!previous && !next) {
    return positionStep;
  }

  if (previous && previous.position === undefined) {
    return undefined;
  }

  if (!next) {
    return previous!.position! + positionStep;
  }

  if (next.position === undefined) {
    // Jobs without a position sort last, so any finite position lands before them.
    return previous ? previous.position! + positionStep : positionStep;
  }

  if (!previous) {
    return next.position - positionStep;
  }

  const midpoint = (previous.position! + next.position) / 2;
  return midpoint > previous.position! && midpoint < next.position ? midpoint : undefined;
}

/**
 * Works out what a move changes, or returns null when the job is already there.
 *
 * The board uses this to show a move immediately and the database uses it to
 * save the move, so both always agree on the result.
 */
export function planJobMove({
  archivedReason,
  columnId,
  job,
  targetColumnJobs,
  targetIndex,
  timestamp,
}: JobMoveInput): JobMovePlan | null {
  const orderedJobs = targetColumnJobs.toSorted(sortJobsForPersistence);
  const otherJobs = orderedJobs.filter((targetJob) => targetJob.id !== job.id);
  const index = Math.max(0, Math.min(targetIndex ?? otherJobs.length, otherJobs.length));
  const isSameColumn = job.columnId === columnId;

  if (isSameColumn && orderedJobs.findIndex((targetJob) => targetJob.id === job.id) === index) {
    return null;
  }

  const positionBetween = getPositionBetween(otherJobs[index - 1], otherJobs[index]);
  const jobUpdates: Partial<Job> = {
    columnId,
    position: positionBetween ?? (index + 1) * positionStep,
    updatedAt: timestamp,
  };

  if (!isSameStage(job.columnId, columnId)) {
    jobUpdates.lastStatusChangedAt = timestamp;

    if (isColumnStage(columnId, "applied") && !job.appliedAt) {
      jobUpdates.appliedAt = timestamp;
    }

    if (isColumnStage(columnId, "rejected") && !job.rejectedAt) {
      jobUpdates.rejectedAt = timestamp;
    }

    if (isColumnStage(columnId, "archived")) {
      jobUpdates.archivedReason = archivedReason ?? job.archivedReason;
    } else if (isColumnStage(job.columnId, "archived")) {
      jobUpdates.archivedReason = undefined;
    }
  }

  return {
    jobUpdates,
    repositions:
      positionBetween === undefined
        ? otherJobs.map((otherJob, otherIndex) => ({
            id: otherJob.id,
            position: (otherIndex < index ? otherIndex + 1 : otherIndex + 2) * positionStep,
          }))
        : [],
  };
}
