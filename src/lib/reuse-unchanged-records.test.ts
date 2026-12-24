import { describe, expect, it } from "vitest";

import { reuseUnchangedRecords } from "./reuse-unchanged-records";

describe("reuseUnchangedRecords", () => {
  const previous: Array<{ id: string; note?: string; tags: string[] }> = [
    { id: "1", tags: ["a"] },
    { id: "2", tags: ["b"] },
  ];

  it("keeps the previous array when nothing changed", () => {
    expect(reuseUnchangedRecords(previous, structuredClone(previous))).toBe(previous);
  });

  it("replaces only the records that changed", () => {
    const next = structuredClone(previous);
    next[1].tags = ["c"];
    const result = reuseUnchangedRecords(previous, next);

    expect(result[0]).toBe(previous[0]);
    expect(result[1]).toBe(next[1]);
  });

  it("notices added fields, removed records, and reordering", () => {
    expect(reuseUnchangedRecords(previous, [{ ...previous[0], note: "x" }, previous[1]])[0].note).toBe("x");
    expect(reuseUnchangedRecords(previous, [previous[1]])).toEqual([previous[1]]);
    expect(reuseUnchangedRecords(previous, [previous[1], previous[0]])[0]).toBe(previous[1]);
  });
});
