"use client";

import { ArrowDownWideNarrow, ArrowUpWideNarrow, ListOrdered } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { JobSortMode } from "@/features/jobs/job-helpers";

type ColumnSortMenuProps = {
  columnName: string;
  onSortChange: (sort: JobSortMode) => void;
  sort: JobSortMode;
};

const sortOptions: Array<{
  icon: typeof ArrowDownWideNarrow;
  label: string;
  value: JobSortMode;
}> = [
  { icon: ArrowDownWideNarrow, label: "Latest first", value: "latest" },
  { icon: ArrowUpWideNarrow, label: "Oldest first", value: "oldest" },
  { icon: ListOrdered, label: "Manual order", value: "manual" },
];

export function ColumnSortMenu({ columnName, onSortChange, sort }: ColumnSortMenuProps) {
  const activeOption = sortOptions.find((option) => option.value === sort) ?? sortOptions[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label={`Sort ${columnName}: ${activeOption.label}`}
          className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
          size="icon"
          title={`Sort: ${activeOption.label}`}
          variant="ghost"
        >
          <activeOption.icon className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup
          onValueChange={(value) => onSortChange(value as JobSortMode)}
          value={activeOption.value}
        >
          {sortOptions.map((option) => (
            <DropdownMenuRadioItem
              className="gap-2 [&>svg]:size-4 [&>svg]:shrink-0"
              key={option.value}
              value={option.value}
            >
              <option.icon />
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
