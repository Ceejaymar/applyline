"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { useForm } from "react-hook-form";

import { RevealOnMount } from "@/components/app/reveal-on-mount";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { JobFormFields } from "@/features/jobs/job-form-fields";
import {
  emptyJobFormValues,
  jobFormSchema,
  toJobInput,
  type JobFormValues,
} from "@/features/jobs/job-form-schema";
import { useDuplicateCheck } from "@/features/jobs/use-duplicate-check";
import { createJob } from "@/lib/db";
import { DEFAULT_COLUMN_IDS, type Board, type Column, type Company, type Source } from "@/lib/schemas";
import type { BoardJob } from "@/lib/use-jobs";
import { useApplylineUiStore } from "@/store/applyline-ui-store";
import { useToastStore } from "@/store/toast-store";

type AddJobDialogProps = {
  boards: Board[];
  columns: Column[];
  companies: Company[];
  defaultColumnId: string | undefined;
  jobs: BoardJob[];
  sources: Source[];
};

export function AddJobDialog(props: AddJobDialogProps) {
  const closeJob = useApplylineUiStore((state) => state.closeJob);
  const isCreateOpen = useApplylineUiStore((state) => state.isCreateOpen);

  return (
    <Dialog open={isCreateOpen} onOpenChange={(open) => (!open ? closeJob() : undefined)}>
      <DialogContent className="w-[520px]">
        <DialogHeader>
          <DialogTitle>Add application</DialogTitle>
          <DialogDescription>Track a role in your local board.</DialogDescription>
        </DialogHeader>
        {/* Mounts each time the dialog opens, so it always starts empty. */}
        <AddJobForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function AddJobForm({
  boards,
  columns,
  companies,
  defaultColumnId,
  jobs,
  sources,
}: AddJobDialogProps) {
  const closeJob = useApplylineUiStore((state) => state.closeJob);
  const createColumnId = useApplylineUiStore((state) => state.createColumnId);
  const openJob = useApplylineUiStore((state) => state.openJob);
  const showToast = useToastStore((state) => state.showToast);
  const [saveError, setSaveError] = useState<string | null>(null);
  const form = useForm<JobFormValues>({
    resolver: zodResolver(jobFormSchema),
    defaultValues: {
      ...emptyJobFormValues,
      columnId: createColumnId ?? defaultColumnId ?? DEFAULT_COLUMN_IDS.wishlist,
    },
  });
  const { duplicateWarning, submit } = useDuplicateCheck({
    form,
    jobs,
    onInvalid: () => setSaveError("Please check the highlighted fields before saving."),
    onOpenExisting: openJob,
    onSave: async (values) => {
      try {
        setSaveError(null);
        await createJob(toJobInput(values));
        closeJob();
        showToast({ type: "success", message: "Job added to your board." });
      } catch (error) {
        if (process.env.NODE_ENV === "development") {
          console.error("[AddJobDialog] createJob failed", error);
        }
        setSaveError("Could not save job. Please try again.");
      }
    },
  });

  return (
    <form className="grid gap-5" onSubmit={submit}>
      {duplicateWarning}
      {saveError ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {saveError}
        </p>
      ) : null}
      {form.formState.errors.companyMetadata ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          Company metadata could not be saved. Select the company again or enter it manually.
        </p>
      ) : null}
      <JobFormFields
        boards={boards}
        columns={columns}
        companies={companies}
        form={form}
        sources={sources}
      />
      {/* Repeated here because Save is a long scroll away from the top. */}
      {duplicateWarning ? <RevealOnMount>{duplicateWarning}</RevealOnMount> : null}
      <div className="flex justify-end border-t pt-4">
        <Button disabled={form.formState.isSubmitting} type="submit">
          <Save />
          Save job
        </Button>
      </div>
    </form>
  );
}
