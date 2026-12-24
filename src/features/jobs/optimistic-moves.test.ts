import { describe, expect, it } from "vitest";

import type { Job } from "@/lib/schemas";

import { applyOptimisticMoves, getPendingMoves, type OptimisticMove } from "./optimistic-moves";

const before = "2026-01-01T00:00:00.000Z";
const moveTime = "2026-01-02T00:00:00.000Z";
const jobs = [
  { columnId: "a", id: "moved", position: 1000, updatedAt: before },
  { columnId: "b", id: "neighbor", position: 1000, updatedAt: before },
] as Job[];
const move: OptimisticMove = {
  jobUpdates: [
    { changes: { columnId: "b", position: 1000, updatedAt: moveTime }, id: "moved" },
  ],
  repositions: [{ id: "neighbor", position: 2000 }],
  timestamp: moveTime,
};

describe("optimistic moves", () => {
  it("shows a move before it is saved", () => {
    const [moved, neighbor] = applyOptimisticMoves(jobs, [move]);

    expect(moved).toMatchObject({ columnId: "b", position: 1000 });
    expect(neighbor.position).toBe(2000);
    expect(getPendingMoves(jobs, [move])).toEqual([move]);
  });

  it("steps aside once the saved data includes the move or something newer", () => {
    const savedJobs = [{ ...jobs[0], columnId: "c", updatedAt: moveTime }, jobs[1]];

    expect(applyOptimisticMoves(savedJobs, [move])).toBe(savedJobs);
    expect(getPendingMoves(savedJobs, [move])).toEqual([]);
  });

  it("ignores a move whose job was deleted", () => {
    expect(applyOptimisticMoves([jobs[1]], [move])).toEqual([jobs[1]]);
  });
});
