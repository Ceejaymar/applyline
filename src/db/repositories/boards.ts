import {
  DEFAULT_BOARD_ID,
  boardSchema,
  columnSchema,
  defaultColumns,
  getBoardColumnId,
} from "@/lib/schemas";

import { getDatabase } from "../client";
import { initializeDatabase } from "../seed";
import { createId, normalizeName, nowIso } from "../utils";

type BoardInput = {
  color?: string;
  icon?: string;
  name: string;
};

function parseBoardName(name: string) {
  const normalizedName = normalizeName(name);

  if (!normalizedName) {
    throw new Error("Board name is required.");
  }

  return normalizedName;
}

/** Creates a board with its own copy of the standard columns. */
export async function createBoard(input: BoardInput) {
  await initializeDatabase();

  const db = getDatabase();
  const name = parseBoardName(input.name);
  const timestamp = nowIso();

  return db.transaction("rw", db.boards, db.columns, async () => {
    const boards = await db.boards.toArray();
    const board = boardSchema.parse({
      id: createId("board"),
      name,
      order: Math.max(0, ...boards.map(({ order }) => order)) + 1,
      icon: input.icon || "briefcase",
      color: input.color || "blue",
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    await db.boards.add(board);
    await db.columns.bulkAdd(
      defaultColumns.map((column) =>
        columnSchema.parse({
          ...column,
          id: getBoardColumnId(column.id, board.id),
          boardId: board.id,
          createdAt: timestamp,
          updatedAt: timestamp,
        }),
      ),
    );

    return board;
  });
}

export async function updateBoard(id: string, input: BoardInput) {
  await getDatabase().boards.update(id, {
    name: parseBoardName(input.name),
    ...(input.icon ? { icon: input.icon } : {}),
    ...(input.color ? { color: input.color } : {}),
    updatedAt: nowIso(),
  });
}

/** Deletes an empty board. Never deletes jobs: they have to be moved or deleted first. */
export async function deleteBoard(id: string) {
  if (id === DEFAULT_BOARD_ID) {
    throw new Error("The first board cannot be deleted.");
  }

  const db = getDatabase();

  await db.transaction("rw", db.boards, db.columns, db.jobs, async () => {
    const columnIds = await db.columns.where("boardId").equals(id).primaryKeys();
    const jobCount = await db.jobs.where("columnId").anyOf(columnIds).count();

    if (jobCount > 0) {
      throw new Error("Move or delete the jobs on this board first.");
    }

    await db.columns.bulkDelete(columnIds);
    await db.boards.delete(id);
  });
}
