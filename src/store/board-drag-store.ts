"use client";

import { create } from "zustand";

import type { DropTarget } from "@/features/jobs/board-drag";

const landedHighlightMs = 1200;

type LandedJobs = {
  jobIds: string[];
  /** Moves keyboard focus to the first job. */
  shouldFocus: boolean;
};

type BoardDragState = {
  /** The card under the pointer. */
  draggingJobId: string | null;
  /** Every job the drag moves: more than one when a selected card is dragged. */
  draggingJobIds: string[];
  dropTarget: DropTarget | null;
  landedJobs: LandedJobs | null;
  endDrag: () => void;
  markLanded: (landedJobs: LandedJobs) => void;
  setDropTarget: (dropTarget: DropTarget | null) => void;
  startDrag: (jobId: string, jobIds: string[]) => void;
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
  draggingJobIds: [],
  dropTarget: null,
  landedJobs: null,
  endDrag: () => set({ draggingJobId: null, draggingJobIds: [], dropTarget: null }),
  markLanded: (landedJobs) => {
    set({ landedJobs });
    window.setTimeout(() => {
      if (get().landedJobs === landedJobs) {
        set({ landedJobs: null });
      }
    }, landedHighlightMs);
  },
  setDropTarget: (dropTarget) => {
    if (!isSameTarget(get().dropTarget, dropTarget)) {
      set({ dropTarget });
    }
  },
  startDrag: (draggingJobId, draggingJobIds) =>
    set({ draggingJobId, draggingJobIds, dropTarget: null }),
}));
