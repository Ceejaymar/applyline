import { attachClosestEdge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/attach-closest-edge";
import { describe, expect, it } from "vitest";

import type { Job } from "@/lib/schemas";

import {
  getColumnDropData,
  getDropTargetIndex,
  getJobDragData,
  resolveDropTarget,
} from "./board-drag";
import type { JobSortMode } from "./job-helpers";

const activeJob = { columnId: "source", id: "active" };

function overJob(jobId: string, clientY: number) {
  const element = document.createElement("div");
  element.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  const input = { clientX: 50, clientY } as Parameters<typeof attachClosestEdge>[1]["input"];

  return {
    data: attachClosestEdge(getJobDragData(jobId), {
      allowedEdges: ["top", "bottom"],
      element,
      input,
    }),
  };
}

function overColumn(columnId: string) {
  return { data: getColumnDropData(columnId) };
}

function resolve(
  dropTargets: Array<{ data: Record<string | symbol, unknown> }>,
  sort: JobSortMode,
  hasActiveFilters = false,
  activeJobs = [activeJob],
) {
  return resolveDropTarget({ activeJobs, dropTargets, getSort: () => sort, hasActiveFilters });
}

describe("resolveDropTarget", () => {
  it("returns null outside every column", () => {
    expect(resolve([], "manual")).toBeNull();
  });

  it("targets the edge nearest the pointer in a manual column", () => {
    expect(resolve([overJob("other", 10), overColumn("target")], "manual")).toEqual({
      anchorJobId: "other",
      columnId: "target",
      edge: "top",
    });
    expect(resolve([overJob("other", 90), overColumn("target")], "manual")?.edge).toBe("bottom");
  });

  it("targets the whole column when dates decide the order", () => {
    expect(resolve([overJob("other", 10), overColumn("target")], "latest")).toEqual({
      anchorJobId: null,
      columnId: "target",
      edge: null,
    });
  });

  it("ignores same-column drops that cannot change the order", () => {
    const targets = [overJob("other", 10), overColumn("source")];

    expect(resolve(targets, "latest")).toBeNull();
    expect(resolve(targets, "manual", true)).toBeNull();
    expect(resolve([overJob("active", 10), overColumn("source")], "manual")).toBeNull();
    expect(resolve(targets, "manual")).not.toBeNull();
  });

  it("accepts a group when at least one of its jobs would move", () => {
    const group = [activeJob, { columnId: "target", id: "selected" }];
    const targets = [overJob("other", 10), overColumn("source")];

    expect(resolve(targets, "latest", false, group)).not.toBeNull();
    expect(resolve([overJob("selected", 10), overColumn("target")], "manual", false, group)).toBeNull();
  });
});

describe("getDropTargetIndex", () => {
  const jobs = [
    { columnId: "target", id: "hidden_before", position: 1000 },
    { columnId: "target", id: "visible", position: 2000 },
    { columnId: "target", id: "hidden_after", position: 3000 },
    { columnId: "source", id: "active", position: 1000 },
  ] as Job[];

  function getIndex(anchorJobId: string | null, edge: "bottom" | "top" | null) {
    return getDropTargetIndex({
      activeJobIds: ["active"],
      dropTarget: { anchorJobId, columnId: "target", edge },
      jobs,
    });
  }

  it("counts jobs hidden by filters", () => {
    expect(getIndex("visible", "top")).toBe(1);
    expect(getIndex("visible", "bottom")).toBe(2);
  });

  it("means the end of the column without a usable anchor", () => {
    expect(getIndex(null, null)).toBeUndefined();
    expect(getIndex("not_in_target", "top")).toBeUndefined();
  });
});
