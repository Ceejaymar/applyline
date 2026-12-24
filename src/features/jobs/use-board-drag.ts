"use client";

import { useEffect } from "react";
import {
  monitorForElements,
  type ElementEventPayloadMap,
} from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import type { DropTargetRecord } from "@atlaskit/pragmatic-drag-and-drop/types";

import {
  getDraggedJobId,
  getDropTargetIndex,
  getMovableJobs,
  resolveDropTarget,
} from "@/features/jobs/board-drag";
import type { JobSortMode } from "@/features/jobs/job-helpers";
import type { JobMove } from "@/features/jobs/use-job-moves";
import type { BoardJob } from "@/lib/use-jobs";
import { useStableCallback } from "@/lib/use-stable-callback";
import { useBoardDragStore } from "@/store/board-drag-store";

type BoardDragOptions = {
  getSort: (columnId: string) => JobSortMode;
  hasActiveFilters: boolean;
  jobs: BoardJob[];
  onMove: (move: JobMove) => void;
  selectedJobs: BoardJob[];
};

/**
 * Follows card drags, publishing the drop target as it changes and moving the job on
 * drop. Dragging a selected card moves the whole selection.
 */
export function useBoardDrag({
  getSort,
  hasActiveFilters,
  jobs,
  onMove,
  selectedJobs,
}: BoardDragOptions) {
  // Stable, so the monitor below never has to unsubscribe in the middle of a drag.
  const getDraggedJobs = useStableCallback((jobId: string) =>
    selectedJobs.some(({ id }) => id === jobId)
      ? selectedJobs
      : jobs.filter(({ id }) => id === jobId),
  );
  const getDropTarget = useStableCallback((jobId: string, dropTargets: DropTargetRecord[]) => {
    const activeJobs = getDraggedJobs(jobId);

    return resolveDropTarget({ activeJobs, dropTargets, getSort, hasActiveFilters });
  });
  const dropJob = useStableCallback((jobId: string, dropTargets: DropTargetRecord[]) => {
    const dropTarget = getDropTarget(jobId, dropTargets);

    if (dropTarget) {
      const { columnId } = dropTarget;
      const canReorder = getSort(columnId) === "manual" && !hasActiveFilters;
      const jobIds = getMovableJobs(getDraggedJobs(jobId), columnId, canReorder).map(
        ({ id }) => id,
      );

      onMove({
        jobIds,
        shouldFocus: false,
        targetColumnId: columnId,
        targetIndex: getDropTargetIndex({ activeJobIds: jobIds, dropTarget, jobs }),
      });
    }
  });

  useEffect(() => {
    const { endDrag, setDropTarget, startDrag } = useBoardDragStore.getState();
    const updateDropTarget = ({
      location,
      source,
    }: ElementEventPayloadMap["onDrag" | "onDropTargetChange"]) =>
      setDropTarget(getDropTarget(getDraggedJobId(source.data)!, location.current.dropTargets));
    const stopMonitoring = monitorForElements({
      canMonitor: ({ source }) => getDraggedJobId(source.data) !== null,
      // The browser snapshots the card for the drag image right after this.
      onGenerateDragPreview: ({ source }) => {
        const { length } = getDraggedJobs(getDraggedJobId(source.data)!);

        if (length > 1) {
          source.element.setAttribute("data-drag-count", `${length} jobs`);
        }
      },
      onDragStart: ({ source }) => {
        const jobId = getDraggedJobId(source.data)!;

        source.element.removeAttribute("data-drag-count");
        startDrag(
          jobId,
          getDraggedJobs(jobId).map(({ id }) => id),
        );
      },
      // Moving between cards fires only onDropTargetChange; moving within one card,
      // which can change the nearest edge, fires only onDrag.
      onDrag: updateDropTarget,
      onDropTargetChange: updateDropTarget,
      onDrop: ({ location, source }) => {
        endDrag();
        dropJob(getDraggedJobId(source.data)!, location.current.dropTargets);
      },
    });

    return () => {
      stopMonitoring();
      endDrag();
    };
  }, [dropJob, getDraggedJobs, getDropTarget]);
}
