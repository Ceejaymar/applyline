"use client";

import { useEffect, useMemo } from "react";

import { deleteJobsPermanently } from "@/lib/db";
import type { BoardJob } from "@/lib/use-jobs";
import { useStableCallback } from "@/lib/use-stable-callback";
import { useJobSelectionStore } from "@/store/job-selection-store";
import { useToastStore } from "@/store/toast-store";

/**
 * Selecting several jobs at once. `selectedJobs` only holds jobs that are on screen
 * or a scroll away, so nothing hidden by a filter can be moved or deleted by accident.
 */
export function useJobSelection(
  boardId: string | undefined,
  jobsByColumn: Map<string, BoardJob[]>,
) {
  const selectedJobIds = useJobSelectionStore((state) => state.selectedJobIds);
  const clearSelection = useJobSelectionStore((state) => state.clearSelection);
  const showToast = useToastStore((state) => state.showToast);
  const selectedJobs = useMemo(
    () => [...jobsByColumn.values()].flat().filter(({ id }) => selectedJobIds.has(id)),
    [jobsByColumn, selectedJobIds],
  );

  // A selection belongs to one board, and ends when leaving the page.
  useEffect(() => clearSelection, [boardId, clearSelection]);

  // Both stable, so memoized cards and columns don't re-render with every selection.
  const toggleJob = useStableCallback((jobId: string, isRange: boolean) => {
    const { deselectJobs, lastSelectedJobId, selectJobs } = useJobSelectionStore.getState();
    const jobIds = [...jobsByColumn.values()]
      .map((jobs) => jobs.map(({ id }) => id))
      .find((columnJobIds) => columnJobIds.includes(jobId));
    const rangeStart = isRange && lastSelectedJobId ? jobIds?.indexOf(lastSelectedJobId) : -1;

    if (jobIds && rangeStart !== undefined && rangeStart >= 0) {
      const index = jobIds.indexOf(jobId);
      const range = jobIds.slice(Math.min(rangeStart, index), Math.max(rangeStart, index) + 1);

      // The clicked job goes last, so the next range starts from it.
      selectJobs(index < rangeStart ? range.reverse() : range);
    } else if (selectedJobIds.has(jobId)) {
      deselectJobs([jobId]);
    } else {
      selectJobs([jobId]);
    }
  });
  const selectColumn = useStableCallback((columnId: string) =>
    useJobSelectionStore
      .getState()
      .selectJobs((jobsByColumn.get(columnId) ?? []).map(({ id }) => id)),
  );

  async function deleteSelectedJobs() {
    const jobIds = selectedJobs.map(({ id }) => id);
    const count = jobIds.length;

    try {
      await deleteJobsPermanently(jobIds);
      useJobSelectionStore.getState().deselectJobs(jobIds);
      showToast({
        type: "success",
        message: `Deleted ${count} ${count === 1 ? "job" : "jobs"}.`,
      });
    } catch (error) {
      console.error("[useJobSelection] deleteJobsPermanently failed", { count, error });
      showToast({ type: "error", message: "The jobs could not be deleted. Nothing was changed." });
    }
  }

  return { clearSelection, deleteSelectedJobs, selectColumn, selectedJobs, toggleJob };
}
