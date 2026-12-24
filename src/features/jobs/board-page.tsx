"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { autoScrollForElements } from "@atlaskit/pragmatic-drag-and-drop-auto-scroll/element";
import { Plus } from "lucide-react";

import { EmptyState } from "@/components/app/empty-state";
import { ErrorPanel } from "@/components/app/error-panel";
import { Button } from "@/components/ui/button";
import { BoardSwitcher } from "@/features/boards/board-switcher";
import { useActiveBoard } from "@/features/boards/use-active-board";
import { AddJobDialog } from "@/features/jobs/add-job-dialog";
import { BoardColumn } from "@/features/jobs/board-column";
import { BoardToolbar } from "@/features/jobs/board-toolbar";
import { ColumnCreateDialog } from "@/features/jobs/column-dialog";
import { sortJobsForColumn } from "@/features/jobs/job-helpers";
import { SelectionBar } from "@/features/jobs/selection-bar";
import { useBoardDrag } from "@/features/jobs/use-board-drag";
import { useBoardFilters } from "@/features/jobs/use-board-filters";
import { useJobMoves } from "@/features/jobs/use-job-moves";
import { useJobSelection } from "@/features/jobs/use-job-selection";
import { useBoardData, type BoardJob } from "@/lib/use-jobs";
import { useNow } from "@/lib/use-now";
import { useApplylineUiStore } from "@/store/applyline-ui-store";

export function BoardPage() {
  const {
    boards,
    columns: allColumns,
    companies,
    error,
    isLoading,
    jobs: savedJobs,
    sources,
  } = useBoardData();
  const columnSorts = useApplylineUiStore((state) => state.columnSorts);
  const setColumnSort = useApplylineUiStore((state) => state.setColumnSort);
  const now = useNow();
  const [isCreatingColumn, setIsCreatingColumn] = useState(false);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const {
    jobs: allJobs,
    moveAnnouncement,
    moveJobFromMenu,
    moveJobs,
  } = useJobMoves({ columns: allColumns, savedJobs });
  const {
    board,
    boardColumns: columns,
    boardJobs: jobs,
  } = useActiveBoard({ boards, columns: allColumns, jobs: allJobs });
  const boardId = board?.id;
  const { filteredJobs, filters, hasActiveFilters, updateFilters } = useBoardFilters(boardId, jobs);
  const tags = useMemo(
    () =>
      Array.from(new Set(jobs.flatMap((job) => job.tags)))
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [jobs],
  );
  const jobsByColumn = useMemo(() => {
    const groups = new Map<string, BoardJob[]>(columns.map((column) => [column.id, []]));

    for (const job of filteredJobs) {
      groups.get(job.columnId)?.push(job);
    }

    return new Map(
      Array.from(groups, ([columnId, columnJobs]) => [
        columnId,
        sortJobsForColumn(columnJobs, columnSorts[columnId]),
      ]),
    );
  }, [columnSorts, columns, filteredJobs]);
  const { clearSelection, deleteSelectedJobs, selectColumn, selectedJobs, toggleJob } =
    useJobSelection(boardId, jobsByColumn);
  const hasColumns = !isLoading && columns.length > 0;

  useBoardDrag({
    getSort: (columnId) => columnSorts[columnId] ?? "latest",
    hasActiveFilters,
    jobs,
    onMove: moveJobs,
    selectedJobs,
  });

  useEffect(() => {
    if (!hasColumns || !boardRef.current) {
      return;
    }

    return autoScrollForElements({
      element: boardRef.current,
      getAllowedAxis: () => "horizontal",
    });
  }, [boardId, hasColumns]);

  if (error) {
    return <ErrorPanel message={error.message} />;
  }

  return (
    <div className="flex h-[calc(100dvh-7rem)] min-h-0 max-h-[calc(100dvh-7rem)] flex-col gap-5 overflow-hidden">
      <div aria-live="polite" className="sr-only">
        {moveAnnouncement}
      </div>
      <BoardToolbar
        boardSwitcher={
          board ? (
            <BoardSwitcher board={board} boards={boards} columns={allColumns} jobs={allJobs} />
          ) : (
            "Board"
          )
        }
        filters={filters}
        jobCount={filteredJobs.length}
        onCreateColumn={() => setIsCreatingColumn(true)}
        onFiltersChange={updateFilters}
        sources={sources}
        tags={tags}
      />
      {isLoading ? (
        <div className="flex min-w-0 max-w-full gap-3 overflow-hidden pb-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              className="h-[32rem] w-[19rem] shrink-0 animate-pulse rounded-lg border bg-muted/45"
              key={index}
            />
          ))}
        </div>
      ) : columns.length === 0 ? (
        <EmptyState
          action={
            <Button onClick={() => setIsCreatingColumn(true)}>
              <Plus />
              Create column
            </Button>
          }
          description="Columns keep applications moving from wishlist to offer."
          title="Create your first column"
        />
      ) : (
        <div
          className="flex min-h-0 min-w-0 flex-1 items-stretch gap-3 overflow-x-auto overflow-y-hidden pb-4 [scrollbar-width:thin]"
          key={boardId}
          ref={boardRef}
        >
          {columns.map((column) => (
            <BoardColumn
              column={column}
              columns={columns}
              hasActiveFilters={hasActiveFilters}
              isSelecting={selectedJobs.length > 0}
              jobs={jobsByColumn.get(column.id) ?? []}
              key={column.id}
              now={now}
              onMove={moveJobFromMenu}
              onSelectColumn={selectColumn}
              onSortChange={setColumnSort}
              onToggleSelect={toggleJob}
              sort={columnSorts[column.id] ?? "latest"}
            />
          ))}
          <button
            className="flex w-[19rem] shrink-0 items-center justify-center gap-2 rounded-lg border-2 border-dashed text-base font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring motion-reduce:transition-none"
            onClick={() => setIsCreatingColumn(true)}
            type="button"
          >
            <Plus aria-hidden="true" className="size-5" />
            Add column
          </button>
        </div>
      )}
      <AddJobDialog
        boards={boards}
        columns={allColumns}
        companies={companies}
        defaultColumnId={columns[0]?.id}
        jobs={allJobs}
        sources={sources}
      />
      <ColumnCreateDialog
        boardId={boardId}
        onOpenChange={setIsCreatingColumn}
        open={isCreatingColumn}
      />
      <SelectionBar
        columns={columns.filter(({ id }) => selectedJobs.some(({ columnId }) => columnId !== id))}
        count={selectedJobs.length}
        onClear={clearSelection}
        onDelete={deleteSelectedJobs}
        onMove={(columnId) =>
          moveJobs({
            jobIds: selectedJobs.filter((job) => job.columnId !== columnId).map(({ id }) => id),
            shouldFocus: true,
            targetColumnId: columnId,
          })
        }
      />
    </div>
  );
}
