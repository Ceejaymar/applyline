"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Save, X } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";

import { RevealOnMount } from "@/components/app/reveal-on-mount";
import { Button } from "@/components/ui/button";
import type { CaptureDraft } from "@/features/capture/capture-draft-schema";
import { getCaptureForm } from "@/features/capture/capture-form";
import { JobFormFields } from "@/features/jobs/job-form-fields";
import {
  jobFormSchema,
  NEW_SOURCE_ID,
  toJobInput,
  type JobFormValues,
} from "@/features/jobs/job-form-schema";
import { useDuplicateCheck } from "@/features/jobs/use-duplicate-check";
import { createJob, findOrCreateSourceByName } from "@/lib/db";
import { roleTypeLabels } from "@/lib/labels";
import { useBoardData } from "@/lib/use-jobs";
import { useApplylineUiStore } from "@/store/applyline-ui-store";

type CaptureReviewProps = {
  defaultColumnId: string;
  draft: CaptureDraft;
  onCancel: () => void;
  onSaved: () => Promise<void>;
};

function ReviewItem({ label, value }: { label: string; value?: string }) {
  return (
    <div className="grid gap-1">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="whitespace-pre-wrap break-words text-sm">{value || "—"}</dd>
    </div>
  );
}

export function CaptureReview({ defaultColumnId, draft, onCancel, onSaved }: CaptureReviewProps) {
  const { boards, columns, companies, jobs, sources } = useBoardData();
  const openJob = useApplylineUiStore((state) => state.openJob);
  const [isEditing, setIsEditing] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [{ newSourceName, values: defaultValues }] = useState(() =>
    getCaptureForm(draft, { columnId: defaultColumnId, sources }),
  );
  const form = useForm<JobFormValues>({ defaultValues, resolver: zodResolver(jobFormSchema) });
  const values = { ...defaultValues, ...useWatch({ control: form.control }) };
  const { clearDuplicateWarning, duplicateWarning, submit } = useDuplicateCheck({
    form,
    jobs,
    onInvalid: () => {
      setIsEditing(true);
      setSaveError("Please check the highlighted fields before saving.");
    },
    onOpenExisting: openJob,
    onSave: saveJob,
  });
  const { isSubmitting } = form.formState;
  const sourceName =
    values.sourceId === NEW_SOURCE_ID
      ? newSourceName
      : sources.find(({ id }) => id === values.sourceId)?.name;
  const column = columns.find(({ id }) => id === values.columnId);
  const board = boards.find(({ id }) => id === column?.boardId);

  async function saveJob(submittedValues: JobFormValues) {
    setSaveError(null);

    try {
      const input = toJobInput(submittedValues);
      const newSource =
        input.sourceId === NEW_SOURCE_ID && newSourceName
          ? await findOrCreateSourceByName(newSourceName)
          : undefined;
      const source = newSource ?? sources.find(({ id }) => id === input.sourceId);

      await createJob(
        { ...input, sourceId: source?.id },
        {
          activityMessage: source
            ? `Created from Applyline Clipper via ${source.name}.`
            : "Created from Applyline Clipper.",
        },
      );
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "The job could not be saved.");
      return;
    }

    await onSaved();
  }

  return (
    <form className="grid gap-6" onSubmit={submit}>
      <div className="flex flex-col gap-3 border-b pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="grid gap-1">
          <h1 className="text-xl font-semibold">Review job before saving</h1>
          <p className="text-sm text-muted-foreground">
            Check the extension draft before saving it to your local Applyline board.
          </p>
        </div>
        <span className="rounded-md border bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
          {sourceName ?? "No source"}
        </span>
      </div>

      {duplicateWarning}

      {isEditing ? (
        <JobFormFields
          boards={boards}
          columns={columns}
          companies={companies}
          form={form}
          newSourceName={newSourceName}
          sources={sources}
        />
      ) : (
        <div className="grid gap-4">
          {!values.companyMetadata ? (
            <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              Company branding not selected yet.
            </p>
          ) : null}
          <dl className="grid gap-5 sm:grid-cols-2">
            <ReviewItem label="Role" value={values.title} />
            <ReviewItem label="Company" value={values.companyName} />
            <ReviewItem label="Posting URL" value={values.link} />
            <ReviewItem label="Source" value={sourceName} />
            <ReviewItem label="Location" value={values.location} />
            <ReviewItem
              label="Role type"
              value={values.roleType ? roleTypeLabels[values.roleType] : undefined}
            />
            <ReviewItem label="Compensation" value={values.compensation} />
            <ReviewItem label="Tags" value={values.tagsText} />
            {boards.length > 1 ? (
              <ReviewItem
                label="Saves to"
                value={[board?.name, column?.name].filter(Boolean).join(" · ")}
              />
            ) : null}
            <div className="grid gap-5 sm:col-span-2">
              <ReviewItem label="Description" value={values.description} />
              {values.notes ? <ReviewItem label="Notes" value={values.notes} /> : null}
            </div>
          </dl>
        </div>
      )}

      {/* Repeated here because Save is a long scroll away from the top. */}
      {duplicateWarning ? <RevealOnMount>{duplicateWarning}</RevealOnMount> : null}
      {saveError ? (
        <p
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          role="alert"
        >
          {saveError}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3 border-t pt-5">
        <Button disabled={isSubmitting} type="submit">
          {isSubmitting ? <Loader2 className="animate-spin" /> : <Save />}
          Save job
        </Button>
        <Button
          onClick={() => {
            clearDuplicateWarning();
            setIsEditing(!isEditing);
          }}
          variant="outline"
        >
          <Pencil />
          {isEditing ? "Review draft" : "Edit before saving"}
        </Button>
        <Button className="text-muted-foreground" onClick={onCancel} variant="ghost">
          <X />
          Cancel
        </Button>
      </div>
    </form>
  );
}
