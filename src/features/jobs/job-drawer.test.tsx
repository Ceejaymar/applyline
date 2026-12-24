import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { archiveJob, deleteJobPermanently, updateJob } from "@/lib/db";
import { defaultBoard, defaultColumns } from "@/lib/schemas";
import { useBoardData, type BoardJob } from "@/lib/use-jobs";
import { useApplylineUiStore } from "@/store/applyline-ui-store";

import { JobDrawer } from "./job-drawer";

const page = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({ usePathname: () => page.pathname }));
vi.mock("@/lib/use-jobs", () => ({ useBoardData: vi.fn() }));
vi.mock("@/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/db")>()),
  archiveJob: vi.fn(),
  deleteJobPermanently: vi.fn(),
  updateJob: vi.fn(),
}));

const timestamp = "2026-01-01T00:00:00.000Z";

function makeJob(id: string, title: string): BoardJob {
  return {
    columnId: defaultColumns[0].id,
    columnName: defaultColumns[0].name,
    companyId: "company_acme",
    companyName: "Acme",
    createdAt: timestamp,
    id,
    lastStatusChangedAt: timestamp,
    tags: [],
    title,
    updatedAt: timestamp,
  };
}

function openDrawer(jobId: string) {
  const view = render(<JobDrawer />);

  act(() => useApplylineUiStore.getState().openJob(jobId));

  return { user: userEvent.setup(), view };
}

describe("JobDrawer", () => {
  beforeEach(() => {
    page.pathname = "/";
    vi.mocked(updateJob).mockReset();
    vi.mocked(deleteJobPermanently).mockReset();
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    vi.mocked(useBoardData).mockReturnValue({
      activities: [],
      boards: [defaultBoard],
      columns: defaultColumns,
      companies: [],
      contacts: [],
      error: null,
      isLoading: false,
      jobContacts: [],
      jobs: [makeJob("job_1", "Engineer"), makeJob("job_2", "Designer")],
      sources: [],
    });
  });

  it("saves edits made after the duplicate warning appeared", async () => {
    const { user } = openDrawer("job_1");
    const role = await screen.findByLabelText("Role");

    await user.clear(role);
    await user.type(role, "Designer");
    await user.click(screen.getAllByRole("button", { name: "Save changes" })[1]);

    const warning = await screen.findByRole("alert");

    expect(warning.scrollIntoView).toHaveBeenCalled();
    expect(updateJob).not.toHaveBeenCalled();
    await user.type(role, " II");
    await user.click(within(warning).getByRole("button", { name: "Continue anyway" }));
    await waitFor(() =>
      expect(updateJob).toHaveBeenCalledWith(
        "job_1",
        expect.objectContaining({ title: "Designer II" }),
      ),
    );
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("does not carry unsaved edits over to another job", async () => {
    const { user } = openDrawer("job_1");

    await user.type(await screen.findByLabelText("Role"), " edited");
    act(() => useApplylineUiStore.getState().openJob("job_2"));

    expect(screen.getByLabelText("Role")).toHaveValue("Designer");
  });

  it("asks before deleting", async () => {
    const { user } = openDrawer("job_1");

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    expect(deleteJobPermanently).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(deleteJobPermanently).toHaveBeenCalledWith("job_1"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("archives right away", async () => {
    const { user } = openDrawer("job_1");

    await user.click(await screen.findByRole("button", { name: "Archive" }));

    expect(archiveJob).toHaveBeenCalledWith("job_1");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("closes when the page changes", async () => {
    const { view } = openDrawer("job_1");

    await screen.findByRole("dialog");
    page.pathname = "/metrics";
    view.rerender(<JobDrawer />);

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
