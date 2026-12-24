"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, CalendarClock, Edit3, ExternalLink, Save, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useForm } from "react-hook-form";

import { ConfirmDeleteButton } from "@/components/app/confirm-delete-button";
import { RevealOnMount } from "@/components/app/reveal-on-mount";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { JobFormFields } from "@/features/jobs/job-form-fields";
import {
  jobFormSchema,
  toJobFormValues,
  toJobInput,
  type JobFormValues,
} from "@/features/jobs/job-form-schema";
import { JobReadView } from "@/features/jobs/job-read-view";
import { useDuplicateCheck } from "@/features/jobs/use-duplicate-check";
import { formatRelativeWithAbsoluteTime } from "@/lib/dates";
import { archiveJob, deleteJobPermanently, updateJob } from "@/lib/db";
import { isColumnStage } from "@/lib/schemas";
import { useBoardData, type BoardJob } from "@/lib/use-jobs";
import { useNow } from "@/lib/use-now";
import { useApplylineUiStore } from "@/store/applyline-ui-store";
import { useToastStore } from "@/store/toast-store";

const formId = "job-edit-form";

function getJobFormValues(job: BoardJob): JobFormValues {
  return toJobFormValues({
    title: job.title,
    companyId: job.companyId,
    companyName: job.companyName,
    columnId: job.columnId,
    sourceId: job.sourceId ?? "",
    link: job.link ?? "",
    location: job.location ?? "",
    roleType: job.roleType ?? "",
    compensation: job.compensation ?? "",
    description: job.description ?? "",
    notes: job.notes ?? "",
    resumeVersion: job.resumeVersion ?? "",
    appliedAt: job.appliedAt,
    tags: job.tags,
  });
}

/** Details of the job opened with `openJob`, on whichever page it was opened from. */
export function JobDrawer() {
  const { jobs } = useBoardData();
  const activeJobId = useApplylineUiStore((state) => state.activeJobId);
  const closeJob = useApplylineUiStore((state) => state.closeJob);
  const pathname = usePathname();
  const job = activeJobId ? jobs.find(({ id }) => id === activeJobId) : undefined;

  // Going to another page, for example with the Back button, closes the drawer.
  useEffect(() => closeJob, [closeJob, pathname]);

  return (
    <Dialog open={Boolean(job)} onOpenChange={(open) => (!open ? closeJob() : undefined)}>
      <DialogContent className="w-[620px]">
        {/* The key gives each job its own form, so edits never carry over to the next one. */}
        {job ? <JobDrawerContent job={job} key={job.id} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function JobDrawerContent({ job }: { job: BoardJob }) {
  const { activities, boards, columns, companies, contacts, jobContacts, jobs, sources } =
    useBoardData();
  const closeJob = useApplylineUiStore((state) => state.closeJob);
  const openJob = useApplylineUiStore((state) => state.openJob);
  const now = useNow();
  const showToast = useToastStore((state) => state.showToast);
  const [isEditing, setIsEditing] = useState(true);
  const [isArchiving, setIsArchiving] = useState(false);
  const form = useForm<JobFormValues>({
    defaultValues: getJobFormValues(job),
    resolver: zodResolver(jobFormSchema),
  });
  const { clearDuplicateWarning, duplicateWarning, submit } = useDuplicateCheck({
    excludeJobId: job.id,
    form,
    jobs,
    onOpenExisting: openJob,
    onSave: async (values) => {
      await updateJob(job.id, toJobInput(values));
      form.reset(values);
    },
  });
  const { isDirty, isSubmitting } = form.formState;
  const source = sources.find(({ id }) => id === job.sourceId);
  const boardId = columns.find((column) => column.id === job.columnId)?.boardId;
  const canArchive =
    !isColumnStage(job.columnId, "archived") &&
    columns.some((column) => column.boardId === boardId && isColumnStage(column.id, "archived"));
  const saveButtonProps = {
    disabled: !isDirty || isSubmitting,
    form: formId,
    type: "submit",
    variant: isDirty ? "default" : "outline",
  } as const;

  function toggleEditing() {
    form.reset(getJobFormValues(job));
    clearDuplicateWarning();
    setIsEditing(!isEditing);
  }

  async function deleteJob() {
    await deleteJobPermanently(job.id);
    closeJob();
  }

  async function archive() {
    setIsArchiving(true);

    try {
      await archiveJob(job.id);
      setIsEditing(false);
    } catch (error) {
      console.error("[JobDrawer] archiveJob failed", { error, jobId: job.id });
      showToast({ type: "error", message: "The job could not be archived. Nothing was changed." });
    } finally {
      setIsArchiving(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <div className="grid gap-3 pr-7 sm:flex sm:items-start sm:justify-between">
          <div className="min-w-0">
            <DialogTitle className="truncate">{job.title}</DialogTitle>
            <DialogDescription className="mt-1 flex flex-wrap items-center gap-2">
              <span>{job.companyName}</span>
              <span className="text-muted-foreground/60">·</span>
              <Badge variant="secondary">{job.columnName}</Badge>
            </DialogDescription>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-1">
            {isEditing ? (
              <Button {...saveButtonProps} size="sm">
                <Save />
                Save changes
              </Button>
            ) : null}
            {job.link ? (
              <a
                aria-label="Open posting"
                className={buttonVariants({ size: "icon", variant: "outline" })}
                href={job.link}
                rel="noopener noreferrer"
                target="_blank"
                title="Open posting"
              >
                <ExternalLink />
              </a>
            ) : null}
            <Button
              aria-label={isEditing ? "Cancel edit" : "Edit job"}
              onClick={toggleEditing}
              size="icon"
              title={isEditing ? "Cancel edit" : "Edit job"}
              variant="outline"
            >
              {isEditing ? <X /> : <Edit3 />}
            </Button>
          </div>
        </div>
      </DialogHeader>

      <div className="grid gap-5">
        {isEditing ? (
          <form className="grid gap-5" id={formId} onSubmit={submit}>
            {duplicateWarning}
            <JobFormFields
              boards={boards}
              columns={columns}
              companies={companies}
              form={form}
              sources={sources}
            />
            {/* Repeated here because Save is a long scroll away from the top. */}
            {duplicateWarning ? <RevealOnMount>{duplicateWarning}</RevealOnMount> : null}
          </form>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 rounded-md border bg-background/55 p-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="size-3.5" />
                Last updated {formatRelativeWithAbsoluteTime(job.updatedAt, now)}
              </span>
              {source ? (
                <span>
                  {source.name}
                  {source.isDefault ? "" : " · custom"}
                </span>
              ) : null}
            </div>
            <JobReadView
              activities={activities.filter((activity) => activity.jobId === job.id)}
              contacts={contacts}
              job={job}
              jobContacts={jobContacts}
              now={now}
              source={source}
            />
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <ConfirmDeleteButton onDelete={deleteJob} />
          <div className="flex flex-wrap justify-end gap-2">
            {canArchive ? (
              <Button disabled={isArchiving} onClick={archive} variant="outline">
                <Archive />
                Archive
              </Button>
            ) : null}
            {isEditing ? (
              <>
                <Button onClick={toggleEditing} variant="ghost">
                  <X />
                  Cancel
                </Button>
                <Button {...saveButtonProps}>
                  <Save />
                  Save changes
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
