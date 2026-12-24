import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createJob } from "@/lib/db";
import { defaultBoard, defaultColumns } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { useApplylineUiStore } from "@/store/applyline-ui-store";

import { AddJobDialog } from "./add-job-dialog";

vi.mock("@/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/db")>()),
  createJob: vi.fn(),
}));

const existingJob = {
  columnId: defaultColumns[0].id,
  columnName: defaultColumns[0].name,
  companyName: "Acme",
  id: "job_existing",
  tags: [],
  title: "Engineer",
} as unknown as BoardJob;

describe("AddJobDialog duplicate warning", () => {
  beforeEach(() => {
    vi.mocked(createJob).mockReset();
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    useApplylineUiStore.getState().openCreate();
  });

  async function submitDuplicate() {
    const user = userEvent.setup();

    render(
      <AddJobDialog
        boards={[defaultBoard]}
        columns={defaultColumns}
        companies={[]}
        defaultColumnId={defaultColumns[0].id}
        jobs={[existingJob]}
        onCreated={vi.fn()}
        sources={[]}
      />,
    );
    await user.type(screen.getByLabelText("Role"), "Engineer");
    await user.type(screen.getByLabelText("Company"), "Acme");
    await user.click(screen.getByRole("button", { name: "Save job" }));

    return { user, warning: await screen.findByRole("alert") };
  }

  it("repeats the warning next to Save and brings it into view", async () => {
    const { warning } = await submitDuplicate();
    const save = screen.getByRole("button", { name: "Save job" });

    expect(screen.getAllByText("Possible duplicate job")).toHaveLength(2);
    expect(warning.nextElementSibling).toContainElement(save);
    expect(warning.scrollIntoView).toHaveBeenCalled();
    expect(createJob).not.toHaveBeenCalled();
  });

  it("saves edits made after the warning appeared", async () => {
    const { user, warning } = await submitDuplicate();

    await user.type(screen.getByLabelText("Role"), " II");
    await user.click(within(warning).getByRole("button", { name: "Continue anyway" }));

    await vi.waitFor(() =>
      expect(createJob).toHaveBeenCalledWith(expect.objectContaining({ title: "Engineer II" })),
    );
  });
});
