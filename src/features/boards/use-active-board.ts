"use client";

import { useMemo } from "react";

import { DEFAULT_BOARD_ID, type Board, type Column } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { useApplylineUiStore } from "@/store/applyline-ui-store";

export function groupJobsByBoard(columns: Column[], jobs: BoardJob[]) {
  const boardIdByColumnId = new Map(columns.map((column) => [column.id, column.boardId]));
  const jobsByBoardId = new Map<string, BoardJob[]>();

  for (const job of jobs) {
    // A job whose column is missing still counts toward the first board.
    const boardId = boardIdByColumnId.get(job.columnId) ?? DEFAULT_BOARD_ID;
    const boardJobs = jobsByBoardId.get(boardId);

    if (boardJobs) {
      boardJobs.push(job);
    } else {
      jobsByBoardId.set(boardId, [job]);
    }
  }

  return jobsByBoardId;
}

/** The selected board, with only its own columns and jobs. */
export function useActiveBoard({
  boards,
  columns,
  jobs,
}: {
  boards: Board[];
  columns: Column[];
  jobs: BoardJob[];
}) {
  const activeBoardId = useApplylineUiStore((state) => state.activeBoardId);
  // Falls back to the first board if the selected one was deleted.
  const board = boards.find(({ id }) => id === activeBoardId) ?? boards.at(0);
  const boardId = board?.id;

  return useMemo(
    () => ({
      board,
      boardColumns: columns.filter((column) => column.boardId === boardId),
      boardJobs: (boardId && groupJobsByBoard(columns, jobs).get(boardId)) || [],
    }),
    [board, boardId, columns, jobs],
  );
}
