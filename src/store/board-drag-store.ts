"use client";

import { create } from "zustand";

import type { DropTarget } from "@/features/jobs/board-drag";

const landedHighlightMs = 1200;

type LandedJob = {
  jobId: string;
  shouldFocus: boolean;
};

type BoardDragState = {
  draggingJobId: string | null;
  dropTarget: DropTarget | null;
  landedJob: LandedJob | null;
  endDrag: () => void;
  markLanded: (landedJob: LandedJob) => void;
  setDropTarget: (dropTarget: DropTarget | null) => void;
  startDrag: (jobId: string) => void;
};

function isSameTarget(a: DropTarget | null, b: DropTarget | null) {
  return a?.columnId === b?.columnId && a?.anchorJobId === b?.anchorJobId && a?.edge === b?.edge;
}

/**
 * Live drag state, kept out of BoardPage so a drag only re-renders the cards and
 * columns whose own state changed.
 */
export const useBoardDragStore = create<BoardDragState>()((set, get) => ({
  draggingJobId: null,
  dropTarget: null,
  landedJob: null,
  endDrag: () => set({ draggingJobId: null, dropTarget: null }),
  markLanded: (landedJob) => {
    set({ landedJob });
    window.setTimeout(() => {
      if (get().landedJob === landedJob) {
        set({ landedJob: null });
      }
    }, landedHighlightMs);
  },
  setDropTarget: (dropTarget) => {
    if (!isSameTarget(get().dropTarget, dropTarget)) {
      set({ dropTarget });
    }
  },
  startDrag: (draggingJobId) => set({ draggingJobId, dropTarget: null }),
}));
