import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_COLUMN_IDS, defaultColumns, defaultSources, type Job } from "@/lib/schemas";
import {
  _resetDatabaseSingletonForTesting,
  createJob,
  deleteJobsPermanently,
  getDatabase,
  moveJobsToColumn,
  moveJobToColumn,
} from "@/db";

// Dexie only runs upgrade callbacks when migrating from an older version.
// A brand-new fake-indexeddb instance is empty, so we seed the defaults
// explicitly before each test.

beforeEach(async () => {
  const db = getDatabase();
  await db.columns.bulkAdd(defaultColumns);
  await db.sources.bulkAdd(defaultSources);
});

afterEach(async () => {
  await getDatabase().delete();
  _resetDatabaseSingletonForTesting();
});

function makeJob(overrides: Record<string, unknown> = {}) {
  const now = new Date().toISOString();
  return {
    id: "job_test",
    title: "Software Engineer",
    companyId: "company_test",
    columnId: DEFAULT_COLUMN_IDS.wishlist,
    lastStatusChangedAt: now,
    createdAt: now,
    updatedAt: now,
    position: 1000,
    tags: [] as string[],
    ...overrides,
  };
}

describe("moveJobToColumn", () => {
  it("updates columnId to the target column", async () => {
    const db = getDatabase();
    await db.jobs.add(makeJob());

    await moveJobToColumn("job_test", DEFAULT_COLUMN_IDS.applied);

    const updated = await db.jobs.get("job_test");
    expect(updated?.columnId).toBe(DEFAULT_COLUMN_IDS.applied);
  });

  it("updates updatedAt to a timestamp >= the time of the call", async () => {
    const db = getDatabase();
    await db.jobs.add(makeJob({ updatedAt: "2024-01-01T00:00:00.000Z" }));
    const before = Date.now();

    await moveJobToColumn("job_test", DEFAULT_COLUMN_IDS.applied);

    const updated = await db.jobs.get("job_test");
    expect(new Date(updated!.updatedAt).getTime()).toBeGreaterThanOrEqual(before);
  });

  it("updates lastStatusChangedAt to a timestamp >= the time of the call", async () => {
    const db = getDatabase();
    await db.jobs.add(makeJob({ lastStatusChangedAt: "2024-01-01T00:00:00.000Z" }));
    const before = Date.now();

    await moveJobToColumn("job_test", DEFAULT_COLUMN_IDS.applied);

    const updated = await db.jobs.get("job_test");
    expect(new Date(updated!.lastStatusChangedAt).getTime()).toBeGreaterThanOrEqual(before);
  });

  it("sets appliedAt when moved to the Applied column", async () => {
    const db = getDatabase();
    await db.jobs.add(makeJob({ columnId: DEFAULT_COLUMN_IDS.wishlist }));

    await moveJobToColumn("job_test", DEFAULT_COLUMN_IDS.applied);

    const updated = await db.jobs.get("job_test");
    expect(updated?.appliedAt).toBeDefined();
    expect(new Date(updated!.appliedAt!).getTime()).toBeGreaterThan(0);
  });

  it("does not overwrite an existing appliedAt", async () => {
    const existingAppliedAt = "2024-03-01T09:00:00.000Z";
    const db = getDatabase();
    await db.jobs.add(
      makeJob({ columnId: DEFAULT_COLUMN_IDS.wishlist, appliedAt: existingAppliedAt }),
    );

    await moveJobToColumn("job_test", DEFAULT_COLUMN_IDS.applied);

    const updated = await db.jobs.get("job_test");
    expect(updated?.appliedAt).toBe(existingAppliedAt);
  });

  it("sets rejectedAt when moved to the Rejected column", async () => {
    const db = getDatabase();
    await db.jobs.add(makeJob());
    const before = Date.now();

    await moveJobToColumn("job_test", DEFAULT_COLUMN_IDS.rejected);

    const updated = await db.jobs.get("job_test");
    expect(updated?.rejectedAt).toBeDefined();
    expect(new Date(updated!.rejectedAt!).getTime()).toBeGreaterThanOrEqual(before);
  });

  it("does not set rejectedAt when moving to a non-rejected column", async () => {
    const db = getDatabase();
    await db.jobs.add(makeJob());

    await moveJobToColumn("job_test", DEFAULT_COLUMN_IDS.applied);

    const updated = await db.jobs.get("job_test");
    expect(updated?.rejectedAt).toBeUndefined();
  });

  it("creates an activity record of type 'moved'", async () => {
    const db = getDatabase();
    await db.jobs.add(makeJob());

    await moveJobToColumn("job_test", DEFAULT_COLUMN_IDS.applied);

    const activities = await db.activities.where("jobId").equals("job_test").toArray();
    expect(activities.length).toBeGreaterThan(0);
    const moved = activities.find((a) => a.type === "moved");
    expect(moved).toBeDefined();
    expect(moved?.toColumnId).toBe(DEFAULT_COLUMN_IDS.applied);
    expect(moved?.fromColumnId).toBe(DEFAULT_COLUMN_IDS.wishlist);
  });

  it("inserts a cross-column move at the requested canonical target index", async () => {
    const db = getDatabase();
    await db.jobs.bulkAdd([
      makeJob({ id: "job_target_1", columnId: DEFAULT_COLUMN_IDS.applied, position: 1000 }),
      makeJob({ id: "job_target_2", columnId: DEFAULT_COLUMN_IDS.applied, position: 2000 }),
      makeJob({ id: "job_target_3", columnId: DEFAULT_COLUMN_IDS.applied, position: 3000 }),
      makeJob({ id: "job_dragged", columnId: DEFAULT_COLUMN_IDS.wishlist, position: 1000 }),
    ]);

    await moveJobToColumn("job_dragged", DEFAULT_COLUMN_IDS.applied, { targetIndex: 1 });

    const orderedIds = (
      await db.jobs.where("columnId").equals(DEFAULT_COLUMN_IDS.applied).toArray()
    )
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map((job) => job.id);

    expect(orderedIds).toEqual([
      "job_target_1",
      "job_dragged",
      "job_target_2",
      "job_target_3",
    ]);
  });

  it("only rewrites the moved job when there is room between its neighbors", async () => {
    const db = getDatabase();
    await db.jobs.bulkAdd([
      makeJob({ id: "job_target_1", columnId: DEFAULT_COLUMN_IDS.applied, position: 1000 }),
      makeJob({ id: "job_target_2", columnId: DEFAULT_COLUMN_IDS.applied, position: 2000 }),
      makeJob({ id: "job_dragged", columnId: DEFAULT_COLUMN_IDS.wishlist }),
    ]);

    await moveJobToColumn("job_dragged", DEFAULT_COLUMN_IDS.applied, { targetIndex: 1 });

    expect((await db.jobs.get("job_target_1"))?.position).toBe(1000);
    expect((await db.jobs.get("job_dragged"))?.position).toBe(1500);
    expect((await db.jobs.get("job_target_2"))?.position).toBe(2000);
  });

  it("does not count a reorder within a column as a status change", async () => {
    const db = getDatabase();
    const lastStatusChangedAt = "2024-01-01T00:00:00.000Z";
    await db.jobs.bulkAdd([
      makeJob({ id: "job_1", lastStatusChangedAt, position: 1000 }),
      makeJob({ id: "job_2", lastStatusChangedAt, position: 2000 }),
    ]);

    await moveJobToColumn("job_2", DEFAULT_COLUMN_IDS.wishlist, { targetIndex: 0 });

    const moved = await db.jobs.get("job_2");
    expect(moved?.lastStatusChangedAt).toBe(lastStatusChangedAt);
    expect(moved!.position!).toBeLessThan(1000);
  });

  it("keeps the order right when moves overlap", async () => {
    const db = getDatabase();
    await db.jobs.bulkAdd([
      makeJob({ id: "job_target", columnId: DEFAULT_COLUMN_IDS.applied, position: 1000 }),
      makeJob({ id: "job_a" }),
      makeJob({ id: "job_b" }),
    ]);

    await Promise.all([
      moveJobToColumn("job_a", DEFAULT_COLUMN_IDS.applied),
      moveJobToColumn("job_b", DEFAULT_COLUMN_IDS.applied),
    ]);

    expect((await db.jobs.get("job_a"))?.position).toBe(2000);
    expect((await db.jobs.get("job_b"))?.position).toBe(3000);
  });

  it("throws when the job does not exist", async () => {
    await expect(
      moveJobToColumn("nonexistent_job", DEFAULT_COLUMN_IDS.applied),
    ).rejects.toThrow("Job was not found");
  });
});

