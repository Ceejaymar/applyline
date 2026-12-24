"use client";

import { create } from "zustand";

type JobSelectionState = {
  /** Where a Shift-click range starts. */
  lastSelectedJobId: string | null;
  selectedJobIds: ReadonlySet<string>;
  clearSelection: () => void;
  deselectJobs: (jobIds: string[]) => void;
  selectJobs: (jobIds: string[]) => void;
};

/**
 * Selected jobs, kept out of BoardPage so ticking one card only re-renders that card.
 * May include jobs that filters hide: read `useJobSelection` for the ones to act on.
 */
export const useJobSelectionStore = create<JobSelectionState>()((set, get) => ({
  lastSelectedJobId: null,
  selectedJobIds: new Set(),
  clearSelection: () => set({ lastSelectedJobId: null, selectedJobIds: new Set() }),
  deselectJobs: (jobIds) => {
    const { lastSelectedJobId, selectedJobIds } = get();

    if (jobIds.some((jobId) => selectedJobIds.has(jobId))) {
      const removed = new Set(jobIds);

      set({
        lastSelectedJobId:
          lastSelectedJobId && removed.has(lastSelectedJobId) ? null : lastSelectedJobId,
        selectedJobIds: new Set([...selectedJobIds].filter((jobId) => !removed.has(jobId))),
      });
    }
  },
  selectJobs: (jobIds) =>
    set({
      lastSelectedJobId: jobIds.at(-1) ?? null,
      selectedJobIds: new Set([...get().selectedJobIds, ...jobIds]),
    }),
}));
