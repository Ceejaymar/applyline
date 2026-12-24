import { z } from "zod";

import { captureDraftSchema, DESCRIPTION_LIMIT } from "@/features/capture/capture-draft-schema";

export function captureDebugLog(message: string, data?: Record<string, unknown>) {
  let isEnabled = process.env.NODE_ENV === "development";

  try {
    isEnabled =
      isEnabled ||
      new URLSearchParams(window.location.search).has("captureDebug") ||
      window.localStorage.getItem("applyline:capture-debug") === "true";
  } catch {
    // Ignore storage/query access failures; debug logging is optional.
  }

  if (!isEnabled) {
    return;
  }

  console.info(`[Applyline Capture] ${message}`, data ?? {});
}

function decodeDraftPayload(encodedDraft: string) {
  const base64 = encodedDraft.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(
    base64.length + ((4 - (base64.length % 4)) % 4),
    "=",
  );
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

/** Small drafts arrive inside the link itself, after the #. */
export function getDraftFromHash() {
  const hash = window.location.hash;
  const params = new URLSearchParams(
    hash.startsWith("#") ? hash.slice(1) : hash,
  );
  const encodedDraft = params.get("draft");

  if (!encodedDraft) {
    return null;
  }

  return captureDraftSchema.parse(decodeDraftPayload(encodedDraft));
}

/** Larger drafts are stored on the server, and the link carries only their id. */
export function getDraftIdFromQuery() {
  return new URLSearchParams(window.location.search).get("draftId");
}

export async function fetchCaptureDraft(draftId: string, signal?: AbortSignal) {
  const response = await fetch(
    `/api/capture-drafts/${encodeURIComponent(draftId)}`,
    { signal },
  );
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const fallbackMessage =
      response.status === 410
        ? "This capture draft has expired or was already saved."
        : "This capture draft could not be found.";
    throw new Error(
      typeof body?.error === "string" ? body.error : fallbackMessage,
    );
  }

  const parsedDraft = captureDraftSchema.safeParse(body?.draft);

  if (!parsedDraft.success) {
    throw new Error("The capture draft could not be read.");
  }

  return parsedDraft.data;
}

export async function consumeCaptureDraft(draftId: string) {
  const response = await fetch(
    `/api/capture-drafts/${encodeURIComponent(draftId)}/consume`,
    {
      method: "POST",
    },
  );
  const bodyText = await response.text().catch(() => "");

  if (!response.ok) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[capture] capture draft cleanup failed", {
        bodyText,
        status: response.status,
      });
    }

    throw new Error(
      "Job saved, but the temporary capture draft could not be cleaned up.",
    );
  }

  return bodyText ? JSON.parse(bodyText) : { ok: true };
}

export function getDraftErrorMessage(error: unknown) {
  if (error instanceof z.ZodError) {
    return formatZodIssues(error);
  }

  return error instanceof Error ? error.message : "The job draft could not be read.";
}

function formatZodIssues(error: z.ZodError) {
  return error.issues
    .map((issue) => {
      const field = issue.path.join(".") || "draft";
      const suffix =
        field === "description" && issue.code === "too_big"
          ? ` The maximum is ${DESCRIPTION_LIMIT} characters.`
          : field === "url" || field === "link"
            ? " Check that the URL is valid, or leave it blank."
            : "";

      return `${field}: ${issue.message}.${suffix}`;
    })
    .join(" ");
}
