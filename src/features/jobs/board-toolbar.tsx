"use client";

import { useRef, type ReactNode } from "react";
import { Plus, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { emptyBoardFilters, type BoardFilters } from "@/features/jobs/use-board-filters";
import type { Source } from "@/lib/schemas";

type BoardToolbarProps = {
  boardSwitcher: ReactNode;
  filters: BoardFilters;
  jobCount: number;
  onCreateColumn: () => void;
  onFiltersChange: (changes: Partial<BoardFilters>) => void;
  sources: Source[];
  tags: string[];
};

export function BoardToolbar({
  boardSwitcher,
  filters,
  jobCount,
  onCreateColumn,
  onFiltersChange,
  sources,
  tags,
}: BoardToolbarProps) {
  const searchRef = useRef<HTMLInputElement | null>(null);
  const hasDropdownFilters = Boolean(filters.tag || filters.sourceId || filters.activity);

  return (
    <div className="grid gap-4">
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
        {/* Wide enough that a changing count or "Clear filters" doesn't push the controls. */}
        <div className="min-w-0 lg:min-w-[17rem] lg:shrink-0">
          <h1 className="text-2xl font-semibold tracking-normal">{boardSwitcher}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {jobCount === 1 ? "1 application in motion" : `${jobCount} applications in motion`}
            {hasDropdownFilters ? (
              <button
                className="ml-2 rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => onFiltersChange(emptyBoardFilters)}
                type="button"
              >
                Clear filters
              </button>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search applications"
              className="px-9"
              onChange={(event) => onFiltersChange({ search: event.target.value })}
              placeholder="Search jobs or companies"
              ref={searchRef}
              value={filters.search}
            />
            {filters.search ? (
              <button
                aria-label="Clear search"
                className="absolute right-1 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  onFiltersChange({ search: "" });
                  searchRef.current?.focus();
                }}
                title="Clear search"
                type="button"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>
          <Select
            aria-label="Filter by tag"
            className="w-full sm:w-40"
            onChange={(event) => onFiltersChange({ tag: event.target.value })}
            value={filters.tag}
          >
            <option value="">All tags</option>
            {tags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by source"
            className="w-full sm:w-44"
            onChange={(event) => onFiltersChange({ sourceId: event.target.value })}
            value={filters.sourceId}
          >
            <option value="">All sources</option>
            {sources.map((source) => (
              <option key={source.id} value={source.id}>
                {source.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Computed filters"
            className="w-full sm:w-44"
            onChange={(event) =>
              onFiltersChange({ activity: event.target.value as BoardFilters["activity"] })
            }
            value={filters.activity}
          >
            <option value="">All activity</option>
            <option value="no-update-14-days">No update 14+ days</option>
          </Select>
          <Button onClick={onCreateColumn}>
            <Plus />
            Column
          </Button>
        </div>
      </div>
    </div>
  );
}
