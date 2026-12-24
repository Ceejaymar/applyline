import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_COLUMN_IDS, defaultColumns } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";

import { JobCardSurface } from "./job-card";
import { JobMoveMenu } from "./job-move-menu";

function makeJob(overrides: Partial<BoardJob> = {}): BoardJob {
  const now = "2026-05-13T12:00:00.000Z";

  return {
    id: "job_1",
    title: "Senior Principal Staff Software Engineer With An Extremely Long Platform Title",
    companyId: "company_1",
    companyName: "A Very Long Company Name That Should Never Push The Card Wider",
    columnId: DEFAULT_COLUMN_IDS.applied,
    columnName: "Applied",
    createdAt: now,
    lastStatusChangedAt: now,
    link: "https://example.com/jobs/1",
    sourceIcon: "briefcase",
    sourceName: "A Very Long Source Platform Name That Should Truncate",
    tags: ["supercalifragilisticexpialidocious-tag", "another-very-long-tag"],
    updatedAt: now,
    ...overrides,
  };
}

describe("JobCardSurface", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps compact text lanes constrained and discoverable", () => {
    const job = makeJob();
    render(<JobCardSurface job={job} onOpen={vi.fn()} />);

    const card = screen.getByRole("button", {
      name: `${job.title} at ${job.companyName}`,
    });
    expect(card).toHaveClass("w-full", "max-w-full", "overflow-hidden");

    expect(screen.getByRole("heading", { name: job.title })).toHaveClass("truncate");
    expect(screen.getByTitle(job.companyName)).toHaveClass("overflow-hidden");
    expect(screen.getByTitle(job.tags[0])).toHaveClass("truncate", "max-w-[5.75rem]");
    expect(screen.getByLabelText(/Last activity:/)).toBeInTheDocument();
  });

  it("opens the posting without opening the job drawer", async () => {
    const user = userEvent.setup();
    const openJob = vi.fn();
    const job = makeJob();

    render(<JobCardSurface job={job} onOpen={openJob} />);

    const link = screen.getByRole("link", { name: `Open posting for ${job.title}` });

    expect(link).toHaveAttribute("href", job.link);
    expect(link).toHaveAttribute("target", "_blank");
    // Otherwise a small slip of the mouse drags the link instead of opening it.
    expect(link).toHaveAttribute("draggable", "false");
    await user.click(link);
    expect(openJob).not.toHaveBeenCalled();
  });

  it("opens the job drawer from the card body", async () => {
    const user = userEvent.setup();
    const openJob = vi.fn();
    const job = makeJob();

    render(<JobCardSurface job={job} onOpen={openJob} />);

    await user.click(screen.getByRole("heading", { name: job.title }));

    expect(openJob).toHaveBeenCalledTimes(1);
  });

  it.each(["{Enter}", " "])("opens the job drawer from the keyboard with %j", async (key) => {
    const user = userEvent.setup();
    const openJob = vi.fn();

    render(<JobCardSurface job={makeJob()} onOpen={openJob} />);

    await user.tab();
    await user.keyboard(key);

    expect(openJob).toHaveBeenCalledTimes(1);
  });
});

describe("JobMoveMenu", () => {
  function renderMenu(canReorder: boolean) {
    const onMove = vi.fn();

    render(
      <JobMoveMenu
        canReorder={canReorder}
        columnId={DEFAULT_COLUMN_IDS.wishlist}
        columns={defaultColumns}
        isFirst
        isLast={false}
        jobTitle="Engineer"
        onMove={onMove}
      />,
    );

    return onMove;
  }

  it("moves a job to another column using only the keyboard", async () => {
    const user = userEvent.setup();
    const onMove = renderMenu(false);
    const applied = defaultColumns.find((column) => column.id === DEFAULT_COLUMN_IDS.applied)!;

    await user.tab();
    await user.keyboard("{Enter}");

    expect(screen.queryByRole("menuitem", { name: "Move up" })).not.toBeInTheDocument();
    screen.getByRole("menuitem", { name: applied.name }).focus();
    await user.keyboard("{Enter}");

    expect(onMove).toHaveBeenCalledWith({ columnId: applied.id, type: "column" });
  });

  it("offers reordering in manually ordered columns", async () => {
    const user = userEvent.setup();
    const onMove = renderMenu(true);

    await user.click(screen.getByRole("button", { name: "Move Engineer" }));

    expect(screen.getByRole("menuitem", { name: "Move up" })).toHaveAttribute("data-disabled");
    await user.click(screen.getByRole("menuitem", { name: "Move down" }));
    expect(onMove).toHaveBeenCalledWith({ type: "down" });
  });
});
