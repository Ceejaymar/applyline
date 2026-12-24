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
function move(moved: Job | Job[], others: Job[], targetIndex?: number) {
  const jobs = [moved].flat();
  const columnId = others[0].columnId;
  const plan = planJobMove({
    columnId,
    jobs,
    targetColumnJobs: [...others, ...jobs.filter((job) => job.columnId === columnId)],
    targetIndex,
    timestamp,
  });
  const positions = new Map(others.map((other) => [other.id, other.position]));

  plan?.repositions.forEach(({ id, position }) => positions.set(id, position));
  jobs.forEach((job) => positions.set(job.id, job.position));
  plan?.jobUpdates.forEach(({ changes, id }) => positions.set(id, changes.position));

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

    expect(plan?.jobUpdates[0].changes).toHaveProperty("archivedReason", undefined);
  });

  describe("with several jobs", () => {
    const group = [makeJob("x", wishlist), makeJob("y", archived), makeJob("z", wishlist)];

    it.each([
      [0, ["x", "y", "z", "a", "b"]],
      [1, ["a", "x", "y", "z", "b"]],
      [undefined, ["a", "b", "x", "y", "z"]],
    ])("keeps them together and in order at index %s", (targetIndex, expected) => {
      const { order, plan } = move(
        group,
        [makeJob("a", applied, 1000), makeJob("b", applied, 2000)],
        targetIndex,
      );

      expect(order).toEqual(expected);
      expect(plan?.repositions).toEqual([]);
    });

    it("renumbers the column when they do not all fit", () => {
      const { order } = move(
        group,
        [makeJob("a", applied, 1), makeJob("b", applied, 1 + 2 * Number.EPSILON)],
        1,
      );

      expect(order).toEqual(["a", "x", "y", "z", "b"]);
    });

    it.each([
      ["after", 2 ** 63 - 2048, undefined, ["a", "x", "y", "z"]],
      ["before", -(2 ** 64), 0, ["x", "y", "z", "a"]],
    ])("renumbers %s a position too large to step from", (_side, position, targetIndex, expected) => {
      const { order, plan } = move(group, [makeJob("a", applied, position)], targetIndex);

      expect(order).toEqual(expected);
      expect(new Set(plan?.jobUpdates.map(({ changes }) => changes.position)).size).toBe(3);
      expect(plan?.repositions).toHaveLength(1);
    });

    it("gathers jobs that are already in the column", () => {
      const { order } = move(
        [makeJob("x", applied, 1000), makeJob("y", applied, 4000)],
        [makeJob("a", applied, 2000), makeJob("b", applied, 3000)],
        1,
      );

      expect(order).toEqual(["a", "x", "y", "b"]);
    });

    it("returns null when they are already in that spot", () => {
      const { plan } = move(
        [makeJob("x", applied, 2000), makeJob("y", applied, 3000)],
        [makeJob("a", applied, 1000), makeJob("b", applied, 4000)],
        1,
      );

      expect(plan).toBeNull();
    });
  });
});