describe("moveJobsToColumn", () => {
  const jobs = [
    makeJob({ id: "job_a", title: "A" }),
    makeJob({
      id: "job_b",
      title: "B",
      columnId: DEFAULT_COLUMN_IDS.archived,
      archivedReason: "expired",
    }),
  ];

  it("moves every job, in order, and logs each move", async () => {
    const db = getDatabase();
    await db.jobs.bulkAdd([
      ...jobs,
      makeJob({ id: "job_other", columnId: DEFAULT_COLUMN_IDS.applied, position: 1000 }),
    ] as Job[]);

    await moveJobsToColumn(["job_b", "job_a"], DEFAULT_COLUMN_IDS.applied);

    const applied = await db.jobs.where("columnId").equals(DEFAULT_COLUMN_IDS.applied).sortBy("position");
    expect(applied.map(({ id }) => id)).toEqual(["job_other", "job_b", "job_a"]);
    expect(applied[1].appliedAt).toBeDefined();
    expect(applied[1].archivedReason).toBeUndefined();
    expect((await db.activities.toArray()).map(({ message }) => message).sort()).toEqual([
      "Moved A to Applied.",
      "Moved B to Applied.",
    ]);
  });

  it("moves nothing when one of the jobs is gone", async () => {
    const db = getDatabase();
    await db.jobs.bulkAdd(jobs as Job[]);

    await expect(
      moveJobsToColumn(["job_a", "missing"], DEFAULT_COLUMN_IDS.applied),
    ).rejects.toThrow("Job was not found.");
    expect((await db.jobs.get("job_a"))?.columnId).toBe(DEFAULT_COLUMN_IDS.wishlist);
  });
});

