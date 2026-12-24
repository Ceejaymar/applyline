"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { JobSortMode } from "@/features/jobs/job-helpers";

type BoardDensity = "compact" | "comfortable";

type ApplylineUiState = {
  activeBoardId: string | null;
  activeJobId: string | null;
  boardDensity: BoardDensity;
  columnSorts: Record<string, JobSortMode>;
  createColumnId: string | null;
  isCreateOpen: boolean;
  closeJob: () => void;
  getColumnSort: (columnId: string) => JobSortMode;
  openCreate: (columnId?: string) => void;
  openJob: (jobId: string) => void;
  setActiveBoardId: (boardId: string) => void;
  setBoardDensity: (density: BoardDensity) => void;
  setColumnSort: (columnId: string, sort: JobSortMode) => void;
};

export const useApplylineUiStore = create<ApplylineUiState>()(
  persist(
    (set, get) => ({
      activeBoardId: null,
      activeJobId: null,
      boardDensity: "compact",
      columnSorts: {},
      createColumnId: null,
      isCreateOpen: false,
      closeJob: () => set({ activeJobId: null, createColumnId: null, isCreateOpen: false }),
      getColumnSort: (columnId) => get().columnSorts[columnId] ?? "latest",
      openCreate: (createColumnId) =>
        set({ activeJobId: null, createColumnId: createColumnId ?? null, isCreateOpen: true }),
      openJob: (jobId) => set({ activeJobId: jobId, isCreateOpen: false }),
      setActiveBoardId: (activeBoardId) => set({ activeBoardId }),
      setBoardDensity: (boardDensity) => set({ boardDensity }),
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
        boardDensity: state.boardDensity,
        columnSorts: state.columnSorts,
      }),
    },
  ),
);
