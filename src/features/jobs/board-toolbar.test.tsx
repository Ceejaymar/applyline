import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { BoardToolbar } from "@/features/jobs/board-toolbar";
import { emptyBoardFilters } from "@/features/jobs/use-board-filters";

function TestToolbar() {
  const [filters, setFilters] = useState(emptyBoardFilters);

  return (
    <BoardToolbar
      boardSwitcher="My board"
      filters={filters}
      jobCount={2}
      onCreateColumn={() => {}}
      onFiltersChange={(changes) => setFilters((current) => ({ ...current, ...changes }))}
      sources={[]}
      tags={["remote"]}
    />
  );
}

describe("BoardToolbar", () => {
  it("clears only the search text and returns to the search box", async () => {
    const user = userEvent.setup();
    render(<TestToolbar />);
    const search = screen.getByRole("textbox", { name: "Search applications" });
    const tag = screen.getByRole("combobox", { name: "Filter by tag" });

    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();

    await user.type(search, "stripe");
    await user.selectOptions(tag, "remote");
    await user.click(screen.getByRole("button", { name: "Clear search" }));

    expect(search).toHaveValue("");
    expect(search).toHaveFocus();
    expect(tag).toHaveValue("remote");
  });

  it("clears the search and dropdowns together", async () => {
    const user = userEvent.setup();
    render(<TestToolbar />);
    const search = screen.getByRole("textbox", { name: "Search applications" });
    const tag = screen.getByRole("combobox", { name: "Filter by tag" });

    await user.type(search, "stripe");
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();

    await user.selectOptions(tag, "remote");
    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(search).toHaveValue("");
    expect(tag).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });
});
