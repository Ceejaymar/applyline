import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { defaultColumns } from "@/lib/schemas";

import { SelectionBar } from "./selection-bar";

function renderBar(count = 3) {
  const props = {
    columns: defaultColumns,
    onClear: vi.fn(),
    onDelete: vi.fn().mockResolvedValue(undefined),
    onMove: vi.fn(),
  };
  const { rerender } = render(<SelectionBar {...props} count={count} />);

  return { ...props, setCount: (next: number) => rerender(<SelectionBar {...props} count={next} />) };
}

describe("SelectionBar", () => {
  it("moves the selected jobs to the chosen column", async () => {
    const user = userEvent.setup();
    const { onMove } = renderBar();

    await user.click(screen.getByRole("button", { name: "Move to" }));
    await user.click(screen.getByRole("menuitem", { name: defaultColumns[2].name }));

    expect(onMove).toHaveBeenCalledWith(defaultColumns[2].id);
  });

  it("asks before deleting", async () => {
    const user = userEvent.setup();
    const { onDelete } = renderBar();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByText("Delete 3 jobs permanently?")).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("backs out of deleting first, then clears the selection, with Escape", async () => {
    const user = userEvent.setup();
    const { onClear } = renderBar();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.keyboard("{Escape}");
    expect(screen.getByText("3 selected")).toBeInTheDocument();
    expect(onClear).not.toHaveBeenCalled();

    await user.keyboard("{Escape}");
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("only closes the open menu with Escape", async () => {
    const user = userEvent.setup();
    const { onClear } = renderBar();

    await user.click(screen.getByRole("button", { name: "Move to" }));
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onClear).not.toHaveBeenCalled();
  });

  it("can't be used, or left asking to delete, once nothing is selected", async () => {
    const user = userEvent.setup();
    const { setCount } = renderBar();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    setCount(0);
    expect(screen.getByLabelText("Selected jobs")).toHaveAttribute("inert");

    setCount(1);
    expect(screen.getByLabelText("Selected jobs")).not.toHaveAttribute("inert");
    expect(screen.getByText("1 selected")).toBeInTheDocument();
  });
});
