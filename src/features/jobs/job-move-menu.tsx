"use client";

import { ArrowDown, ArrowRightLeft, ArrowUp, ArrowUpToLine } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BoardIcon } from "@/features/jobs/board-icons";
import type { Column } from "@/lib/schemas";

export type JobMenuMove =
  | { columnId: string; type: "column" }
  | { type: "down" | "top" | "up" };

type JobMoveMenuProps = {
  canReorder: boolean;
  columnId: string;
  columns: Column[];
  isFirst: boolean;
  isLast: boolean;
  jobTitle: string;
  onMove: (move: JobMenuMove) => void;
};

export function MoveToColumnItems({
  columns,
  onSelect,
}: {
  columns: Column[];
  onSelect: (columnId: string) => void;
}) {
  return (
    <>
      <DropdownMenuLabel className="text-xs text-muted-foreground">Move to</DropdownMenuLabel>
      {columns.map((column) => (
        <DropdownMenuItem key={column.id} onSelect={() => onSelect(column.id)}>
          <BoardIcon name={column.icon} />
          <span className="min-w-0 truncate">{column.name}</span>
        </DropdownMenuItem>
      ))}
    </>
  );
}

export function JobMoveMenu({
  canReorder,
  columnId,
  columns,
  isFirst,
  isLast,
  jobTitle,
  onMove,
}: JobMoveMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={`Move ${jobTitle}`}
          className="grid size-7 place-items-center rounded text-muted-foreground/70 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          title={`Move ${jobTitle}`}
          type="button"
        >
          <ArrowRightLeft className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {canReorder ? (
          <>
            <DropdownMenuItem disabled={isFirst} onSelect={() => onMove({ type: "top" })}>
              <ArrowUpToLine />
              Move to top
            </DropdownMenuItem>
            <DropdownMenuItem disabled={isFirst} onSelect={() => onMove({ type: "up" })}>
              <ArrowUp />
              Move up
            </DropdownMenuItem>
            <DropdownMenuItem disabled={isLast} onSelect={() => onMove({ type: "down" })}>
              <ArrowDown />
              Move down
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <MoveToColumnItems
          columns={columns.filter((column) => column.id !== columnId)}
          onSelect={(targetColumnId) => onMove({ columnId: targetColumnId, type: "column" })}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
