"use client";

import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useToastStore } from "@/store/toast-store";

const visibleMs = 5000;

/** Shows the latest message from `showToast`, on whichever page is open. */
export function Toaster() {
  const toast = useToastStore((state) => state.toast);
  const dismissToast = useToastStore((state) => state.dismissToast);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timeoutId = window.setTimeout(dismissToast, visibleMs);
    return () => window.clearTimeout(timeoutId);
  }, [dismissToast, toast]);

  if (!toast) {
    return null;
  }

  const isError = toast.type === "error";

  return (
    <div
      className={cn(
        "fixed bottom-4 right-4 z-[70] flex w-[calc(100vw-2rem)] max-w-sm items-start justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm text-card-foreground shadow-soft sm:bottom-6 sm:right-6",
        isError ? "border-destructive/30" : "border-success/30",
      )}
      role={isError ? "alert" : "status"}
    >
      <div className="flex min-w-0 items-start gap-2">
        {isError ? (
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
        ) : (
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
        )}
        <span className="min-w-0 font-medium leading-5">{toast.message}</span>
      </div>
      <Button
        aria-label="Dismiss notification"
        className="-mr-1 -mt-1 size-7 shrink-0 text-muted-foreground hover:bg-secondary hover:text-foreground"
        onClick={dismissToast}
        size="icon"
        variant="ghost"
      >
        <X />
      </Button>
    </div>
  );
}
