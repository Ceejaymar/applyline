"use client";

import { useEffect, useMemo, useState } from "react";

import { planJobMove } from "@/db/job-move";
import { sortJobsForPersistence } from "@/db/utils";
import type { JobMenuMove } from "@/features/jobs/job-move-menu";
import {
  applyOptimisticMoves,
  getPendingMoves,
  type OptimisticMove,
} from "@/features/jobs/optimistic-moves";
import { moveJobsToColumn } from "@/lib/db";
import type { Column } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { useStableCallback } from "@/lib/use-stable-callback";
import { useBoardDragStore } from "@/store/board-drag-store";
import { useJobSelectionStore } from "@/store/job-selection-store";
import { useToastStore } from "@/store/toast-store";

export type JobMove = {
  jobIds: string[];
  /** Keyboard users keep their place by following the card they moved. */
  shouldFocus: boolean;
  targetColumnId: string;
  targetIndex?: number;
};

/**
 * Moves jobs between and within columns. The returned jobs show a move right away,
 * while it is still being saved.
 */
export function useJobMoves({ columns, savedJobs }: { columns: Column[]; savedJobs: BoardJob[] }) {
  const [optimisticMoves, setOptimisticMoves] = useState<OptimisticMove[]>([]);
  const [moveAnnouncement, setMoveAnnouncement] = useState("");
  const showToast = useToastStore((state) => state.showToast);
  const jobs = useMemo(
    () => applyOptimisticMoves(savedJobs, optimisticMoves),
    [optimisticMoves, savedJobs],
  );
  const findJobs = (jobIds: string[]) => {
    const jobsById = new Map(jobs.map((job) => [job.id, job]));

    return jobIds.map((jobId) => jobsById.get(jobId)).filter((job) => job !== undefined);
  };

  useEffect(() => {
    // The saved jobs come from the database, outside React, so this can't happen sooner.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOptimisticMoves((moves) => getPendingMoves(savedJobs, moves));
  }, [savedJobs]);

  async function moveJobs({ jobIds, shouldFocus, targetColumnId, targetIndex }: JobMove) {
    const movedJobs = findJobs(jobIds);

    if (movedJobs.length === 0) {
      return;
    }

    const timestamp = new Date().toISOString();
    const plan = planJobMove({
      columnId: targetColumnId,
      jobs: movedJobs,
      targetColumnJobs: jobs.filter(({ columnId }) => columnId === targetColumnId),
      targetIndex,
      timestamp,
    });

    if (!plan) {
      return;
    }

    const optimisticMove: OptimisticMove = { ...plan, timestamp };
    const columnName = columns.find(({ id }) => id === targetColumnId)?.name;
    const movedJobIds = movedJobs.map(({ id }) => id);
    const movedLabel = movedJobs.length === 1 ? movedJobs[0].title : `${movedJobs.length} jobs`;
    const message = movedJobs.every(({ columnId }) => columnId === targetColumnId)
      ? `Reordered ${movedLabel} in ${columnName}.`
      : `Moved ${movedLabel} to ${columnName}.`;

    const { deselectJobs, selectedJobIds, selectJobs } = useJobSelectionStore.getState();
    const deselectedJobIds = movedJobIds.filter((jobId) => selectedJobIds.has(jobId));

    setOptimisticMoves((moves) => [...moves, optimisticMove]);
    useBoardDragStore.getState().markLanded({ jobIds: movedJobIds, shouldFocus });
    deselectJobs(deselectedJobIds);
    setMoveAnnouncement(message);

    try {
      await moveJobsToColumn(movedJobIds, targetColumnId, { targetIndex, timestamp });

      // The jobs may have gone to a column that is out of view.
      if (movedJobs.length > 1) {
        showToast({ type: "success", message });
      }
    } catch (error) {
      console.error("[useJobMoves] moveJobsToColumn failed", {
        error,
        jobIds: movedJobIds,
        targetColumnId,
        targetIndex,
      });
      setOptimisticMoves((moves) => moves.filter((move) => move !== optimisticMove));
      setMoveAnnouncement("");

      // Ready to try again, without selecting everything a second time.
      if (deselectedJobIds.length > 0) {
        selectJobs(deselectedJobIds);
      }

      showToast({
        type: "error",
        message: `The ${movedJobs.length === 1 ? "job" : "jobs"} could not be moved. Your board was not changed.`,
      });
    }
  }

  // Stable, so memoized cards don't re-render whenever board data changes.
  const moveJobFromMenu = useStableCallback((jobId: string, move: JobMenuMove) => {
    if (move.type === "column") {
      void moveJobs({ jobIds: [jobId], shouldFocus: true, targetColumnId: move.columnId });
      return;
    }

    const [job] = findJobs([jobId]);

    if (!job) {
      return;
    }

    const index = jobs
      .filter(({ columnId }) => columnId === job.columnId)
      .toSorted(sortJobsForPersistence)
      .findIndex(({ id }) => id === jobId);
    const targetIndex = { down: index + 1, top: 0, up: index - 1 }[move.type];

    void moveJobs({
      jobIds: [jobId],
      shouldFocus: true,
      targetColumnId: job.columnId,
      targetIndex,
    });
  });

  return {
    jobs,
    moveAnnouncement,
    moveJobs,
    moveJobFromMenu,
  };
}
