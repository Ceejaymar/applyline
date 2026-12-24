"use client";

import { useMemo, useState } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/app/empty-state";
import { ErrorPanel } from "@/components/app/error-panel";
import { buttonVariants } from "@/components/ui/button";
import { BoardSwitcher } from "@/features/boards/board-switcher";
import { useActiveBoard } from "@/features/boards/use-active-board";
import { calculateMetrics } from "@/features/metrics/metrics";
import { NeedsAttention } from "@/features/metrics/needs-attention";
import { calculatePipelineMetrics } from "@/features/metrics/pipeline-metrics";
import { PipelinePanel } from "@/features/metrics/pipeline-panel";
import { PipelineView } from "@/features/metrics/pipeline-view";
import { ResponseStats } from "@/features/metrics/response-stats";
import { SourceConversionPanel } from "@/features/metrics/source-conversion-panel";
import { VelocityStrip } from "@/features/metrics/velocity-strip";
import { WeeklyChart } from "@/features/metrics/weekly-chart";
import { useBoardData } from "@/lib/use-jobs";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { useApplylineUiStore } from "@/store/applyline-ui-store";

type MetricsView = "overview" | "pipeline";

const VIEWS: { id: MetricsView; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "pipeline", label: "Pipeline" },
];

export function MetricsPage() {
  const {
    activities,
    boards,
    columns: allColumns,
    jobs: allJobs,
    sources,
    isLoading,
    error,
  } = useBoardData();
  const {
    board,
    boardColumns: columns,
    boardJobs: jobs,
  } = useActiveBoard({ boards, columns: allColumns, jobs: allJobs });
  const openJob = useApplylineUiStore((state) => state.openJob);
  const now = useNow();
  const [view, setView] = useState<MetricsView>("overview");
  const metrics = useMemo(
    () => calculateMetrics({ columns, jobs, now, sources }),
    [columns, jobs, now, sources],
  );
  const pipelineMetrics = useMemo(
    () => calculatePipelineMetrics({ activities, columns, jobs }),
    [activities, columns, jobs],
  );

  if (error) {
    return <ErrorPanel message={error.message} />;
  }

  return (
    <div className="grid gap-5">
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-lg font-semibold tracking-normal">Metrics</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            How your job search is moving.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {board ? (
            <BoardSwitcher
              board={board}
              boards={boards}
              columns={allColumns}
              jobs={allJobs}
              variant="button"
            />
          ) : null}
          <span className="text-sm text-muted-foreground">
            {isLoading ? "Loading..." : `${metrics.totalJobs} tracked jobs`}
          </span>
          <div className="flex items-center rounded-md bg-secondary p-0.5">
            {VIEWS.map(({ id, label }) => (
              <button
                className={cn(
                  "rounded px-3 py-1 text-sm font-medium transition-colors",
                  view === id
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
                key={id}
                onClick={() => setView(id)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3">
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="h-44 animate-pulse rounded-lg border bg-muted/45" />
            <div className="h-44 animate-pulse rounded-lg border bg-muted/45" />
          </div>
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            <div className="h-40 animate-pulse rounded-lg border bg-muted/45" />
            <div className="h-40 animate-pulse rounded-lg border bg-muted/45" />
          </div>
          <div className="h-16 animate-pulse rounded-lg border bg-muted/45" />
        </div>
      ) : jobs.length === 0 ? (
        <EmptyState
          action={
            <Link className={buttonVariants({ variant: "outline" })} href="/">
              Go to Board
            </Link>
          }
          description="Metrics will appear here once you add job applications to your board."
          icon={ChartNoAxesColumn}
          title="No data yet"
        />
      ) : view === "pipeline" ? (
        <PipelineView pipeline={pipelineMetrics} />
      ) : (
        <>
          {/* Band 1: pace */}
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <WeeklyChart data={metrics.weeklyActivity} />
            <ResponseStats metrics={metrics} />
          </div>

          {/* Band 2: conversion */}
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            <PipelinePanel metrics={metrics} onViewPipeline={() => setView("pipeline")} />
            <SourceConversionPanel items={metrics.sourceConversion} />
          </div>

          {/* Band 3: velocity */}
          <VelocityStrip metrics={metrics} />

          {/* Band 4: needs attention */}
          <NeedsAttention metrics={metrics} now={now} onOpenJob={openJob} />
        </>
      )}
    </div>
  );
}