describe("deleteJobsPermanently", () => {
  it("deletes only the given jobs, with their activity and contact links", async () => {
    const db = getDatabase();
    const createdAt = new Date().toISOString();
    const ids = ["job_a", "job_b", "job_c"];
    await db.jobs.bulkAdd(ids.map((id) => makeJob({ id })) as Job[]);
    await db.activities.bulkAdd(
      ids.map((jobId) => ({ createdAt, id: `activity_${jobId}`, jobId, message: "x", type: "created" as const })),
    );
    await db.jobContacts.bulkAdd(
      ids.map((jobId) => ({
        contactId: "contact_1",
        createdAt,
        id: `link_${jobId}`,
        jobId,
        relationshipType: "other" as const,
        updatedAt: createdAt,
      })),
    );

    await deleteJobsPermanently(["job_a", "job_c"]);

    expect((await db.jobs.toArray()).map(({ id }) => id)).toEqual(["job_b"]);
    expect((await db.activities.toArray()).map(({ jobId }) => jobId)).toEqual(["job_b"]);
    expect((await db.jobContacts.toArray()).map(({ jobId }) => jobId)).toEqual(["job_b"]);
  });
});

describe("createJob", () => {
  it("stores selected company brand metadata on the local company record", async () => {
    const job = await createJob({
      title: "Product Manager",
      companyName: "OpenAI",
      columnId: DEFAULT_COLUMN_IDS.wishlist,
      tags: [],
      companyMetadata: {
        domain: "openai.com",
        websiteUrl: "https://openai.com",
        iconUrl: "https://cdn.brandfetch.io/openai.com/icon",
        logoUrl: "https://cdn.brandfetch.io/openai.com/logo",
        brandColor: "#10a37f",
        brandfetchBrandId: "brand_openai",
        enrichmentSource: "brandfetch",
        enrichmentUpdatedAt: "2026-05-30T00:00:00.000+00:00",
      },
    });

    const company = await getDatabase().companies.get(job.companyId);

    expect(company).toMatchObject({
      name: "OpenAI",
      domain: "openai.com",
      website: "https://openai.com",
      websiteUrl: "https://openai.com",
      iconUrl: "https://cdn.brandfetch.io/openai.com/icon",
      logoUrl: "https://cdn.brandfetch.io/openai.com/logo",
      brandColor: "#10a37f",
      brandfetchBrandId: "brand_openai",
      enrichmentSource: "brandfetch",
      enrichmentUpdatedAt: "2026-05-30T00:00:00.000+00:00",
    });
  });
});
