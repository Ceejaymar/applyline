"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Pencil, Plus } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BoardCreateDialog, BoardEditDialog } from "@/features/boards/board-dialog";
import { groupJobsByBoard } from "@/features/boards/use-active-board";
import { columnColorOptions, columnTint, getBoardIcon } from "@/features/jobs/board-icons";
import type { Board, Column } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { cn } from "@/lib/utils";
import { useApplylineUiStore } from "@/store/applyline-ui-store";

const barColorByName = new Map<string, string>(
  columnColorOptions.map(({ className, value }) => [value, className]),
);

function BoardTile({ board, className }: { board: Board; className?: string }) {
  const Icon = getBoardIcon(board.icon);

  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-md border",
        columnTint[board.color ?? ""] ?? columnTint.blue,
        className,
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

/** How the board's jobs are spread across its columns, left to right. */
function ColumnBar({ columns, jobs }: { columns: Column[]; jobs: BoardJob[] }) {
  return (
    <span
      aria-hidden="true"
      className="mt-1.5 flex h-1.5 gap-px overflow-hidden rounded-full bg-foreground/10"
    >
      {columns.map((column) => {
        const count = jobs.filter((job) => job.columnId === column.id).length;

        return count > 0 ? (
          <span
            className={barColorByName.get(column.color ?? "") ?? "bg-violet-500"}
            key={column.id}
            style={{ flex: `${count} 0 2px` }}
          />
        ) : null;
      })}
    </span>
  );
}

type BoardSwitcherProps = {
  board: Board;
  boards: Board[];
  columns: Column[];
  jobs: BoardJob[];
  /** "title" doubles as the page heading, "button" sits among other controls. */
  variant?: "button" | "title";
};

export function BoardSwitcher({
  board: activeBoard,
  boards,
  columns,
  jobs,
  variant = "title",
}: BoardSwitcherProps) {
  const setActiveBoardId = useApplylineUiStore((state) => state.setActiveBoardId);
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const jobsByBoard = useMemo(() => groupJobsByBoard(columns, jobs), [columns, jobs]);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className={cn(
              "group flex min-w-0 max-w-full items-center rounded-md text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-secondary",
              variant === "title" ? "gap-2.5 pr-2" : "h-9 gap-2 border bg-card px-2.5",
            )}
            title="Switch board"
            type="button"
          >
            <BoardTile
              board={activeBoard}
              className={variant === "button" ? "size-6 [&_svg]:size-3.5" : undefined}
            />
            <span
              className={cn(
                "min-w-0 truncate font-semibold tracking-normal",
                variant === "title" ? "max-w-[20rem] text-2xl" : "max-w-[12rem] text-sm",
              )}
            >
              {activeBoard.name}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
            />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-80 max-w-[calc(100vw-2rem)] p-1.5">
          <DropdownMenuLabel className="text-xs text-muted-foreground">Boards</DropdownMenuLabel>
          {boards.map((board) => {
            const boardJobs = jobsByBoard.get(board.id) ?? [];
            const isActive = board.id === activeBoard.id;

            return (
              <DropdownMenuItem
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "gap-3 rounded-md px-2 py-2.5 focus:bg-secondary focus:text-foreground",
                  isActive && "bg-primary/[0.07]",
                )}
                key={board.id}
                onSelect={() => setActiveBoardId(board.id)}
                textValue={board.name}
              >
                <BoardTile board={board} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-medium">{board.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                      {boardJobs.length === 1 ? "1 job" : `${boardJobs.length} jobs`}
                    </span>
                  </span>
                  <ColumnBar
                    columns={columns.filter((column) => column.boardId === board.id)}
                    jobs={boardJobs}
                  />
                </span>
                <Check className={cn("text-primary", !isActive && "invisible")} />
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="gap-3 rounded-md p-2 focus:bg-secondary focus:text-foreground"
            onSelect={() => setIsCreating(true)}
          >
            <Plus />
            New board
          </DropdownMenuItem>
          <DropdownMenuItem
            className="gap-3 rounded-md p-2 focus:bg-secondary focus:text-foreground"
            onSelect={() => setIsEditing(true)}
          >
            <Pencil />
            <span className="min-w-0 truncate">Edit {activeBoard.name}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <BoardCreateDialog
        onCreated={(board) => setActiveBoardId(board.id)}
        onOpenChange={setIsCreating}
        open={isCreating}
      />
      <BoardEditDialog
        board={activeBoard}
        jobCount={jobsByBoard.get(activeBoard.id)?.length ?? 0}
        onOpenChange={setIsEditing}
        open={isEditing}
      />
    </>
  );
}
