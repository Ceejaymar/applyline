"use client";

import { useEffect, useState } from "react";
import { liveQuery } from "dexie";

import { getDatabase, initializeDatabase } from "@/lib/db";
import type {
  Activity,
  Column,
  Company,
  Contact,
  Job,
  JobContact,
  Source,
} from "@/lib/schemas";
import { reuseUnchangedRecords } from "@/lib/reuse-unchanged-records";

export type BoardJob = Job & {
  columnColor?: string;
  columnIcon?: string;
  columnName: string;
  companyBrandColor?: string;
  companyDomain?: string;
  companyIconUrl?: string;
  companyLogoUrl?: string;
  companyName: string;
  sourceIcon?: string;
  sourceName?: string;
};

type BoardData = {
  activities: Activity[];
  columns: Column[];
  companies: Company[];
  contacts: Contact[];
  jobContacts: JobContact[];
  jobs: BoardJob[];
  sources: Source[];
};

const emptyBoardData: BoardData = {
  activities: [],
  columns: [],
  companies: [],
  contacts: [],
  jobContacts: [],
  jobs: [],
  sources: [],
};

export const BOARD_DATA_MODE = "local" as const;

function sortByOrder(a: Column, b: Column) {
  return a.order - b.order;
}

// Every write re-reads all tables, which creates new objects for every record.
// Keeping the old object for unchanged records lets memoized cards skip rendering.
function reuseUnchangedBoardData(current: BoardData, next: BoardData): BoardData {
  return {
    activities: reuseUnchangedRecords(current.activities, next.activities),
    columns: reuseUnchangedRecords(current.columns, next.columns),
    companies: reuseUnchangedRecords(current.companies, next.companies),
    contacts: reuseUnchangedRecords(current.contacts, next.contacts),
    jobContacts: reuseUnchangedRecords(current.jobContacts, next.jobContacts),
    jobs: reuseUnchangedRecords(current.jobs, next.jobs),
    sources: reuseUnchangedRecords(current.sources, next.sources),
  };
}

function useLocalBoardData() {
  const [data, setData] = useState<BoardData>(emptyBoardData);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let isCancelled = false;
    let subscription: { unsubscribe: () => void } | undefined;

    async function subscribeToBoardData() {
      await initializeDatabase();

      if (isCancelled) {
        return;
      }

      subscription = liveQuery(async () => {
        const db = getDatabase();
        const [activities, columns, companies, contacts, jobContacts, jobs, sources] =
          await Promise.all([
            db.activities.toArray(),
            db.columns.toArray(),
            db.companies.toArray(),
            db.contacts.toArray(),
            db.jobContacts.toArray(),
            db.jobs.toArray(),
            db.sources.toArray(),
          ]);
        const companiesById = new Map(companies.map((company) => [company.id, company]));
        const columnsById = new Map(columns.map((column) => [column.id, column]));
        const sourcesById = new Map(sources.map((source) => [source.id, source]));

        return {
          activities,
          columns: columns.toSorted(sortByOrder),
          companies,
          contacts,
          jobContacts,
          jobs: jobs.map((job) => {
            const company = companiesById.get(job.companyId);

            return {
              ...job,
              columnColor: columnsById.get(job.columnId)?.color,
              columnIcon: columnsById.get(job.columnId)?.icon,
              columnName: columnsById.get(job.columnId)?.name ?? "Unknown",
              companyBrandColor: company?.brandColor,
              companyDomain: company?.domain,
              companyIconUrl: company?.iconUrl,
              companyLogoUrl: company?.logoUrl,
              companyName: company?.name ?? "Unknown company",
              sourceIcon: job.sourceId ? sourcesById.get(job.sourceId)?.icon : undefined,
              sourceName: job.sourceId ? sourcesById.get(job.sourceId)?.name : undefined,
            };
          }),
          sources,
        };
      }).subscribe({
        next: (nextData) => {
          setData((currentData) => reuseUnchangedBoardData(currentData, nextData));
          setIsLoading(false);
        },
        error: (nextError) => {
          setError(nextError instanceof Error ? nextError : new Error("Database error"));
          setIsLoading(false);
        },
      });
    }

    subscribeToBoardData().catch((nextError) => {
      setError(nextError instanceof Error ? nextError : new Error("Database error"));
      setIsLoading(false);
    });

    return () => {
      isCancelled = true;
      subscription?.unsubscribe();
    };
  }, []);

  return { ...data, isLoading, error };
}

export function useBoardData() {
  return useLocalBoardData();
}

export function useJobs() {
  const { jobs, isLoading, error } = useBoardData();

  return { jobs, isLoading, error };
}
