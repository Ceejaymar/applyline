import {
  DEFAULT_BOARD_ID,
  DEFAULT_COLUMN_IDS,
  activitySchema,
  createJobSchema,
  isColumnStage,
  jobSchema,
  updateJobSchema,
  type Company,
  type CreateJobInput,
  type UpdateJobInput,
} from "@/lib/schemas";

import { getDatabase } from "../client";
import { planJobMove } from "../job-move";
import { initializeDatabase } from "../seed";
import { createId, nowIso } from "../utils";
import { findOrCreateCompanyByName, updateCompanyBrandMetadata } from "./companies";

type CreateJobOptions = {
  activityMessage?: string;
};

export async function createJob(input: CreateJobInput, options: CreateJobOptions = {}) {
  await initializeDatabase();

  const parsedInput = createJobSchema.parse(input);
  const existingCompany =
    parsedInput.companyId ?
      await getDatabase().companies.get(parsedInput.companyId)
    : undefined;
  let company: Company | undefined;

  if (existingCompany) {
    company = await updateCompanyBrandMetadata(
      existingCompany,
      parsedInput.companyMetadata,
    );
  } else if (!parsedInput.companyId) {
    company = await findOrCreateCompanyByName(
      parsedInput.companyName ?? "",
      parsedInput.companyMetadata,
    );
  }

  if (!company) {
    throw new Error("Company was not found.");
  }

  const timestamp = nowIso();
  const columnId = parsedInput.columnId || DEFAULT_COLUMN_IDS.wishlist;
  const existingColumnJobs = await getDatabase()
    .jobs.where("columnId")
    .equals(columnId)
    .toArray();
  const nextPosition =
    parsedInput.position ??
    (existingColumnJobs.length === 0
      ? 1000
      : Math.max(...existingColumnJobs.map((job) => job.position ?? 0)) + 1000);
  const job = jobSchema.parse({
    ...parsedInput,
    id: createId("job"),
    companyId: company.id,
    columnId,
    appliedAt:
      parsedInput.appliedAt ??
      (isColumnStage(columnId, "applied") ? timestamp : undefined),
    rejectedAt:
      parsedInput.rejectedAt ??
      (isColumnStage(columnId, "rejected") ? timestamp : undefined),
    lastStatusChangedAt: timestamp,
    position: nextPosition,
    createdAt: timestamp,
    updatedAt: timestamp,
    tags: parsedInput.tags ?? [],
  });

  const db = getDatabase();
  await db.transaction("rw", db.jobs, db.activities, async () => {
    await db.jobs.add(job);
    await db.activities.add(
      activitySchema.parse({
        id: createId("activity"),
        jobId: job.id,
        type: "created",
        message: options.activityMessage ?? `Created ${job.title}.`,
        toColumnId: job.columnId,
        createdAt: nowIso(),
      }),
    );
  });

  return job;
}

export async function updateJob(id: string, input: UpdateJobInput) {
  const parsedInput = updateJobSchema.parse(input);
  const db = getDatabase();
  const existingJob = await db.jobs.get(id);

  if (!existingJob) {
    throw new Error("Job was not found.");
  }

  const companyId =
    parsedInput.companyId ??
    (parsedInput.companyName ?
      (await findOrCreateCompanyByName(
        parsedInput.companyName,
        parsedInput.companyMetadata,
      )).id
    : undefined);

  if (parsedInput.companyId && parsedInput.companyMetadata) {
    const company = await db.companies.get(parsedInput.companyId);

    if (company) {
      await updateCompanyBrandMetadata(company, parsedInput.companyMetadata);
    }
  }

  const nextColumnId = parsedInput.columnId;
  const nextJob = jobSchema.parse({
    ...existingJob,
    ...parsedInput,
    companyId: companyId ?? existingJob.companyId,
    columnId: nextColumnId ?? existingJob.columnId,
    updatedAt: nowIso(),
    tags: parsedInput.tags ?? existingJob.tags,
  });

  if (nextColumnId && nextColumnId !== existingJob.columnId) {
    await moveJobToColumn(id, nextColumnId);
  }

  await db.transaction("rw", db.jobs, db.activities, async () => {
    const latestJob = (await db.jobs.get(id)) ?? nextJob;
    await db.jobs.put({
      ...latestJob,
      ...nextJob,
      columnId: latestJob.columnId,
      lastStatusChangedAt: latestJob.lastStatusChangedAt,
      appliedAt: latestJob.appliedAt,
      rejectedAt: latestJob.rejectedAt,
      archivedReason: latestJob.archivedReason,
      updatedAt: nowIso(),
    });
    await db.activities.add(
      activitySchema.parse({
        id: createId("activity"),
        jobId: id,
        type: "updated",
        message: `Updated ${nextJob.title}.`,
        createdAt: nowIso(),
      }),
    );
  });
}

