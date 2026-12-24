import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";

import {
  _resetDatabaseSingletonForTesting,
  archiveJob,
  createBoard,
  createColumn,
  createJob,
  deleteBoard,
  getDatabase,
  moveJobToColumn,
  reorderColumn,
  seedDefaultData,
} from "@/db";
import { createApplylineBackup, importApplylineBackup, parseApplylineBackup } from "@/lib/backup";
import { calculateMetrics } from "@/features/metrics/metrics";
import { calculatePipelineMetrics } from "@/features/metrics/pipeline-metrics";
import {
  DEFAULT_BOARD_ID,
  DEFAULT_COLUMN_IDS,
  defaultColumns,
  getBoardColumnId,
  type Column,
} from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";

const timestamp = "2026-01-01T00:00:00.000Z";
const legacyColumns = defaultColumns.map((column) => {
  const legacyColumn: Partial<Column> = { ...column };
  delete legacyColumn.boardId;
  return legacyColumn;
});
const legacyJob = {
  columnId: DEFAULT_COLUMN_IDS.applied,
  companyId: "company_1",
  createdAt: timestamp,
  id: "job_legacy",
  lastStatusChangedAt: timestamp,
  position: 1000,
  tags: ["remote"],
  title: "Engineer",
  updatedAt: timestamp,
};

afterEach(async () => {
  await getDatabase().delete();
  _resetDatabaseSingletonForTesting();
});

async function createSeededBoard(name = "Contract") {
  await seedDefaultData();
  return createBoard({ name });
}

describe("upgrading a database from before boards", () => {
  it("puts every existing column on the first board and leaves jobs alone", async () => {
    const legacyDb = new Dexie("applyline");
    legacyDb.version(4).stores({
      activities: "id, jobId, type, createdAt, fromColumnId, toColumnId",
      columns: "id, order, isDefault, updatedAt",
      companies: "id, name, domain, brandfetchBrandId, updatedAt",
      contacts: "id, name, email, companyId, updatedAt",
      jobContacts: "id, jobId, contactId, [jobId+contactId], relationshipType",
      jobs:
        "id, companyId, columnId, sourceId, createdAt, updatedAt, appliedAt, rejectedAt, lastStatusChangedAt, archivedReason, position, *tags",
      sources: "id, name, isDefault, updatedAt",
    });
    await legacyDb.table("columns").bulkAdd([
      ...legacyColumns,
      { ...legacyColumns[0], id: "column_custom", name: "Follow up", order: 8 },
    ]);
    await legacyDb.table("jobs").add(legacyJob);
    legacyDb.close();

    const db = getDatabase();
    const columns = await db.columns.toArray();

    expect(columns).toHaveLength(8);
    expect(columns.every((column) => column.boardId === DEFAULT_BOARD_ID)).toBe(true);
    expect(await db.boards.toCollection().primaryKeys()).toEqual([DEFAULT_BOARD_ID]);
    expect(await db.jobs.toArray()).toEqual([legacyJob]);
  });
});

describe("boards", () => {
  it("creates a board with its own standard columns", async () => {
    const board = await createSeededBoard("  Contract   work ");
    const columns = await getDatabase().columns.where("boardId").equals(board.id).sortBy("order");

    expect(board.name).toBe("Contract work");
    expect(columns.map((column) => column.name)).toEqual(defaultColumns.map(({ name }) => name));
    expect(await getDatabase().columns.count()).toBe(14);
  });

  it("requires a name", async () => {
    await expect(createSeededBoard("  ")).rejects.toThrow("Board name is required.");
    expect(await getDatabase().columns.count()).toBe(7);
  });

  it("adds and reorders columns within one board only", async () => {
    const board = await createSeededBoard();
    const column = await createColumn({ boardId: board.id, name: "Follow up" });
    await reorderColumn(getBoardColumnId(DEFAULT_COLUMN_IDS.wishlist, board.id), "left");

    expect(column).toMatchObject({ boardId: board.id, order: 8 });
    expect((await getDatabase().columns.get(DEFAULT_COLUMN_IDS.wishlist))?.order).toBe(1);
  });

  it("deletes an empty board, but never one with jobs or the first one", async () => {
    const board = await createSeededBoard();
    const job = await createJob({
      columnId: getBoardColumnId(DEFAULT_COLUMN_IDS.wishlist, board.id),
      companyName: "Acme",
      title: "Engineer",
    } as Parameters<typeof createJob>[0]);

    await expect(deleteBoard(DEFAULT_BOARD_ID)).rejects.toThrow("cannot be deleted");
    await expect(deleteBoard(board.id)).rejects.toThrow("Move or delete the jobs");

    await moveJobToColumn(job.id, DEFAULT_COLUMN_IDS.wishlist);
    await deleteBoard(board.id);

    expect(await getDatabase().boards.count()).toBe(1);
    expect(await getDatabase().columns.count()).toBe(7);
    expect(await getDatabase().jobs.count()).toBe(1);
  });
});

