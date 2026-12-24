import type { DropTargetRecord } from "@atlaskit/pragmatic-drag-and-drop/types";
import { extractClosestEdge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge";

import { sortJobsForPersistence } from "@/db/utils";
import type { JobSortMode } from "@/features/jobs/job-helpers";
import type { Job } from "@/lib/schemas";

type DragData = Record<string | symbol, unknown>;

export type DropTarget = {
  /** The job the drop lands next to. Null means no particular spot in the column. */
  anchorJobId: string | null;
  columnId: string;
  edge: "bottom" | "top" | null;
};

export function getJobDragData(jobId: string) {
  return { jobId, type: "job" };
}

export function getColumnDropData(columnId: string) {
  return { columnId, type: "column" };
}

export function getDraggedJobId(data: DragData) {
  return data.type === "job" && typeof data.jobId === "string" ? data.jobId : null;
}

function getDropColumnId(data: DragData) {
  return data.type === "column" && typeof data.columnId === "string" ? data.columnId : null;
}

/** Jobs already in a column only move within it when it can be reordered. */
export function getMovableJobs<T extends Pick<Job, "columnId">>(
  jobs: T[],
  columnId: string,
  canReorder: boolean,
) {
  return canReorder ? jobs : jobs.filter((job) => job.columnId !== columnId);
}

/**
 * Turns the elements under the pointer into a drop target, or null when dropping
 * there would do nothing. Only manually ordered columns have a specific spot:
 * date-sorted columns decide the order themselves.
 */
export function resolveDropTarget({
  activeJobs,
  dropTargets,
  getSort,
  hasActiveFilters,
}: {
  activeJobs: Array<Pick<Job, "columnId" | "id">>;
  dropTargets: Array<Pick<DropTargetRecord, "data">>;
  getSort: (columnId: string) => JobSortMode;
  hasActiveFilters: boolean;
}): DropTarget | null {
  const columnId = dropTargets.map(({ data }) => getDropColumnId(data)).find(Boolean);

  if (!columnId) {
    return null;
  }

  const isManual = getSort(columnId) === "manual";
  const movableJobs = getMovableJobs(activeJobs, columnId, isManual && !hasActiveFilters);

  if (movableJobs.length === 0) {
    return null;
  }

  const jobData = dropTargets.find(({ data }) => getDraggedJobId(data))?.data;

  if (!isManual || !jobData) {
    return { anchorJobId: null, columnId, edge: null };
  }

  const anchorJobId = getDraggedJobId(jobData);

  if (movableJobs.some(({ id }) => id === anchorJobId)) {
    return null;
  }

  return {
    anchorJobId,
    columnId,
    edge: extractClosestEdge(jobData) === "bottom" ? "bottom" : "top",
  };
}

/**
 * Finds where a drop lands in the full column, including jobs hidden by filters.
 * Undefined means the end of the column.
 */
export function getDropTargetIndex({
  activeJobIds,
  dropTarget,
  jobs,
}: {
  activeJobIds: string[];
  dropTarget: DropTarget;
  jobs: Job[];
}) {
  const anchorIndex = jobs
    .filter((job) => job.columnId === dropTarget.columnId && !activeJobIds.includes(job.id))
    .toSorted(sortJobsForPersistence)
    .findIndex((job) => job.id === dropTarget.anchorJobId);

  if (anchorIndex < 0) {
    return undefined;
  }

  return dropTarget.edge === "bottom" ? anchorIndex + 1 : anchorIndex;
}
