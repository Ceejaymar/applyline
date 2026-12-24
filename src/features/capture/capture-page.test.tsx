import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CaptureDraft } from "@/features/capture/capture-draft-schema";
import { createJob } from "@/lib/db";
import {
  DEFAULT_SOURCE_IDS,
  defaultBoard,
  defaultColumns,
  defaultSources,
} from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { useBoardData } from "@/lib/use-jobs";
import { useApplylineUiStore } from "@/store/applyline-ui-store";

import { CapturePage } from "./capture-page";

const replace = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/use-jobs", () => ({ useBoardData: vi.fn() }));
vi.mock("@/lib/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/db")>()),
  createJob: vi.fn(),
  findOrCreateSourceByName: vi.fn(async (name: string) => ({ id: `created:${name}`, name })),
}));

const draft: CaptureDraft = {
  title: "Engineer",
  companyName: "Acme",
  url: "https://boards.greenhouse.io/acme/1",
  sourceName: "Greenhouse",
  location: "Remote, US",
  workplaceType: "onsite",
  compensation: "$150k",
  description: "Build things",
  tags: ["frontend"],
};

const existingJob = {
  columnId: defaultColumns[0].id,
  columnName: defaultColumns[0].name,
  companyName: "Acme",
  id: "job_existing",
  tags: [],
  title: "Engineer",
} as unknown as BoardJob;

function encodeDraft(value: CaptureDraft) {
  return btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function renderCapture({ jobs = [] as BoardJob[], url }: { jobs?: BoardJob[]; url: string }) {
  window.history.replaceState(null, "", url);
  vi.mocked(useBoardData).mockReturnValue({
    activities: [],
    boards: [defaultBoard],
    columns: defaultColumns,
    companies: [],
    contacts: [],
    error: null,
    isLoading: false,
    jobContacts: [],
    jobs,
    sources: defaultSources,
  });
  render(<CapturePage />);

  return userEvent.setup();
}

const hashUrl = (value: CaptureDraft) => `/capture#draft=${encodeDraft(value)}`;

describe("CapturePage", () => {
  beforeEach(() => {
    replace.mockReset();
    vi.mocked(createJob).mockReset();
    vi.mocked(createJob).mockResolvedValue({ title: "Engineer" } as never);
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  it("saves a draft from the link and returns to the board", async () => {
    const user = renderCapture({ url: hashUrl(draft) });

    await user.click(await screen.findByRole("button", { name: "Save job" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));

    expect(createJob).toHaveBeenCalledWith(
      {
        title: "Engineer",
        companyName: "Acme",
        columnId: defaultColumns[0].id,
        sourceId: DEFAULT_SOURCE_IDS.greenhouse,
        link: "https://boards.greenhouse.io/acme/1",
        location: "Remote, US",
        roleType: "in_person",
        compensation: "$150k",
        description: "Build things",
        tags: ["frontend", "onsite"],
      },
      { activityMessage: "Created from Applyline Clipper via Greenhouse." },
    );
  });

  it("creates a source the app does not know yet", async () => {
    const user = renderCapture({ url: hashUrl({ ...draft, sourceName: "Hacker News" }) });

    await user.click(await screen.findByRole("button", { name: "Save job" }));
    await waitFor(() => expect(createJob).toHaveBeenCalled());

    expect(createJob).toHaveBeenCalledWith(
      expect.objectContaining({ sourceId: "created:Hacker News" }),
      { activityMessage: "Created from Applyline Clipper via Hacker News." },
    );
  });

  it("asks before saving a duplicate", async () => {
    const user = renderCapture({ jobs: [existingJob], url: hashUrl(draft) });

    await user.click(await screen.findByRole("button", { name: "Save job" }));
    const [saveAnyway] = await screen.findAllByRole("button", { name: /anyway/ });

    expect(createJob).not.toHaveBeenCalled();
    await user.click(saveAnyway);
    await waitFor(() => expect(createJob).toHaveBeenCalledTimes(1));
  });

  it("loads a draft from the server and clears it after saving", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      Response.json(url.endsWith("/consume") ? { ok: true } : { draft }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = renderCapture({ url: "/capture?draftId=cap_1" });

    await user.click(await screen.findByRole("button", { name: "Save job" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/api/capture-drafts/cap_1",
      "/api/capture-drafts/cap_1/consume",
    ]);
  });

  it("explains when the server draft has expired", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({}, { status: 410 })));
    renderCapture({ url: "/capture?draftId=cap_1" });

    expect(
      await screen.findByText("This capture draft has expired or was already saved."),
    ).toBeInTheDocument();
  });

  it("keeps edits when saving fails", async () => {
    vi.mocked(createJob).mockRejectedValueOnce(new Error("Database is full"));
    const user = renderCapture({ url: hashUrl(draft) });

    await user.click(await screen.findByRole("button", { name: "Edit before saving" }));
    await user.type(screen.getByLabelText("Role"), " II");
    await user.click(screen.getByRole("button", { name: "Save job" }));

    expect(await screen.findByText("Database is full")).toBeInTheDocument();
    expect(screen.getByLabelText("Role")).toHaveValue("Engineer II");

    await user.click(screen.getByRole("button", { name: "Save job" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
  });

  it("points at an invalid link instead of dropping the draft", async () => {
    const user = renderCapture({ url: hashUrl(draft) });

    await user.click(await screen.findByRole("button", { name: "Edit before saving" }));
    await user.clear(screen.getByLabelText("Posting URL"));
    await user.type(screen.getByLabelText("Posting URL"), "not a link");
    await user.click(screen.getByRole("button", { name: "Review draft" }));
    await user.click(screen.getByRole("button", { name: "Save job" }));

    expect(await screen.findByText("Enter a valid URL")).toBeInTheDocument();
    expect(createJob).not.toHaveBeenCalled();
  });

  it("opens the job a draft duplicates without losing the draft", async () => {
    const user = renderCapture({ jobs: [existingJob], url: hashUrl(draft) });

    await user.click(await screen.findByRole("button", { name: "Save job" }));
    await user.click((await screen.findAllByRole("button", { name: "Open existing" }))[0]);

    expect(useApplylineUiStore.getState().activeJobId).toBe("job_existing");
    expect(screen.getByText("Review job before saving")).toBeInTheDocument();
  });

  it("can retry a draft that failed to load", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockRejectedValueOnce(new Error("offline"))
        .mockResolvedValueOnce(Response.json({ draft })),
    );
    const user = renderCapture({ url: "/capture?draftId=cap_1" });

    await user.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Review job before saving")).toBeInTheDocument();
  });
});
