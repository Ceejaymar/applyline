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
};

/** Follows card drags, publishing the drop target as it changes and moving the job on drop. */
export function useBoardDrag({ getSort, hasActiveFilters, jobs, onMove }: BoardDragOptions) {
  // Stable, so the monitor below never has to unsubscribe in the middle of a drag.
  const getDropTarget = useStableCallback((jobId: string, dropTargets: DropTargetRecord[]) => {
    const activeJob = jobs.find(({ id }) => id === jobId);

    return activeJob
      ? resolveDropTarget({ activeJob, dropTargets, getSort, hasActiveFilters })
      : null;
  });
  const dropJob = useStableCallback((jobId: string, dropTargets: DropTargetRecord[]) => {
    const dropTarget = getDropTarget(jobId, dropTargets);

    if (dropTarget) {
      onMove({
        jobId,
        shouldFocus: false,
        targetColumnId: dropTarget.columnId,
        targetIndex: getDropTargetIndex({ activeJobId: jobId, dropTarget, jobs }),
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
      onDragStart: ({ source }) => startDrag(getDraggedJobId(source.data)!),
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
  }, [dropJob, getDropTarget]);
}
