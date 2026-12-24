"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { NameIconColorDialog } from "@/features/jobs/name-icon-color-dialog";
import { createBoard, deleteBoard, updateBoard } from "@/lib/db";
import { DEFAULT_BOARD_ID, type Board } from "@/lib/schemas";

const defaultBoardValues = { color: "teal", icon: "rocket", name: "" };

export function BoardCreateDialog({
  onCreated,
  onOpenChange,
  open,
}: {
  onCreated: (board: Board) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  return (
    <NameIconColorDialog
      description="Starts with the standard columns, which you can change at any time."
      initialValues={defaultBoardValues}
      itemLabel="Board"
      namePlaceholder="Contract work"
      onOpenChange={onOpenChange}
      onSubmit={async (values) => onCreated(await createBoard(values))}
      open={open}
      submitLabel="Create board"
      title="Create board"
    />
  );
}

export function BoardEditDialog({
  board,
  jobCount,
  onOpenChange,
  open,
}: {
  board: Board;
  jobCount: number;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  return (
    <NameIconColorDialog
      description="Update the board name, icon, and accent color."
      footer={
        board.id === DEFAULT_BOARD_ID ? null : (
          <DeleteBoardButton
            boardId={board.id}
            jobCount={jobCount}
            onDeleted={() => onOpenChange(false)}
          />
        )
      }
      initialValues={{
        color: board.color ?? "blue",
        icon: board.icon ?? "briefcase",
        name: board.name,
      }}
      itemLabel="Board"
      namePlaceholder="Contract work"
      onOpenChange={onOpenChange}
      onSubmit={(values) => updateBoard(board.id, values)}
      open={open}
      submitLabel="Save board"
      title="Edit board"
    />
  );
}

function DeleteBoardButton({
  boardId,
  jobCount,
  onDeleted,
}: {
  boardId: string;
  jobCount: number;
  onDeleted: () => void;
}) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDelete() {
    try {
      await deleteBoard(boardId);
      onDeleted();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Board could not be deleted.");
    }
  }

  if (error || jobCount > 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {error ?? "To delete this board, move or delete its jobs first."}
      </p>
    );
  }

  return isConfirming ? (
    <div className="flex items-center gap-2">
      <Button onClick={() => setIsConfirming(false)} size="sm" variant="ghost">
        Cancel
      </Button>
      <Button onClick={confirmDelete} size="sm" variant="destructive">
        Delete board
      </Button>
    </div>
  ) : (
    <Button
      className="text-destructive hover:text-destructive"
      onClick={() => setIsConfirming(true)}
      variant="ghost"
    >
      <Trash2 />
      Delete
    </Button>
  );
}
