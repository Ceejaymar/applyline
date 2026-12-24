import { DetailItem } from "@/components/app/detail-item";
import { EmptyNote } from "@/components/app/empty-state";
import { BoardIcon } from "@/features/jobs/board-icons";
import { JobContactsSection } from "@/features/jobs/job-contacts-section";
import { TagBadge } from "@/features/jobs/tag-badge";
import {
  formatAbsoluteDateTime,
  formatAbsoluteDateTimeWithYear,
  formatRelativeTimeLong,
  formatRelativeWithAbsoluteTime,
} from "@/lib/dates";
import { roleTypeLabels } from "@/lib/labels";
import type { Activity, Contact, JobContact, Source } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { cn } from "@/lib/utils";

const activityTypeLabels: Record<string, string> = {
  created: "Created",
  updated: "Updated",
  moved: "Moved",
  contact_added: "Contact added",
  contact_removed: "Contact removed",
  note_added: "Note added",
  archived: "Archived",
  restored: "Restored",
};

function formatActivityType(type: string): string {
  return activityTypeLabels[type] ?? type.replaceAll("_", " ");
}

function PlainTextSection({
  isMonospace,
  title,
  value,
}: {
  isMonospace?: boolean;
  title: string;
  value?: string;
}) {
  return (
    <section className="grid gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div
        className={cn(
          "min-h-24 whitespace-pre-wrap rounded-md border bg-background/55 p-3 text-sm leading-6",
          !value && "text-muted-foreground",
          isMonospace && "font-mono text-[13px]",
        )}
      >
        {value || "Nothing added yet."}
      </div>
    </section>
  );
}

function ActivitySection({ activities, now }: { activities: Activity[]; now: Date }) {
  const sortedActivities = activities.toSorted(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return (
    <section className="grid gap-3">
      <h3 className="text-sm font-semibold">Activity</h3>
      {sortedActivities.length > 0 ? (
        <ol className="grid gap-2">
          {sortedActivities.map((activity) => (
            <li className="rounded-md border bg-background/55 p-3" key={activity.id}>
              <p className="text-sm">{activity.message}</p>
              <p
                className="mt-1 text-xs text-muted-foreground"
                title={formatAbsoluteDateTimeWithYear(activity.createdAt)}
              >
                {formatActivityType(activity.type)} ·{" "}
                {formatRelativeTimeLong(activity.createdAt, now)}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyNote>No activity yet.</EmptyNote>
      )}
    </section>
  );
}

export function JobReadView({
  activities,
  contacts,
  job,
  jobContacts,
  now,
  source,
}: {
  activities: Activity[];
  contacts: Contact[];
  job: BoardJob;
  jobContacts: JobContact[];
  now: Date;
  source?: Source;
}) {
  return (
    <div className="grid gap-5">
      <section className="grid gap-3">
        <h3 className="text-sm font-semibold">Main details</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <DetailItem label="Location" value={job.location} />
          <DetailItem label="Role type" value={job.roleType && roleTypeLabels[job.roleType]} />
          <DetailItem label="Compensation" value={job.compensation} />
          <DetailItem label="Resume" value={job.resumeVersion} />
          <DetailItem
            icon={
              source ? (
                <BoardIcon className="size-3.5 text-muted-foreground" name={source.icon} />
              ) : null
            }
            label="Source"
            value={source?.name}
          />
        </div>
      </section>

      <section className="grid gap-3">
        <h3 className="text-sm font-semibold">Dates</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <DetailItem
            dimmed
            label="Created"
            title={formatAbsoluteDateTimeWithYear(job.createdAt)}
            value={formatAbsoluteDateTime(job.createdAt, now)}
          />
          <DetailItem
            dimmed
            label="Last updated"
            title={formatAbsoluteDateTimeWithYear(job.updatedAt)}
            value={formatRelativeWithAbsoluteTime(job.updatedAt, now)}
          />
          <DetailItem
            label="Applied"
            title={formatAbsoluteDateTimeWithYear(job.appliedAt)}
            value={formatAbsoluteDateTime(job.appliedAt, now)}
          />
          <DetailItem
            label="Rejected"
            title={formatAbsoluteDateTimeWithYear(job.rejectedAt)}
            value={formatAbsoluteDateTime(job.rejectedAt, now)}
          />
          <DetailItem
            label="Last status change"
            title={formatAbsoluteDateTimeWithYear(job.lastStatusChangedAt)}
            value={formatRelativeWithAbsoluteTime(job.lastStatusChangedAt, now)}
          />
        </div>
      </section>

      <section className="grid gap-3">
        <h3 className="text-sm font-semibold">Tags</h3>
        {job.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {job.tags.map((tag) => (
              <TagBadge key={tag} tag={tag} />
            ))}
          </div>
        ) : (
          <EmptyNote>No tags yet.</EmptyNote>
        )}
      </section>

      <JobContactsSection contacts={contacts} job={job} jobContacts={jobContacts} />
      <PlainTextSection isMonospace title="Description" value={job.description} />
      <PlainTextSection title="Notes" value={job.notes} />
      <ActivitySection activities={activities} now={now} />
    </div>
  );
}
