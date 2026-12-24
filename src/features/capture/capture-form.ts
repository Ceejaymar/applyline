import type { CaptureDraft } from "@/features/capture/capture-draft-schema";
import {
  NEW_SOURCE_ID,
  parseTags,
  toJobFormValues,
  type JobFormValues,
} from "@/features/jobs/job-form-schema";
import { DEFAULT_SOURCE_IDS, type Source } from "@/lib/schemas";

const sourceIdsByName: Record<string, string> = {
  "current page": DEFAULT_SOURCE_IDS.companyWebsite,
  "company website": DEFAULT_SOURCE_IDS.companyWebsite,
  greenhouse: DEFAULT_SOURCE_IDS.greenhouse,
  indeed: DEFAULT_SOURCE_IDS.indeed,
  lever: DEFAULT_SOURCE_IDS.lever,
  linkedin: DEFAULT_SOURCE_IDS.linkedin,
  referral: DEFAULT_SOURCE_IDS.referral,
  wellfound: DEFAULT_SOURCE_IDS.wellfound,
  workday: DEFAULT_SOURCE_IDS.workday,
};

function getRoleType(draft: CaptureDraft): JobFormValues["roleType"] {
  if (draft.roleType) {
    return draft.roleType;
  }

  if (draft.workplaceType === "onsite") {
    return "in_person";
  }

  return draft.workplaceType === "unknown" ? "" : (draft.workplaceType ?? "");
}

function findSource(draft: CaptureDraft, sources: Source[]) {
  const sourceName = draft.sourceName?.trim().toLocaleLowerCase() ?? "";
  const sourceId = draft.sourceId ?? sourceIdsByName[sourceName];

  return (
    sources.find((source) => source.id === sourceId) ??
    sources.find((source) => source.name.toLocaleLowerCase() === sourceName)
  );
}

/** The job form for a draft, plus the name of a source that has to be created with it. */
export function getCaptureForm(
  draft: CaptureDraft,
  { columnId, sources }: { columnId: string; sources: Source[] },
): { newSourceName?: string; values: JobFormValues } {
  const source = findSource(draft, sources);
  const newSourceName = source ? undefined : draft.sourceName?.trim() || undefined;
  const workplaceTag = draft.workplaceType === "unknown" ? undefined : draft.workplaceType;

  return {
    newSourceName,
    values: toJobFormValues({
      title: draft.title,
      companyName: draft.companyName,
      columnId,
      sourceId: source?.id ?? (newSourceName ? NEW_SOURCE_ID : ""),
      link: draft.link || draft.url || "",
      location: draft.location ?? "",
      roleType: getRoleType(draft),
      compensation: draft.compensation ?? "",
      description: draft.description ?? "",
      notes: draft.notes ?? "",
      tags: parseTags([...(draft.tags ?? []), workplaceTag ?? ""].join(",")),
    }),
  };
}
