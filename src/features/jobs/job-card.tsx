"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import {
  draggable,
  dropTargetForElements,
} from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import { attachClosestEdge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/attach-closest-edge";
import { Building2, Check, ExternalLink, Trash2, X } from "lucide-react";

import {
  isValidHexColor,
  normalizeHexColor,
} from "@/features/companies/company-normalization";
import { getJobDragData } from "@/features/jobs/board-drag";
import { JobMoveMenu, type JobMenuMove } from "@/features/jobs/job-move-menu";
import { TagBadge } from "@/features/jobs/tag-badge";
import { getJobDisplayTimestamp, getJobDisplayTimestampTitle } from "@/lib/dates";
import { deleteJobPermanently } from "@/lib/db";
import type { Column } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { cn } from "@/lib/utils";
import { useApplylineUiStore } from "@/store/applyline-ui-store";
import { useBoardDragStore } from "@/store/board-drag-store";
import { useJobSelectionStore } from "@/store/job-selection-store";

type JobCardProps = {
  canReorder: boolean;
  columns: Column[];
  isFirst: boolean;
  isLast: boolean;
  isManualOrder: boolean;
  /** True while any job on the board is selected. */
  isSelecting: boolean;
  job: BoardJob;
  now: Date;
  onMove: (jobId: string, move: JobMenuMove) => void;
  onToggleSelect: (jobId: string, isRange: boolean) => void;
};

type JobCardSurfaceProps = {
  isDragging?: boolean;
  isLanded?: boolean;
  isSelected?: boolean;
  isSelecting?: boolean;
  job: BoardJob;
  moveMenu?: ReactNode;
  now?: Date;
  onDelete?: () => Promise<void>;
  onOpen?: () => void;
  onToggleSelect?: (isRange: boolean) => void;
  ref?: Ref<HTMLElement>;
};

const neutralAccentColor = "hsl(var(--muted-foreground) / 0.25)";

// Cards unmount as they scroll away, so failures are remembered here. Otherwise
// every broken logo would be requested again each time its card scrolls back.
const failedLogoUrls = new Set<string>();

function CompanyLogoMark({ job }: { job: BoardJob }) {
  const [, setFailureCount] = useState(0);
  const imageUrl = [job.companyIconUrl, job.companyLogoUrl]
    .filter((url): url is string => Boolean(url))
    .find((url) => !failedLogoUrls.has(url));

  return (
    <span className="grid size-4 shrink-0 place-items-center overflow-hidden rounded-sm border border-border/70 bg-background">
      {imageUrl ? (
        <img
          alt=""
          className="size-full object-contain"
          // Images are draggable by default, which would start dragging the logo.
          draggable={false}
          onError={() => {
            failedLogoUrls.add(imageUrl);
            setFailureCount((count) => count + 1);
          }}
          src={imageUrl}
        />
      ) : (
        <Building2 aria-hidden="true" className="size-3 text-muted-foreground" />
      )}
    </span>
  );
}

export function JobCardSurface({
  isDragging,
  isLanded,
  isSelected = false,
  isSelecting = false,
  job,
  moveMenu,
  now = new Date(),
  onDelete,
  onOpen,
  onToggleSelect,
  ref,
}: JobCardSurfaceProps) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  // Otherwise the question would still be there once selecting ends.
  if (isSelecting && isConfirmingDelete) {
    setIsConfirmingDelete(false);
  }

  const shownTags = job.tags.slice(0, 2);
  const companyBrandColor = normalizeHexColor(job.companyBrandColor);
  const accentColor = companyBrandColor && isValidHexColor(companyBrandColor)
    ? companyBrandColor
    : neutralAccentColor;
  // While selecting, the bar at the bottom acts on every selected job instead.
  const hasActions = !isSelecting && Boolean(job.link || moveMenu || onDelete);

  return (
    <article
      aria-label={onOpen ? `${job.title} at ${job.companyName}` : undefined}
      aria-pressed={isSelecting ? isSelected : undefined}
      className={cn(
        "group relative w-full max-w-full select-none overflow-hidden rounded-md border bg-card text-card-foreground transition duration-150 motion-safe:hover:-translate-y-0.5 hover:border-primary/28 motion-reduce:transition-none",
        onOpen && "cursor-grab focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isSelected && "border-primary/55 bg-primary/[0.07] hover:border-primary/70",
        // Set while the browser takes the drag image, when dragging several jobs.
        "data-[drag-count]:after:absolute data-[drag-count]:after:right-2 data-[drag-count]:after:top-2 data-[drag-count]:after:rounded data-[drag-count]:after:bg-primary data-[drag-count]:after:px-1.5 data-[drag-count]:after:py-0.5 data-[drag-count]:after:text-xs data-[drag-count]:after:font-semibold data-[drag-count]:after:text-primary-foreground data-[drag-count]:after:content-[attr(data-drag-count)]",
        isDragging && "opacity-40",
        isLanded && "animate-landed motion-reduce:animate-none",
      )}
      onClick={(event) => {
        if (
          onToggleSelect &&
          (isSelecting || event.ctrlKey || event.metaKey || event.shiftKey)
        ) {
          onToggleSelect(event.shiftKey);
          return;
        }
        if (isConfirmingDelete) {
          setIsConfirmingDelete(false);
          return;
        }
        onOpen?.();
      }}
      onKeyDown={(event) => {
        if (isConfirmingDelete) {
          if (event.key === "Escape") setIsConfirmingDelete(false);
          return;
        }
        if (!onOpen) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (isSelecting && onToggleSelect) {
            onToggleSelect(event.shiftKey);
          } else {
            onOpen();
          }
        }
      }}
      ref={ref}
      role={onOpen ? "button" : undefined}
      tabIndex={onOpen ? 0 : undefined}
    >
      <div className="absolute inset-x-0 top-0 h-0.5" style={{ backgroundColor: accentColor }} />

      {/* Action icons — top-right corner, hover-reveal with frosted backdrop */}
      {hasActions && !isConfirmingDelete ? (
        <div
          className="pointer-events-none absolute right-2 top-2 flex items-center gap-px rounded-md border border-border/40 bg-card/80 px-0.5 py-0.5 opacity-0 backdrop-blur-sm transition-opacity duration-150 has-[:focus-visible]:pointer-events-auto has-[[data-state=open]]:pointer-events-auto has-[:focus-visible]:opacity-100 has-[[data-state=open]]:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-visible:pointer-events-auto group-focus-visible:opacity-100 group-data-[drag-preview]:hidden motion-reduce:transition-none"
          data-card-actions
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {moveMenu}
          {job.link ? (
            <a
              aria-label={`Open posting for ${job.title}`}
              className="grid size-7 place-items-center rounded text-muted-foreground/70 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              // Links are draggable by default, and a drag would swallow the click.
              draggable={false}
              href={job.link}
              rel="noopener noreferrer"
              target="_blank"
              title={`Open posting for ${job.title}`}
            >
              <ExternalLink className="size-4" />
            </a>
          ) : null}
          {onDelete ? (
            <button
              aria-label={`Delete ${job.title}`}
              className="grid size-7 place-items-center rounded text-muted-foreground/70 transition-colors hover:text-destructive focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              onClick={(e) => {
                e.stopPropagation();
                setIsConfirmingDelete(true);
              }}
              onKeyDown={(e) => e.stopPropagation()}
              title={`Delete ${job.title}`}
              type="button"
            >
              <Trash2 className="size-4" />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Delete confirmation — top-right corner, same frosted pill */}
      {isConfirmingDelete ? (
        <div
          className="absolute right-2 top-2 flex items-center gap-1 rounded-md border border-border/40 bg-card/80 px-1.5 py-1 backdrop-blur-sm"
          data-card-actions
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <button
            aria-label="Cancel delete"
            className="grid size-5 place-items-center rounded text-muted-foreground/70 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            onClick={(e) => { e.stopPropagation(); setIsConfirmingDelete(false); }}
            type="button"
          >
            <X className="size-3.5" />
          </button>
          <button
            aria-label="Confirm delete"
            className="text-[11px] font-medium text-destructive transition-opacity hover:opacity-70 focus-visible:outline-none"
            onClick={async (e) => { e.stopPropagation(); await onDelete?.(); }}
            type="button"
          >
            Delete
          </button>
        </div>
      ) : null}

      <div className="px-3.5 py-3">
        {/* Title row — full width */}
        <div className="min-w-0">
          <div className="flex min-w-0 items-center">
            {onToggleSelect ? (
              // Slides out on hover, and stays out for every card while selecting.
              <div
                className={cn(
                  "h-4 shrink-0 transition-[width,opacity] duration-150 ease-out motion-reduce:transition-none",
                  isSelecting
                    ? "w-6"
                    : "w-0 opacity-0 group-focus-within:w-6 group-focus-within:opacity-100 group-hover:w-6 group-hover:opacity-100 group-data-[drag-preview]:w-0 group-data-[drag-preview]:opacity-0 [@media(hover:none)]:w-6 [@media(hover:none)]:opacity-100",
                )}
                data-card-actions
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
              >
                <button
                  aria-checked={isSelected}
                  aria-label={`Select ${job.title}`}
                  className={cn(
                    // The pseudo-element makes the small box easier to hit.
                    "relative grid size-4 place-items-center rounded-[4px] border border-muted-foreground/60 bg-background text-primary-foreground transition-colors before:absolute before:-inset-x-1.5 before:-inset-y-2 before:content-[''] hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected && "border-primary bg-primary",
                  )}
                  onClick={(event) => onToggleSelect(event.shiftKey)}
                  role="checkbox"
                  type="button"
                >
                  {isSelected ? <Check aria-hidden="true" className="size-3" strokeWidth={3} /> : null}
                </button>
              </div>
            ) : null}
            <h3
              className="min-w-0 truncate text-sm font-semibold leading-5 tracking-normal"
              title={job.title}
            >
              {job.title}
            </h3>
          </div>
          <p
            className="mt-0.5 flex min-w-0 max-w-full items-center gap-1 overflow-hidden text-[13px] leading-[1.125rem] text-foreground/80"
            title={job.companyName}
          >
            <CompanyLogoMark job={job} />
            <span className="min-w-0 truncate">{job.companyName}</span>
          </p>
        </div>

        {/* Bottom row: tags left, timestamp right */}
        <div className="mt-2 flex min-w-0 items-center justify-between gap-2 overflow-hidden">
          <div className="flex min-w-0 items-center gap-1 overflow-hidden">
            {shownTags.map((tag) => (
              <TagBadge className="min-w-0 max-w-[5.75rem] truncate" key={tag} tag={tag} />
            ))}
          </div>

          <span
            aria-label={`Last activity: ${getJobDisplayTimestampTitle(job)}`}
            className="ml-auto shrink-0 text-right text-xs text-foreground/80"
            title={getJobDisplayTimestampTitle(job)}
          >
            {getJobDisplayTimestamp(job, now)}
          </span>
        </div>
      </div>
    </article>
  );
}

