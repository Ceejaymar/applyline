import type { JobMovePlan } from "@/db/job-move";
import type { Job } from "@/lib/schemas";

export type OptimisticMove = JobMovePlan & {
  timestamp: string;
};

/** The moved jobs whose saved version is still older than the move. */
function getUnsavedUpdates({ jobUpdates, timestamp }: OptimisticMove, jobs: Job[]) {
  const updates = new Map(jobUpdates.map(({ changes, id }) => [id, changes]));

  return new Map(
    jobs
      .filter((job) => updates.has(job.id) && job.updatedAt < timestamp)
      .map((job) => [job.id, updates.get(job.id)]),
  );
}

/** Overlays moves that have not reached the database snapshot yet. */
export function applyOptimisticMoves<T extends Job>(jobs: T[], moves: OptimisticMove[]): T[] {
  return moves.reduce((currentJobs, move) => {
    const updates = getUnsavedUpdates(move, currentJobs);

    if (updates.size === 0) {
      return currentJobs;
    }

    const positions = new Map(move.repositions.map(({ id, position }) => [id, position]));

    return currentJobs.map((job) => {
      if (updates.has(job.id)) {
        return { ...job, ...updates.get(job.id) };
      }

      const position = positions.get(job.id);
      return position === undefined ? job : { ...job, position };
    });
  }, jobs);
}

/** Drops moves the database snapshot already includes. */
export function getPendingMoves(jobs: Job[], moves: OptimisticMove[]) {
  const pendingMoves = moves.filter((move) => getUnsavedUpdates(move, jobs).size > 0);

  return pendingMoves.length === moves.length ? moves : pendingMoves;
}
