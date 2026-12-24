"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { JobSortMode } from "@/features/jobs/job-helpers";

type ApplylineUiState = {
  activeBoardId: string | null;
  activeJobId: string | null;
  columnSorts: Record<string, JobSortMode>;
  createColumnId: string | null;
  isCreateOpen: boolean;
  closeJob: () => void;
  openCreate: (columnId?: string) => void;
  openJob: (jobId: string) => void;
  setActiveBoardId: (boardId: string) => void;
  setColumnSort: (columnId: string, sort: JobSortMode) => void;
};

export const useApplylineUiStore = create<ApplylineUiState>()(
  persist(
    (set) => ({
      activeBoardId: null,
      activeJobId: null,
      columnSorts: {},
      createColumnId: null,
      isCreateOpen: false,
      closeJob: () => set({ activeJobId: null, createColumnId: null, isCreateOpen: false }),
      openCreate: (createColumnId) =>
        set({ activeJobId: null, createColumnId: createColumnId ?? null, isCreateOpen: true }),
      openJob: (jobId) => set({ activeJobId: jobId, isCreateOpen: false }),
      setActiveBoardId: (activeBoardId) => set({ activeBoardId }),
      setColumnSort: (columnId, sort) =>
        set((state) => ({
          columnSorts: {
            ...state.columnSorts,
            [columnId]: sort,
          },
        })),
    }),
    {
      name: "applyline-ui",
      partialize: (state) => ({
        activeBoardId: state.activeBoardId,
        columnSorts: state.columnSorts,
      }),
    },
  ),
);