export const JobCard = memo(function JobCard({
  canReorder,
  columns,
  isFirst,
  isLast,
  isManualOrder,
  isSelecting,
  job,
  now,
  onMove,
  onToggleSelect,
}: JobCardProps) {
  const openJob = useApplylineUiStore((state) => state.openJob);
  const isDragging = useBoardDragStore((state) => state.draggingJobIds.includes(job.id));
  const dropEdge = useBoardDragStore((state) =>
    state.dropTarget?.anchorJobId === job.id ? state.dropTarget.edge : null,
  );
  const isLanded = useBoardDragStore(
    (state) => state.landedJobs?.jobIds.includes(job.id) ?? false,
  );
  const isSelected = useJobSelectionStore((state) => state.selectedJobIds.has(job.id));
  const shouldFocus = useBoardDragStore(
    (state) => state.landedJobs?.jobIds[0] === job.id && state.landedJobs.shouldFocus,
  );
  const rowRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const card = cardRef.current;

    if (!card) {
      return;
    }

    let isPressingAction = false;
    const onPointerDown = ({ target }: PointerEvent) => {
      isPressingAction =
        target instanceof Element && Boolean(target.closest("[data-card-actions]"));
    };
    const stopDragging = draggable({
      element: card,
      // The mouse often moves slightly during a click. On a button that must not start
      // a drag, because the browser then drops the click.
      canDrag: () => !isPressingAction && !card.querySelector("[data-state=open]"),
      getInitialData: () => getJobDragData(job.id),
      // The browser snapshots the card for the drag image, so hide its buttons first.
      onGenerateDragPreview: () => card.setAttribute("data-drag-preview", ""),
      onDragStart: () => card.removeAttribute("data-drag-preview"),
      onDrop: () => card.removeAttribute("data-drag-preview"),
    });

    card.addEventListener("pointerdown", onPointerDown, { capture: true });

    return () => {
      card.removeEventListener("pointerdown", onPointerDown, { capture: true });
      stopDragging();
    };
  }, [job.id]);

  useEffect(() => {
    const row = rowRef.current;

    if (!row || !isManualOrder) {
      return;
    }

    return dropTargetForElements({
      element: row,
      getData: ({ element, input }) =>
        attachClosestEdge(getJobDragData(job.id), {
          allowedEdges: ["top", "bottom"],
          element,
          input,
        }),
    });
  }, [isManualOrder, job.id]);

  useEffect(() => {
    if (shouldFocus) {
      cardRef.current?.focus({ preventScroll: true });
    }
  }, [shouldFocus]);

  return (
    // The gap between cards is padding here so there is no dead zone while dragging.
    <div className="relative w-full min-w-0 max-w-full pb-2" ref={rowRef}>
      <JobCardSurface
        isDragging={isDragging}
        isLanded={isLanded}
        isSelected={isSelected}
        isSelecting={isSelecting}
        job={job}
        moveMenu={
          <JobMoveMenu
            canReorder={canReorder}
            columnId={job.columnId}
            columns={columns}
            isFirst={isFirst}
            isLast={isLast}
            jobTitle={job.title}
            onMove={(move) => onMove(job.id, move)}
          />
        }
        now={now}
        onDelete={async () => { await deleteJobPermanently(job.id); }}
        onOpen={() => openJob(job.id)}
        onToggleSelect={(isRange) => onToggleSelect(job.id, isRange)}
        ref={cardRef}
      />
      {dropEdge ? (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded-full bg-primary",
            dropEdge === "top" ? "-top-[5px]" : "bottom-[3px]",
          )}
        />
      ) : null}
    </div>
  );
});
