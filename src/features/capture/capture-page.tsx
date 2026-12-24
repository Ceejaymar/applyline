"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, TriangleAlert } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { useActiveBoard } from "@/features/boards/use-active-board";
import type { CaptureDraft } from "@/features/capture/capture-draft-schema";
import {
  captureDebugLog,
  consumeCaptureDraft,
  fetchCaptureDraft,
  getDraftErrorMessage,
  getDraftFromHash,
  getDraftIdFromQuery,
} from "@/features/capture/capture-draft-source";
import { CaptureReview } from "@/features/capture/capture-review";
import { CaptureStatus } from "@/features/capture/capture-status";
import { DEFAULT_COLUMN_IDS, isColumnStage } from "@/lib/schemas";
import { useBoardData } from "@/lib/use-jobs";
import { useToastStore } from "@/store/toast-store";

type CaptureState =
  | { message: string; status: "waiting" }
  | { status: "loading" }
  | { draftId?: string; message: string; status: "error" }
  | { draft: CaptureDraft; draftId?: string; status: "review" };

export function CapturePage() {
  const router = useRouter();
  const { boards, columns, error: boardError, isLoading, jobs } = useBoardData();
  // Captured jobs go to the board that was open last.
  const { boardColumns } = useActiveBoard({ boards, columns, jobs });
  const showToast = useToastStore((state) => state.showToast);
  const [capture, setCapture] = useState<CaptureState>({
    message: "Waiting for a job draft from the extension.",
    status: "waiting",
  });
  const defaultColumnId =
    boardColumns.find((column) => isColumnStage(column.id, "wishlist"))?.id ??
    boardColumns[0]?.id ??
    DEFAULT_COLUMN_IDS.wishlist;

  async function loadServerDraft(draftId: string, signal?: AbortSignal) {
    setCapture({ status: "loading" });

    try {
      const draft = await fetchCaptureDraft(draftId, signal);

      if (!signal?.aborted) {
        captureDebugLog("server draft loaded", { draftId });
        setCapture({ draft, draftId, status: "review" });
      }
    } catch (error) {
      if (!signal?.aborted) {
        setCapture({ draftId, message: getDraftErrorMessage(error), status: "error" });
      }
    }
  }

  useEffect(() => {
    const abortController = new AbortController();

    // The draft is in the page address, which can only be read in the browser.
    async function loadDraft() {
      try {
        const draft = getDraftFromHash();
        const draftId = getDraftIdFromQuery();

        captureDebugLog("capture inputs read", { draftId, hasHashDraft: Boolean(draft) });

        if (draft) {
          setCapture({ draft, status: "review" });
          window.history.replaceState(null, "", "/capture");
        } else if (draftId) {
          await loadServerDraft(draftId, abortController.signal);
        }
      } catch (error) {
        setCapture({ message: getDraftErrorMessage(error), status: "error" });
      }
    }

    void loadDraft();

    return () => abortController.abort();
  }, []);

  function captureAnother() {
    setCapture({
      message: "Open a job posting and use the Applyline extension to capture another draft.",
      status: "waiting",
    });
  }

  async function finish(draftId?: string) {
    let message = "Job added to Applyline";

    if (draftId) {
      try {
        await consumeCaptureDraft(draftId);
      } catch {
        message = "Job saved, but the temporary capture draft could not be cleaned up.";
      }
    }

    showToast({ message, type: "success" });
    router.replace("/");
  }

  function renderContent() {
    if (boardError) {
      return (
        <CaptureStatus
          icon={<TriangleAlert className="text-destructive" />}
          message={boardError.message}
          title="Capture unavailable"
        />
      );
    }

    if (isLoading || capture.status === "loading") {
      return (
        <CaptureStatus
          icon={<Loader2 className="animate-spin text-primary" />}
          message={
            isLoading ? "Loading your local Applyline data." : "Loading draft from Applyline."
          }
          title="Preparing capture"
        />
      );
    }

    if (capture.status === "review") {
      const { draft, draftId } = capture;

      return (
        <CaptureReview
          defaultColumnId={defaultColumnId}
          draft={draft}
          onCancel={captureAnother}
          onSaved={() => finish(draftId)}
        />
      );
    }

    if (capture.status === "error") {
      const { draftId, message } = capture;

      return (
        <CaptureStatus
          actions={
            <>
              {draftId ? (
                <Button onClick={() => void loadServerDraft(draftId)}>Try again</Button>
              ) : null}
              <Link
                className={buttonVariants({ variant: draftId ? "outline" : "default" })}
                href="/"
              >
                Open board
              </Link>
            </>
          }
          icon={<TriangleAlert className="text-destructive" />}
          message={message}
          title="Capture failed"
        />
      );
    }

    return (
      <CaptureStatus
        actions={
          <Link className={buttonVariants()} href="/">
            Open board
          </Link>
        }
        icon={<Loader2 className="text-muted-foreground" />}
        message={capture.message}
        title="Capture a job"
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] w-full max-w-4xl items-center px-4 py-10">
      <section className="w-full rounded-lg border bg-card p-6 shadow-sm">{renderContent()}</section>
    </div>
  );
}
