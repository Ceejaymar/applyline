"use client";

import { useCallback, useEffect, useRef } from "react";
import { autoScrollForElements } from "@atlaskit/pragmatic-drag-and-drop-auto-scroll/element";
import { defaultRangeExtractor, useVirtualizer, type Range } from "@tanstack/react-virtual";

import { JobCard } from "@/features/jobs/job-card";
import type { JobMenuMove } from "@/features/jobs/job-move-menu";
import type { Column } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { useBoardDragStore } from "@/store/board-drag-store";

// Only a first guess: every mounted card reports its real height.
const estimatedRowHeight = 97;

type ColumnJobListProps = {
  canReorder: boolean;
  column: Column;
  columns: Column[];
  isManualOrder: boolean;
  jobs: BoardJob[];
  now: Date;
  onMove: (jobId: string, move: JobMenuMove) => void;
};

export function ColumnJobList({
  canReorder,
  column,
  columns,
  isManualOrder,
  jobs,
  now,
  onMove,
}: ColumnJobListProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const draggingJobId = useBoardDragStore((state) => state.draggingJobId);
  const landedJob = useBoardDragStore((state) => state.landedJob);
  const isEndOfColumnTarget = useBoardDragStore(
    (state) => state.dropTarget?.columnId === column.id && state.dropTarget.anchorJobId === null,
  );
  const draggingIndex = draggingJobId ? jobs.findIndex((job) => job.id === draggingJobId) : -1;
  const landedIndex = landedJob ? jobs.findIndex((job) => job.id === landedJob.jobId) : -1;
  const scrolledToLandedJobRef = useRef<typeof landedJob>(null);

  const virtualizer = useVirtualizer({
    count: jobs.length,
    estimateSize: () => estimatedRowHeight,
    getItemKey: useCallback((index: number) => jobs[index].id, [jobs]),
    getScrollElement: () => scrollRef.current,
    overscan: 6,
    // Keep the dragged card mounted when it scrolls away: the browser stops
    // reporting a drag whose source element is gone.
    rangeExtractor: useCallback(
      (range: Range) => {
        const indexes = defaultRangeExtractor(range);

        return draggingIndex < 0 || indexes.includes(draggingIndex)
          ? indexes
          : [...indexes, draggingIndex].sort((a, b) => a - b);
      },
      [draggingIndex],
    ),
    useFlushSync: false,
  });

  useEffect(() => {
    const element = scrollRef.current;

    if (!element || !isManualOrder) {
      return;
    }

    return autoScrollForElements({ element, getAllowedAxis: () => "vertical" });
  }, [isManualOrder]);

  // Date-sorted columns choose where a card lands, so bring it into view.
  useEffect(() => {
    if (landedIndex < 0 || scrolledToLandedJobRef.current === landedJob) {
      return;
    }

    scrolledToLandedJobRef.current = landedJob;
    virtualizer.scrollToIndex(landedIndex, { align: "auto" });
  }, [landedIndex, landedJob, virtualizer]);

  return (
    <div
      className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-2.5 [scrollbar-width:thin]"
      ref={scrollRef}
    >
      {jobs.length === 0 ? (
        <div
          aria-label={`${column.name} drop zone, empty`}
          className="grid h-28 place-items-center rounded-md border border-dashed bg-background/55 px-5 text-center text-xs leading-5 text-muted-foreground"
          role="region"
        >
          No jobs yet.
        </div>
      ) : (
        <div
          aria-label={`${column.name} jobs`}
          className="relative w-full"
          role="list"
          style={{ height: virtualizer.getTotalSize() }}
        >
          {virtualizer.getVirtualItems().map(({ index, key, start }) => (
            <div
              aria-posinset={index + 1}
              aria-setsize={jobs.length}
              className="absolute left-0 top-0 w-full"
              data-index={index}
              key={key}
              ref={virtualizer.measureElement}
              role="listitem"
              style={{ transform: `translateY(${start}px)` }}
            >
              <JobCard
                canReorder={canReorder}
                columns={columns}
                isFirst={index === 0}
                isLast={index === jobs.length - 1}
                isManualOrder={isManualOrder}
                job={jobs[index]}
                now={now}
                onMove={onMove}
              />
            </div>
          ))}
          {isEndOfColumnTarget && isManualOrder ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-[3px] h-0.5 rounded-full bg-primary"
            />
          ) : null}
        </div>
      )}
    </div>
  );
}
