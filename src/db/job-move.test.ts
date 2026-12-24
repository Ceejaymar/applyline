import { describe, expect, it } from "vitest";

import { DEFAULT_COLUMN_IDS, type Job } from "@/lib/schemas";

import { planJobMove } from "./job-move";

const { applied, archived, wishlist } = DEFAULT_COLUMN_IDS;
const timestamp = "2026-01-01T00:00:00.000Z";

function makeJob(id: string, columnId: string, position?: number, overrides: Partial<Job> = {}): Job {
  return {
    columnId,
    companyId: "company_1",
    createdAt: "2024-01-01T00:00:00.000Z",
    id,
    lastStatusChangedAt: "2024-01-01T00:00:00.000Z",
    position,
    tags: [],
    title: id,
    updatedAt: "2024-01-01T00:00:00.000Z",
    ...overrides,
  };
}

/** Applies a plan and returns the target column's resulting order. */
function move(job: Job, others: Job[], targetIndex?: number) {
  const columnId = others[0].columnId;
  const plan = planJobMove({
    columnId,
    job,
    targetColumnJobs: job.columnId === columnId ? [...others, job] : others,
    targetIndex,
    timestamp,
  });
  const positions = new Map(others.map((other) => [other.id, other.position]));

  plan?.repositions.forEach(({ id, position }) => positions.set(id, position));
  positions.set(job.id, plan ? plan.jobUpdates.position : job.position);

  return {
    order: [...positions].sort((a, b) => a[1]! - b[1]!).map(([id]) => id),
    plan,
  };
}

describe("planJobMove", () => {
  it.each([
    [0, ["x", "a", "b"]],
    [1, ["a", "x", "b"]],
    [2, ["a", "b", "x"]],
    [undefined, ["a", "b", "x"]],
  ])("places a job at index %s without touching the others", (targetIndex, expected) => {
    const { order, plan } = move(
      makeJob("x", wishlist),
      [makeJob("a", applied, 1000), makeJob("b", applied, 2000)],
      targetIndex,
    );

    expect(order).toEqual(expected);
    expect(plan?.repositions).toEqual([]);
  });

  it.each([
    ["positions are tied", 1000, 1000],
    ["there is no number left between them", 1, 1 + Number.EPSILON],
  ])("renumbers the column when %s", (_reason, first, second) => {
    const { order, plan } = move(
      makeJob("x", wishlist),
      [makeJob("a", applied, first), makeJob("b", applied, second)],
      1,
    );

    expect(order).toEqual(["a", "x", "b"]);
    expect(plan?.repositions).toHaveLength(2);
  });

  it("renumbers when the job before has no position", () => {
    const { order } = move(makeJob("x", wishlist), [makeJob("a", applied)]);
    expect(order).toEqual(["a", "x"]);
  });

  it("returns null when the job is already in that spot", () => {
    const { plan } = move(makeJob("x", applied, 1500), [
      makeJob("a", applied, 1000),
      makeJob("b", applied, 2000),
    ], 1);

    expect(plan).toBeNull();
  });

  it("clears the archived reason when leaving Archived", () => {
    const { plan } = move(
      makeJob("x", archived, 1000, { archivedReason: "expired" }),
      [makeJob("a", applied, 1000)],
    );

    expect(plan?.jobUpdates).toHaveProperty("archivedReason", undefined);
  });
});
