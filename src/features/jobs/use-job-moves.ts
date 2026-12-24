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
import { moveJobToColumn } from "@/lib/db";
import { isColumnStage, type ArchivedReason, type Column } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { useStableCallback } from "@/lib/use-stable-callback";
import { useBoardDragStore } from "@/store/board-drag-store";
import { useToastStore } from "@/store/toast-store";

export type JobMove = {
  jobId: string;
  /** Keyboard users keep their place by following the card they moved. */
  shouldFocus: boolean;
  targetColumnId: string;
  targetIndex?: number;
};

/**
 * Moves jobs between and within columns. The returned jobs show a move right away,
 * while it is still being saved, and moving into Archived waits for a confirmation.
 */
export function useJobMoves({ columns, savedJobs }: { columns: Column[]; savedJobs: BoardJob[] }) {
  const [optimisticMoves, setOptimisticMoves] = useState<OptimisticMove[]>([]);
  const [pendingArchiveMove, setPendingArchiveMove] = useState<JobMove | null>(null);
  const [moveAnnouncement, setMoveAnnouncement] = useState("");
  const showToast = useToastStore((state) => state.showToast);
  const jobs = useMemo(
    () => applyOptimisticMoves(savedJobs, optimisticMoves),
    [optimisticMoves, savedJobs],
  );
  const findJob = (jobId?: string) => jobs.find(({ id }) => id === jobId);

  useEffect(() => {
    // The saved jobs come from the database, outside React, so this can't happen sooner.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOptimisticMoves((moves) => getPendingMoves(savedJobs, moves));
  }, [savedJobs]);

  async function saveMove(
    { jobId, shouldFocus, targetColumnId, targetIndex }: JobMove,
    archivedReason?: ArchivedReason,
  ) {
    const job = findJob(jobId);

    if (!job) {
      return;
    }

    const timestamp = new Date().toISOString();
    const plan = planJobMove({
      archivedReason,
      columnId: targetColumnId,
      job,
      targetColumnJobs: jobs.filter(({ columnId }) => columnId === targetColumnId),
      targetIndex,
      timestamp,
    });

    if (!plan) {
      return;
    }

    const optimisticMove: OptimisticMove = { ...plan, jobId, timestamp };
    const columnName = columns.find(({ id }) => id === targetColumnId)?.name;

    setOptimisticMoves((moves) => [...moves, optimisticMove]);
    useBoardDragStore.getState().markLanded({ jobId, shouldFocus });
    setMoveAnnouncement(
      job.columnId === targetColumnId
        ? `Reordered ${job.title} in ${columnName}.`
        : `Moved ${job.title} to ${columnName}.`,
    );

    try {
      await moveJobToColumn(jobId, targetColumnId, { archivedReason, targetIndex, timestamp });
    } catch (error) {
      console.error("[useJobMoves] moveJobToColumn failed", {
        error,
        jobId,
        targetColumnId,
        targetIndex,
      });
      setOptimisticMoves((moves) => moves.filter((move) => move !== optimisticMove));
      setMoveAnnouncement("");
      showToast({
        type: "error",
        message: "The job could not be moved. Your board was not changed.",
      });
    }
  }

  function moveJob(move: JobMove) {
    if (
      isColumnStage(move.targetColumnId, "archived") &&
      !isColumnStage(findJob(move.jobId)?.columnId, "archived")
    ) {
      setPendingArchiveMove(move);
      return;
    }

    void saveMove(move);
  }

  // Stable, so memoized cards don't re-render whenever board data changes.
  const moveJobFromMenu = useStableCallback((jobId: string, move: JobMenuMove) => {
    if (move.type === "column") {
      moveJob({ jobId, shouldFocus: true, targetColumnId: move.columnId });
      return;
    }

    const job = findJob(jobId);

    if (!job) {
      return;
    }

    const index = jobs
      .filter(({ columnId }) => columnId === job.columnId)
      .toSorted(sortJobsForPersistence)
      .findIndex(({ id }) => id === jobId);
    const targetIndex = { down: index + 1, top: 0, up: index - 1 }[move.type];

    moveJob({ jobId, shouldFocus: true, targetColumnId: job.columnId, targetIndex });
  });

  return {
    cancelArchiveMove: () => setPendingArchiveMove(null),
    confirmArchiveMove: async (archivedReason?: ArchivedReason) => {
      if (pendingArchiveMove) {
        setPendingArchiveMove(null);
        await saveMove(pendingArchiveMove, archivedReason);
      }
    },
    jobs,
    jobToArchive: findJob(pendingArchiveMove?.jobId) ?? null,
    moveAnnouncement,
    moveJob,
    moveJobFromMenu,
  };
}
