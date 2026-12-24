"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";

/** A delete button that asks once more before deleting. */
export function ConfirmDeleteButton({ onDelete }: { onDelete: () => Promise<void> }) {
  const [isConfirming, setIsConfirming] = useState(false);

  if (!isConfirming) {
    return (
      <Button onClick={() => setIsConfirming(true)} type="button" variant="destructive">
        <Trash2 />
        Delete
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">Delete permanently?</span>
      <Button onClick={() => setIsConfirming(false)} size="sm" type="button" variant="ghost">
        Cancel
      </Button>
      <Button onClick={onDelete} size="sm" type="button" variant="destructive">
        Confirm
      </Button>
    </div>
  );
}
