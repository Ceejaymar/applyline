import type { JobMovePlan } from "@/db/job-move";
import type { Job } from "@/lib/schemas";

export type OptimisticMove = JobMovePlan & {
  jobId: string;
  timestamp: string;
};

function isMovePending(move: OptimisticMove, job: Job | undefined) {
  return Boolean(job && job.updatedAt < move.timestamp);
}

/** Overlays moves that have not reached the database snapshot yet. */
export function applyOptimisticMoves<T extends Job>(jobs: T[], moves: OptimisticMove[]): T[] {
  return moves.reduce((currentJobs, move) => {
    if (!isMovePending(move, currentJobs.find((job) => job.id === move.jobId))) {
      return currentJobs;
    }

    const positions = new Map(move.repositions.map(({ id, position }) => [id, position]));

    return currentJobs.map((job) => {
      if (job.id === move.jobId) {
        return { ...job, ...move.jobUpdates };
      }

      const position = positions.get(job.id);
      return position === undefined ? job : { ...job, position };
    });
  }, jobs);
}

/** Drops moves the database snapshot already includes. */
export function getPendingMoves(jobs: Job[], moves: OptimisticMove[]) {
  const pendingMoves = moves.filter((move) =>
    isMovePending(
      move,
      jobs.find((job) => job.id === move.jobId),
    ),
  );

  return pendingMoves.length === moves.length ? moves : pendingMoves;
}
