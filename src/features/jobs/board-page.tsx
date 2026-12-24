"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  monitorForElements,
  type ElementEventPayloadMap,
} from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import type { DropTargetRecord } from "@atlaskit/pragmatic-drag-and-drop/types";
import { autoScrollForElements } from "@atlaskit/pragmatic-drag-and-drop-auto-scroll/element";
import { AlertTriangle, CheckCircle2, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { planJobMove } from "@/db/job-move";
import { sortJobsForPersistence } from "@/db/utils";
import { BoardSwitcher } from "@/features/boards/board-switcher";
import { useActiveBoard } from "@/features/boards/use-active-board";
import { AddJobDialog } from "@/features/jobs/add-job-dialog";
import { ArchiveMoveDialog } from "@/features/jobs/archive-move-dialog";
import { BoardColumn } from "@/features/jobs/board-column";
import {
  getDraggedJobId,
  getDropTargetIndex,
  resolveDropTarget,
  type DropTarget,
} from "@/features/jobs/board-drag";
import { BoardToolbar } from "@/features/jobs/board-toolbar";
import { ColumnCreateDialog } from "@/features/jobs/column-dialog";
import { JobDrawer } from "@/features/jobs/job-drawer";
import {
  isNoUpdate14DaysJob,
  sortJobsForColumn,
  type JobSortMode,
} from "@/features/jobs/job-helpers";
import type { JobMenuMove } from "@/features/jobs/job-move-menu";
import {
  applyOptimisticMoves,
  getPendingMoves,
  type OptimisticMove,
} from "@/features/jobs/optimistic-moves";
import { moveJobToColumn } from "@/lib/db";
import { isColumnStage, type ArchivedReason } from "@/lib/schemas";
import { useNow } from "@/lib/use-now";
import { useBoardData, type BoardJob } from "@/lib/use-jobs";
import { useApplylineUiStore } from "@/store/applyline-ui-store";
import { useBoardDragStore } from "@/store/board-drag-store";

function getColumnSort(columnSorts: Record<string, JobSortMode>, columnId: string) {
  return columnSorts[columnId] ?? "latest";
}

type JobMove = {
  jobId: string;
  /** Keyboard users keep their place by following the card they moved. */
  shouldFocus: boolean;
  targetColumnId: string;
  targetIndex?: number;
};

type BoardToast = {
  message: string;
  type: "error" | "success";
};

export function BoardPage() {
  const {
    activities,
    boards,
    columns: allColumns,
    companies,
    contacts,
    jobContacts,
    jobs: savedJobs,
    sources,
    isLoading,
    error,
  } = useBoardData();
  const activeJobId = useApplylineUiStore((state) => state.activeJobId);
  const columnSorts = useApplylineUiStore((state) => state.columnSorts);
  const setColumnSort = useApplylineUiStore((state) => state.setColumnSort);
  const now = useNow();
  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [selectedSource, setSelectedSource] = useState("");
  const [computedFilter, setComputedFilter] = useState("");
  const [optimisticMoves, setOptimisticMoves] = useState<OptimisticMove[]>([]);
  const [isCreatingColumn, setIsCreatingColumn] = useState(false);
  const [pendingArchiveMove, setPendingArchiveMove] = useState<JobMove | null>(null);
  const [toast, setToast] = useState<BoardToast | null>(null);
  const [moveAnnouncement, setMoveAnnouncement] = useState("");
  const boardRef = useRef<HTMLDivElement | null>(null);
  const allJobs = useMemo(
    () => applyOptimisticMoves(savedJobs, optimisticMoves),
    [optimisticMoves, savedJobs],
  );
  const {
    board,
    boardColumns: columns,
    boardJobs: jobs,
  } = useActiveBoard({ boards, columns: allColumns, jobs: allJobs });
  const boardId = board?.id;
  const tags = useMemo(
    () =>
      Array.from(new Set(jobs.flatMap((job) => job.tags)))
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    [jobs],
  );
  const filteredJobs = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();

    return jobs.filter((job) => {
      const matchesSearch =
        !normalizedSearch ||
        [job.title, job.companyName, job.location, job.sourceName]
          .filter(Boolean)
          .some((value) => value!.toLocaleLowerCase().includes(normalizedSearch));
      const matchesTag = !selectedTag || job.tags.includes(selectedTag);
      const matchesSource = !selectedSource || job.sourceId === selectedSource;
      const matchesComputedFilter =
        computedFilter !== "no-update-14-days" || isNoUpdate14DaysJob(job);

      return matchesSearch && matchesTag && matchesSource && matchesComputedFilter;
    });
  }, [computedFilter, jobs, search, selectedSource, selectedTag]);
  const hasActiveFilters = Boolean(
    search.trim() || selectedTag || selectedSource || computedFilter,
  );
  const jobsByColumn = useMemo(() => {
    const groups = new Map<string, BoardJob[]>(columns.map((column) => [column.id, []]));

    for (const job of filteredJobs) {
      groups.get(job.columnId)?.push(job);
    }

    return new Map(
      Array.from(groups, ([columnId, columnJobs]) => [
        columnId,
        sortJobsForColumn(columnJobs, getColumnSort(columnSorts, columnId)),
      ]),
    );
  }, [columnSorts, columns, filteredJobs]);
  const activeJob = allJobs.find((job) => job.id === activeJobId) ?? null;
  const hasColumns = !isLoading && columns.length > 0;

  useEffect(() => {
    const rawToast = sessionStorage.getItem("applyline:toast");

    if (!rawToast) {
      return;
    }

    sessionStorage.removeItem("applyline:toast");

    try {
      const parsedToast = JSON.parse(rawToast) as Partial<BoardToast>;

      if (
        (parsedToast.type === "success" || parsedToast.type === "error") &&
        parsedToast.message
      ) {
        setToast({ type: parsedToast.type, message: parsedToast.message });
      }
    } catch {
      return;
    }
  }, []);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timeoutId = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  // Tags and searches from one board rarely make sense on the next.
  useEffect(() => {
    setSearch("");
    setSelectedTag("");
    setSelectedSource("");
    setComputedFilter("");
  }, [boardId]);

  useEffect(() => {
    setOptimisticMoves((moves) => getPendingMoves(savedJobs, moves));
  }, [savedJobs]);

  async function saveMove(
    { jobId, shouldFocus, targetColumnId, targetIndex }: JobMove,
    archivedReason?: ArchivedReason,
  ) {
    const job = jobs.find((nextJob) => nextJob.id === jobId);

    if (!job) {
      return;
    }

    const timestamp = new Date().toISOString();
    const plan = planJobMove({
      archivedReason,
      columnId: targetColumnId,
      job,
      targetColumnJobs: jobs.filter((nextJob) => nextJob.columnId === targetColumnId),
      targetIndex,
      timestamp,
    });

    if (!plan) {
      return;
    }

    const optimisticMove: OptimisticMove = { ...plan, jobId, timestamp };
    const columnName = columns.find((column) => column.id === targetColumnId)?.name;

    setOptimisticMoves((moves) => [...moves, optimisticMove]);
    useBoardDragStore.getState().markLanded({ jobId, shouldFocus });
    setMoveAnnouncement(
      job.columnId === targetColumnId
        ? `Reordered ${job.title} in ${columnName}.`
        : `Moved ${job.title} to ${columnName}.`,
    );

    try {
      await moveJobToColumn(jobId, targetColumnId, { archivedReason, targetIndex, timestamp });
    } catch (moveError) {
      console.error("[BoardPage] moveJobToColumn failed", {
        error: moveError,
        isFiltered: hasActiveFilters,
        jobId,
        targetColumnId,
        targetIndex,
      });
      setOptimisticMoves((moves) => moves.filter((move) => move !== optimisticMove));
      setMoveAnnouncement("");
      setToast({
        type: "error",
        message: "The job could not be moved. Your board was not changed.",
      });
    }
  }

  function requestMove(move: JobMove) {
    const job = jobs.find((nextJob) => nextJob.id === move.jobId);

    if (
      isColumnStage(move.targetColumnId, "archived") &&
      !isColumnStage(job?.columnId, "archived")
    ) {
      setPendingArchiveMove(move);
      return;
    }

    void saveMove(move);
  }

  function getDropTarget(jobId: string, dropTargets: DropTargetRecord[]) {
    const job = jobs.find((nextJob) => nextJob.id === jobId);

    return job
      ? resolveDropTarget({
          activeJob: job,
          dropTargets,
          getSort: (columnId) => getColumnSort(columnSorts, columnId),
          hasActiveFilters,
        })
      : null;
  }

  function dropJob(jobId: string, dropTarget: DropTarget) {
    requestMove({
      jobId,
      shouldFocus: false,
      targetColumnId: dropTarget.columnId,
      targetIndex: getDropTargetIndex({ activeJobId: jobId, dropTarget, jobs }),
    });
  }

  function moveJobFromMenu(jobId: string, move: JobMenuMove) {
    if (move.type === "column") {
      requestMove({ jobId, shouldFocus: true, targetColumnId: move.columnId });
      return;
    }

    const job = jobs.find((nextJob) => nextJob.id === jobId);

    if (!job) {
      return;
    }

    const index = jobs
      .filter((nextJob) => nextJob.columnId === job.columnId)
      .toSorted(sortJobsForPersistence)
      .findIndex((nextJob) => nextJob.id === jobId);
    const targetIndex = { down: index + 1, top: 0, up: index - 1 }[move.type];

    requestMove({ jobId, shouldFocus: true, targetColumnId: job.columnId, targetIndex });
  }

  // Lets the drag monitor and memoized cards call the newest handlers without
  // re-subscribing or re-rendering whenever board data changes.
  const handlersRef = useRef({ dropJob, getDropTarget, moveJobFromMenu });

  useLayoutEffect(() => {
    handlersRef.current = { dropJob, getDropTarget, moveJobFromMenu };
  });

  const onMenuMove = useCallback(
    (jobId: string, move: JobMenuMove) => handlersRef.current.moveJobFromMenu(jobId, move),
    [],
  );

  useEffect(() => {
    const { endDrag, setDropTarget, startDrag } = useBoardDragStore.getState();
    const updateDropTarget = ({
      location,
      source,
    }: ElementEventPayloadMap["onDrag" | "onDropTargetChange"]) =>
      setDropTarget(
        handlersRef.current.getDropTarget(
          getDraggedJobId(source.data)!,
          location.current.dropTargets,
        ),
      );
    const stopMonitoring = monitorForElements({
      canMonitor: ({ source }) => getDraggedJobId(source.data) !== null,
      onDragStart: ({ source }) => startDrag(getDraggedJobId(source.data)!),
      // Moving between cards fires only onDropTargetChange; moving within one card,
      // which can change the nearest edge, fires only onDrag.
      onDrag: updateDropTarget,
      onDropTargetChange: updateDropTarget,
      onDrop: ({ location, source }) => {
        const jobId = getDraggedJobId(source.data)!;
        const dropTarget = handlersRef.current.getDropTarget(jobId, location.current.dropTargets);

        endDrag();

        if (dropTarget) {
          handlersRef.current.dropJob(jobId, dropTarget);
        }
      },
    });

    return () => {
      stopMonitoring();
      endDrag();
    };
  }, []);

  useEffect(() => {
    if (!hasColumns || !boardRef.current) {
      return;
    }

    return autoScrollForElements({
      element: boardRef.current,
      getAllowedAxis: () => "horizontal",
    });
  }, [boardId, hasColumns]);

  async function confirmArchiveMove(archivedReason?: ArchivedReason) {
    if (!pendingArchiveMove) {
      return;
    }

    setPendingArchiveMove(null);
    await saveMove(pendingArchiveMove, archivedReason);
  }

  if (error) {
    return (
      <div className="rounded-lg border bg-card p-5 text-sm text-destructive shadow-sm">
        {error.message}
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-7rem)] min-h-0 max-h-[calc(100dvh-7rem)] flex-col gap-5 overflow-hidden">
      {toast ? (
        <div
          className={
            toast.type === "error"
              ? "fixed bottom-4 right-4 z-[70] flex w-[calc(100vw-2rem)] max-w-sm items-start justify-between gap-3 rounded-lg border border-destructive/30 bg-card px-4 py-3 text-sm text-card-foreground shadow-soft sm:bottom-6 sm:right-6"
              : "fixed bottom-4 right-4 z-[70] flex w-[calc(100vw-2rem)] max-w-sm items-start justify-between gap-3 rounded-lg border border-success/30 bg-card px-4 py-3 text-sm text-card-foreground shadow-soft sm:bottom-6 sm:right-6"
          }
          role={toast.type === "error" ? "alert" : "status"}
        >
          <div className="flex min-w-0 items-start gap-2">
            {toast.type === "error" ? (
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
            ) : (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
            )}
            <span className="min-w-0 font-medium leading-5">{toast.message}</span>
          </div>
          <Button
            aria-label="Dismiss notification"
            className="-mr-1 -mt-1 size-7 shrink-0 text-muted-foreground hover:bg-secondary hover:text-foreground"
            onClick={() => setToast(null)}
            size="icon"
            variant="ghost"
          >
            <X />
          </Button>
        </div>
      ) : null}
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
        computedFilter={computedFilter}
        jobCount={filteredJobs.length}
        onComputedFilterChange={setComputedFilter}
        onCreateColumn={() => setIsCreatingColumn(true)}
        onSearchChange={setSearch}
        onSourceChange={setSelectedSource}
        onTagChange={setSelectedTag}
        search={search}
        selectedSource={selectedSource}
        selectedTag={selectedTag}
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
        <div className="grid min-h-[24rem] place-items-center rounded-lg border border-dashed bg-card/70 p-8 text-center">
          <div>
            <h2 className="text-lg font-semibold">Create your first column</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Columns keep applications moving from wishlist to offer.
            </p>
            <Button className="mt-4" onClick={() => setIsCreatingColumn(true)}>
              <Plus />
              Create column
            </Button>
          </div>
        </div>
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
              jobs={jobsByColumn.get(column.id) ?? []}
              key={column.id}
              now={now}
              onMove={onMenuMove}
              onSortChange={setColumnSort}
              sort={getColumnSort(columnSorts, column.id)}
            />
          ))}
        </div>
      )}
      <JobDrawer
        activities={activities}
        boards={boards}
        columns={allColumns}
        companies={companies}
        contacts={contacts}
        job={activeJob}
        jobContacts={jobContacts}
        jobs={allJobs}
        sources={sources}
      />
      <AddJobDialog
        boards={boards}
        columns={allColumns}
        companies={companies}
        defaultColumnId={columns[0]?.id}
        jobs={allJobs}
        onCreated={() =>
          setToast({
            type: "success",
            message: "Job added to your board.",
          })
        }
        sources={sources}
      />
      <ColumnCreateDialog
        boardId={boardId}
        onOpenChange={setIsCreatingColumn}
        open={isCreatingColumn}
      />
      <ArchiveMoveDialog
        job={jobs.find((job) => job.id === pendingArchiveMove?.jobId) ?? null}
        onCancel={() => setPendingArchiveMove(null)}
        onConfirm={confirmArchiveMove}
        open={Boolean(pendingArchiveMove)}
      />
    </div>
  );
}
