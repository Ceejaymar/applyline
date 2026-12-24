import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { moveJobsToColumn } from "@/lib/db";
import { DEFAULT_COLUMN_IDS, defaultColumns } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { useJobSelectionStore } from "@/store/job-selection-store";

import { useJobMoves } from "./use-job-moves";

vi.mock("@/lib/db", () => ({ moveJobsToColumn: vi.fn() }));

const timestamp = "2026-01-01T00:00:00.000Z";
const savedJobs = ["job_a", "job_b", "job_c"].map(
  (id, index): BoardJob => ({
    columnId: DEFAULT_COLUMN_IDS.wishlist,
    columnName: "Wishlist",
    companyId: "company_1",
    companyName: "Acme",
    createdAt: timestamp,
    id,
    lastStatusChangedAt: timestamp,
    position: (index + 1) * 1000,
    tags: [],
    title: id,
    updatedAt: timestamp,
  }),
);

/** Starts a move and returns a function that makes saving it fail. */
function startMove(jobIds: string[]) {
  let fail: (error: Error) => void = () => undefined;
  vi.mocked(moveJobsToColumn).mockReturnValueOnce(
    new Promise((_resolve, reject) => {
      fail = reject;
    }),
  );
  const { result } = renderHook(() => useJobMoves({ columns: defaultColumns, savedJobs }));

  act(() => {
    void result.current.moveJobs({
      jobIds,
      shouldFocus: false,
      targetColumnId: DEFAULT_COLUMN_IDS.applied,
    });
  });

  return () => act(async () => fail(new Error("offline")));
}

function getSelection() {
  return [...useJobSelectionStore.getState().selectedJobIds].sort();
}

describe("useJobMoves when saving fails", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    useJobSelectionStore.getState().clearSelection();
  });

  it("selects the jobs again, along with any picked in the meantime", async () => {
    useJobSelectionStore.getState().selectJobs(["job_a", "job_b"]);
    const failMove = startMove(["job_a", "job_b"]);

    expect(getSelection()).toEqual([]);
    useJobSelectionStore.getState().selectJobs(["job_c"]);
    await failMove();

    expect(getSelection()).toEqual(["job_a", "job_b", "job_c"]);
  });

  it("does not select a job that was not selected before", async () => {
    useJobSelectionStore.getState().selectJobs(["job_a"]);
    await startMove(["job_b"])();

    expect(getSelection()).toEqual(["job_a"]);
  });
});