type MoveJobOptions = {
  targetIndex?: number;
  /** Lets the board show the move with the same timestamp that gets saved. */
  timestamp?: string;
};

export async function moveJobToColumn(id: string, columnId: string, options?: MoveJobOptions) {
  await moveJobsToColumn([id], columnId, options);
}

/** Moves the jobs together: either all of them move, or none do. */
export async function moveJobsToColumn(
  ids: string[],
  columnId: string,
  options: MoveJobOptions = {},
) {
  const db = getDatabase();
  const timestamp = options.timestamp ?? nowIso();

  // Reading inside the transaction keeps quick back-to-back moves from planning
  // against stale positions.
  await db.transaction("rw", db.jobs, db.columns, db.activities, async () => {
    const [savedJobs, targetColumn] = await Promise.all([
      db.jobs.bulkGet(ids),
      db.columns.get(columnId),
    ]);
    const jobs = savedJobs.filter((job) => job !== undefined);

    if (jobs.length < ids.length) {
      throw new Error("Job was not found.");
    }

    if (!targetColumn) {
      throw new Error("Column was not found.");
    }

    const plan = planJobMove({
      columnId,
      jobs,
      targetColumnJobs: await db.jobs.where("columnId").equals(columnId).toArray(),
      targetIndex: options.targetIndex,
      timestamp,
    });

    if (!plan) {
      return;
    }

    await db.jobs.bulkUpdate([
      ...plan.repositions.map(({ id, position }) => ({ key: id, changes: { position } })),
      ...plan.jobUpdates.map(({ changes, id }) => ({ key: id, changes })),
    ]);
    await db.activities.bulkAdd(
      jobs.map((job) =>
        activitySchema.parse({
          id: createId("activity"),
          jobId: job.id,
          type: "moved",
          message:
            job.columnId !== columnId
              ? `Moved ${job.title} to ${targetColumn.name}.`
              : `Reordered ${job.title} in ${targetColumn.name}.`,
          fromColumnId: job.columnId,
          toColumnId: columnId,
          createdAt: timestamp,
        }),
      ),
    );
  });
}

export async function archiveJob(id: string) {
  const db = getDatabase();
  const job = await db.jobs.get(id);

  if (!job) {
    throw new Error("Job was not found.");
  }

  const boardId = (await db.columns.get(job.columnId))?.boardId ?? DEFAULT_BOARD_ID;
  const archivedColumn = (
    await db.columns.where("boardId").equals(boardId).toArray()
  ).find((column) => isColumnStage(column.id, "archived"));

  if (!archivedColumn) {
    throw new Error("This board has no Archived column.");
  }

  const timestamp = nowIso();
  const archivedJobs = await db.jobs
    .where("columnId")
    .equals(archivedColumn.id)
    .toArray();
  const nextPosition =
    archivedJobs.length === 0
      ? 1000
      : Math.max(...archivedJobs.map((archivedJob) => archivedJob.position ?? 0)) + 1000;

  await db.transaction("rw", db.jobs, db.activities, async () => {
    await db.jobs.update(id, {
      columnId: archivedColumn.id,
      position: nextPosition,
      updatedAt: timestamp,
      lastStatusChangedAt: timestamp,
    });
    await db.activities.add(
      activitySchema.parse({
        id: createId("activity"),
        jobId: id,
        type: "archived",
        message: `Archived ${job.title}.`,
        fromColumnId: job.columnId,
        toColumnId: archivedColumn.id,
        createdAt: timestamp,
      }),
    );
  });
}

export async function deleteJobPermanently(id: string) {
  await deleteJobsPermanently([id]);
}

export async function deleteJobsPermanently(ids: string[]) {
  const db = getDatabase();

  await db.transaction("rw", db.jobs, db.jobContacts, db.activities, async () => {
    await db.jobs.bulkDelete(ids);
    await db.jobContacts.where("jobId").anyOf(ids).delete();
    await db.activities.where("jobId").anyOf(ids).delete();
  });
}