describe("column stages on additional boards", () => {
  it("sets applied dates and archives within the same board", async () => {
    const board = await createSeededBoard();
    const columnId = (stage: keyof typeof DEFAULT_COLUMN_IDS) =>
      getBoardColumnId(DEFAULT_COLUMN_IDS[stage], board.id);
    const { id } = await createJob({
      columnId: columnId("wishlist"),
      companyName: "Acme",
      title: "Engineer",
    } as Parameters<typeof createJob>[0]);

    await moveJobToColumn(id, columnId("applied"));
    expect((await getDatabase().jobs.get(id))?.appliedAt).toBeDefined();

    await archiveJob(id, "expired");
    expect(await getDatabase().jobs.get(id)).toMatchObject({
      archivedReason: "expired",
      columnId: columnId("archived"),
    });
  });

  it("does not count moving to the same stage on another board as a status change", async () => {
    const board = await createSeededBoard();
    await getDatabase().jobs.add(legacyJob);
    await moveJobToColumn(legacyJob.id, getBoardColumnId(DEFAULT_COLUMN_IDS.applied, board.id));

    expect((await getDatabase().jobs.get(legacyJob.id))?.lastStatusChangedAt).toBe(timestamp);
  });

  it("counts toward metrics, including stages a job has left", () => {
    const columnId = (stage: keyof typeof DEFAULT_COLUMN_IDS) =>
      getBoardColumnId(DEFAULT_COLUMN_IDS[stage], "board_x");
    const columns = defaultColumns.map((column) => ({
      ...column,
      boardId: "board_x",
      id: getBoardColumnId(column.id, "board_x"),
    }));
    const jobs = [
      { ...legacyJob, columnId: columnId("rejected"), id: "a" },
      { ...legacyJob, columnId: columnId("offer"), id: "b" },
    ] as unknown as BoardJob[];
    const activity = {
      createdAt: timestamp,
      id: "activity_1",
      jobId: "a",
      message: "Moved",
      toColumnId: columnId("interview"),
      type: "moved" as const,
    };

    expect(calculateMetrics({ columns, jobs, sources: [] })).toMatchObject({
      offerJobCount: 1,
      rejectionCount: 1,
    });
    const pipeline = calculatePipelineMetrics({ activities: [activity], columns, jobs });
    expect(pipeline).toMatchObject({ interviewReachedCount: 2, offerCount: 1, rejectedCount: 1 });
    expect(pipeline.funnelStages[2].color).toBe("green");
  });
});

describe("backups", () => {
  it("restores boards", async () => {
    const board = await createSeededBoard();
    const backup = JSON.parse(JSON.stringify(await createApplylineBackup()));
    await deleteBoard(board.id);

    await importApplylineBackup(parseApplylineBackup(backup), "replace");

    expect(await getDatabase().boards.get(board.id)).toEqual(board);
    expect(await getDatabase().columns.count()).toBe(14);
  });

  it("imports a backup from before boards onto the first board", async () => {
    await createSeededBoard();
    const backup = parseApplylineBackup({
      data: {
        activities: [],
        columns: legacyColumns,
        companies: [],
        contacts: [],
        jobContacts: [],
        jobs: [legacyJob],
        sources: [],
      },
      metadata: { appName: "Applyline", exportedAt: timestamp, schemaVersion: 3 },
    });

    await importApplylineBackup(backup, "replace");

    expect(await getDatabase().boards.toCollection().primaryKeys()).toEqual([DEFAULT_BOARD_ID]);
    expect(
      (await getDatabase().columns.toArray()).every(({ boardId }) => boardId === DEFAULT_BOARD_ID),
    ).toBe(true);
  });
});
