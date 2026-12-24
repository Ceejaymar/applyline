"use client";

import { useMemo, useState } from "react";

import { isNoUpdate14DaysJob } from "@/features/jobs/job-helpers";
import type { BoardJob } from "@/lib/use-jobs";

export type BoardFilters = {
  activity: "" | "no-update-14-days";
  search: string;
  sourceId: string;
  tag: string;
};

export const emptyBoardFilters: BoardFilters = { activity: "", search: "", sourceId: "", tag: "" };

/** Filters for one board. Switching boards clears them, since tags rarely match. */
export function useBoardFilters(boardId: string | undefined, jobs: BoardJob[]) {
  const [saved, setSaved] = useState({ boardId, filters: emptyBoardFilters });
  const filters = saved.boardId === boardId ? saved.filters : emptyBoardFilters;
  const search = filters.search.trim().toLocaleLowerCase();
  const { activity, sourceId, tag } = filters;
  const filteredJobs = useMemo(
    () =>
      jobs.filter(
        (job) =>
          (!search ||
            [job.title, job.companyName, job.location, job.sourceName].some((value) =>
              value?.toLocaleLowerCase().includes(search),
            )) &&
          (!tag || job.tags.includes(tag)) &&
          (!sourceId || job.sourceId === sourceId) &&
          (!activity || isNoUpdate14DaysJob(job)),
      ),
    [activity, jobs, search, sourceId, tag],
  );

  return {
    filteredJobs,
    filters,
    hasActiveFilters: Boolean(search || tag || sourceId || activity),
    updateFilters: (changes: Partial<BoardFilters>) =>
      setSaved({ boardId, filters: { ...filters, ...changes } }),
  };
}
