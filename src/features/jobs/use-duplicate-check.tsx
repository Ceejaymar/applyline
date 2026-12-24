"use client";

import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";

import { DuplicateJobWarning } from "@/features/jobs/duplicate-job-warning";
import type { JobFormValues } from "@/features/jobs/job-form-schema";
import { findPossibleDuplicateJob } from "@/features/jobs/job-helpers";
import type { BoardJob } from "@/lib/use-jobs";

type DuplicateCheckOptions = {
  /** The job being edited, which is never a duplicate of itself. */
  excludeJobId?: string;
  form: UseFormReturn<JobFormValues>;
  jobs: BoardJob[];
  onInvalid?: () => void;
  onOpenExisting: (jobId: string) => void;
  onSave: (values: JobFormValues) => Promise<void>;
};

/** Pauses saving a job form to warn about a duplicate until the user chooses to continue. */
export function useDuplicateCheck({
  excludeJobId,
  form,
  jobs,
  onInvalid,
  onOpenExisting,
  onSave,
}: DuplicateCheckOptions) {
  const [duplicateJob, setDuplicateJob] = useState<BoardJob | null>(null);

  async function saveUnlessDuplicate(values: JobFormValues) {
    const possibleDuplicateJob = findPossibleDuplicateJob({
      companyName: values.companyName,
      excludeJobId,
      jobs,
      link: values.link,
      title: values.title,
    });

    setDuplicateJob(possibleDuplicateJob ?? null);

    if (!possibleDuplicateJob) {
      await onSave(values);
    }
  }

  async function saveAnyway(values: JobFormValues) {
    await onSave(values);
    setDuplicateJob(null);
  }

  return {
    clearDuplicateWarning: () => setDuplicateJob(null),
    duplicateWarning: duplicateJob ? (
      <DuplicateJobWarning
        duplicateJob={duplicateJob}
        // Reads the form again, so edits made since the warning appeared are kept.
        onContinue={() => void form.handleSubmit(saveAnyway, onInvalid)()}
        onOpenExisting={() => onOpenExisting(duplicateJob.id)}
      />
    ) : null,
    submit: form.handleSubmit(saveUnlessDuplicate, onInvalid),
  };
}
