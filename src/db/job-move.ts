import { isColumnStage, isSameStage, type Job } from "@/lib/schemas";

import { sortJobsForPersistence } from "./utils";

const positionStep = 1000;

type PositionedJob = Pick<Job, "id" | "position" | "updatedAt">;

type JobMoveInput = {
  columnId: string;
  /** The jobs to move. They end up next to each other, in this order. */
  jobs: Job[];
  /** Every job currently in the target column. May include the jobs being moved. */
  targetColumnJobs: PositionedJob[];
  /** Index in the target column's manual order, not counting the moved jobs. */
  targetIndex?: number;
  timestamp: string;
};

export type JobMovePlan = {
  /** Changes for each moved job, including its new position. */
  jobUpdates: Array<{ changes: Partial<Job>; id: string }>;
  /** New positions for other jobs. Empty unless the column had to be renumbered. */
  repositions: Array<{ id: string; position: number }>;
};

/** Undefined means there is no room, so the column has to be renumbered. */
function getPositionsBetween(count: number, previous?: PositionedJob, next?: PositionedJob) {
  // Jobs without a position sort last, so nothing can be placed after one.
  if (previous && previous.position === undefined) {
    return undefined;
  }

  const start = previous?.position;
  const end = next?.position;
  const isBetween = start !== undefined && end !== undefined;
  const gap = isBetween ? (end - start) / (count + 1) : positionStep;
  const base = start ?? (end === undefined ? 0 : end - gap * (count + 1));
  const positions = Array.from({ length: count }, (_, index) => base + gap * (index + 1));
  // Very close or very large positions round to the same number.
  const hasRoom = [start, ...positions, end]
    .filter((position) => position !== undefined)
    .every(
      (position, index, all) =>
        Number.isFinite(position) && (index === 0 || position > all[index - 1]),
    );

  return hasRoom ? positions : undefined;
}

function getJobChanges(
  job: Job,
  { columnId, timestamp }: Pick<JobMoveInput, "columnId" | "timestamp">,
  position: number,
) {
  const changes: Partial<Job> = { columnId, position, updatedAt: timestamp };

  if (!isSameStage(job.columnId, columnId)) {
    changes.lastStatusChangedAt = timestamp;

    if (isColumnStage(columnId, "applied") && !job.appliedAt) {
      changes.appliedAt = timestamp;
    }

    if (isColumnStage(columnId, "rejected") && !job.rejectedAt) {
      changes.rejectedAt = timestamp;
    }

    if (isColumnStage(job.columnId, "archived")) {
      changes.archivedReason = undefined;
    }
  }

  return changes;
}

/**
 * Works out what a move changes, or returns null when the jobs are already there.
 *
 * The board uses this to show a move immediately and the database uses it to
 * save the move, so both always agree on the result.
 */
export function planJobMove({
  jobs,
  targetColumnJobs,
  targetIndex,
  ...move
}: JobMoveInput): JobMovePlan | null {
  const movedIds = new Set(jobs.map(({ id }) => id));
  const orderedJobs = targetColumnJobs.toSorted(sortJobsForPersistence);
  const otherJobs = orderedJobs.filter(({ id }) => !movedIds.has(id));
  const index = Math.max(0, Math.min(targetIndex ?? otherJobs.length, otherJobs.length));
  const nextOrder = otherJobs.toSpliced(index, 0, ...jobs);

  if (
    nextOrder.length === orderedJobs.length &&
    nextOrder.every(({ id }, nextIndex) => id === orderedJobs[nextIndex].id)
  ) {
    return null;
  }

  const positions = getPositionsBetween(jobs.length, otherJobs[index - 1], otherJobs[index]);

  return {
    jobUpdates: jobs.map((job, jobIndex) => ({
      changes: getJobChanges(
        job,
        move,
        positions?.[jobIndex] ?? (index + jobIndex + 1) * positionStep,
      ),
      id: job.id,
    })),
    repositions: positions
      ? []
      : otherJobs.map(({ id }, otherIndex) => ({
          id,
          position: (otherIndex < index ? otherIndex + 1 : otherIndex + jobs.length + 1) * positionStep,
        })),
  };
}
