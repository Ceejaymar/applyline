"use client";

import { memo, useEffect, useRef } from "react";
import { dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getColumnDropData } from "@/features/jobs/board-drag";
import { BoardIconTile } from "@/features/jobs/board-icons";
import { ColumnJobList } from "@/features/jobs/column-job-list";
import { ColumnMenu } from "@/features/jobs/column-menu";
import { ColumnSortMenu } from "@/features/jobs/column-sort-menu";
import type { JobSortMode } from "@/features/jobs/job-helpers";
import type { JobMenuMove } from "@/features/jobs/job-move-menu";
import type { Column } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { cn } from "@/lib/utils";
import { useApplylineUiStore } from "@/store/applyline-ui-store";
import { useBoardDragStore } from "@/store/board-drag-store";

type BoardColumnProps = {
  column: Column;
  columns: Column[];
  hasActiveFilters: boolean;
  isSelecting: boolean;
  jobs: BoardJob[];
  now: Date;
  onMove: (jobId: string, move: JobMenuMove) => void;
  onSelectColumn: (columnId: string) => void;
  onSortChange: (columnId: string, sort: JobSortMode) => void;
  onToggleSelect: (jobId: string, isRange: boolean) => void;
  sort: JobSortMode;
};

export const BoardColumn = memo(function BoardColumn({
  column,
  columns,
  hasActiveFilters,
  isSelecting,
  jobs,
  now,
  onMove,
  onSelectColumn,
  onSortChange,
  onToggleSelect,
  sort,
}: BoardColumnProps) {
  const openCreate = useApplylineUiStore((state) => state.openCreate);
  const isDropTarget = useBoardDragStore((state) => state.dropTarget?.columnId === column.id);
  const columnRef = useRef<HTMLElement | null>(null);
  const isManualOrder = sort === "manual";

  useEffect(() => {
    if (!columnRef.current) {
      return;
    }

    return dropTargetForElements({
      element: columnRef.current,
      getData: () => getColumnDropData(column.id),
    });
  }, [column.id]);

  return (
    <section
      aria-label={column.name}
      className={cn(
        "flex h-full min-h-0 max-h-full w-[19rem] max-w-[19rem] shrink-0 flex-col overflow-hidden rounded-lg border bg-card/85 transition-colors motion-reduce:transition-none",
        // An outline, because the board's scroll area would cut off a ring around the first column.
        isDropTarget &&
          "bg-primary/10 outline outline-2 -outline-offset-2 outline-primary dark:bg-primary/20",
      )}
      ref={columnRef}
    >
      <header className="flex min-w-0 shrink-0 items-center gap-2 border-b bg-background/38 p-3">
        <BoardIconTile
          className="size-7 [&_svg]:size-[18px]"
          color={column.color}
          icon={column.icon}
        />
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold tracking-normal" title={column.name}>
          {column.name}
        </h2>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{jobs.length}</span>
        <Button
          aria-label={`Add job to ${column.name}`}
          className="size-7 shrink-0 border-primary/25 text-primary hover:border-primary/50 hover:bg-primary/[0.07]"
          onClick={() => openCreate(column.id)}
          size="icon"
          title={`Add job to ${column.name}`}
          variant="outline"
        >
          <Plus className="size-3.5" />
        </Button>
        <ColumnSortMenu
          columnName={column.name}
          onSortChange={(nextSort) => onSortChange(column.id, nextSort)}
          sort={sort}
        />
        <ColumnMenu
          column={column}
          columns={columns}
          jobCount={jobs.length}
          onSelectAll={() => onSelectColumn(column.id)}
        />
      </header>
      <ColumnJobList
        canReorder={isManualOrder && !hasActiveFilters}
        column={column}
        columns={columns}
        isManualOrder={isManualOrder}
        isSelecting={isSelecting}
        jobs={jobs}
        now={now}
        onMove={onMove}
        onToggleSelect={onToggleSelect}
      />
    </section>
  );
});
