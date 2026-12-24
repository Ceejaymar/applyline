"use client";

import { useEffect, useState } from "react";
import { ArrowRightLeft, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoveToColumnItems } from "@/features/jobs/job-move-menu";
import type { Column } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { useBoardDragStore } from "@/store/board-drag-store";

type SelectionBarProps = {
  columns: Column[];
  count: number;
  onClear: () => void;
  onDelete: () => Promise<void>;
  onMove: (columnId: string) => void;
};

/** Actions for the selected jobs. Slides in at the bottom of the board while there are any. */
export function SelectionBar({ columns, count, onClear, onDelete, onMove }: SelectionBarProps) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  // The bar keeps its last count while it slides away.
  const [shownCount, setShownCount] = useState(count);
  const isOpen = count > 0;

  if (isOpen && count !== shownCount) {
    setShownCount(count);
  }

  if (!isOpen && isConfirmingDelete) {
    setIsConfirmingDelete(false);
  }

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        // Open menus and dialogs handle Escape themselves.
        event.defaultPrevented ||
        useBoardDragStore.getState().draggingJobId ||
        (event.target instanceof Element && event.target.closest("input, select, textarea"))
      ) {
        return;
      }

      if (isConfirmingDelete) {
        setIsConfirmingDelete(false);
      } else {
        onClear();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isConfirmingDelete, isOpen, onClear]);

  async function confirmDelete() {
    setIsDeleting(true);
    await onDelete();
    setIsDeleting(false);
    setIsConfirmingDelete(false);
  }

  return (
    <div
      aria-label="Selected jobs"
      className={cn(
        "fixed bottom-6 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-lg border bg-popover p-1.5 text-sm text-popover-foreground shadow-soft transition duration-200 ease-out dark:border-input dark:bg-secondary dark:shadow-none motion-reduce:transition-none",
        !isOpen && "pointer-events-none translate-y-4 opacity-0 duration-150 motion-reduce:translate-y-0",
      )}
      inert={!isOpen}
      role="region"
    >
      {isConfirmingDelete ? (
        <>
          <span className="px-2 font-medium">
            Delete {shownCount} {shownCount === 1 ? "job" : "jobs"} permanently?
          </span>
          <Button autoFocus onClick={() => setIsConfirmingDelete(false)} size="sm" variant="ghost">
            Cancel
          </Button>
          <Button disabled={isDeleting} onClick={confirmDelete} size="sm" variant="destructive">
            Delete
          </Button>
        </>
      ) : (
        <>
          <span aria-live="polite" className="px-2 font-medium tabular-nums">
            {shownCount} selected
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm">
                <ArrowRightLeft />
                Move to
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-52" side="top" sideOffset={10}>
              <MoveToColumnItems columns={columns} onSelect={onMove} />
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:text-red-400 dark:hover:text-red-400"
            onClick={() => setIsConfirmingDelete(true)}
            size="sm"
            variant="ghost"
          >
            <Trash2 />
            Delete
          </Button>
          <Button
            aria-label="Clear selection"
            className="size-8 text-muted-foreground hover:text-foreground"
            onClick={onClear}
            size="icon"
            title="Clear selection (Esc)"
            variant="ghost"
          >
            <X />
          </Button>
        </>
      )}
    </div>
  );
}
