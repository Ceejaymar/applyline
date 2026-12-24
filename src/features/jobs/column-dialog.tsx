"use client";

import { NameIconColorDialog } from "@/features/jobs/name-icon-color-dialog";
import { createColumn, updateColumn } from "@/lib/db";
import type { Column } from "@/lib/schemas";

const defaultColumnValues = {
  color: "violet",
  icon: "list-plus",
  name: "",
};

export function ColumnCreateDialog({
  boardId,
  onOpenChange,
  open,
}: {
  boardId: string | undefined;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  return (
    <NameIconColorDialog
      itemLabel="Column"
      namePlaceholder="Follow up"
      description="Add a stage that matches the way you track applications."
      initialValues={defaultColumnValues}
      onOpenChange={onOpenChange}
      onSubmit={async (values) => {
        await createColumn({ ...values, boardId });
      }}
      open={open}
      submitLabel="Create column"
      title="Create column"
    />
  );
}

export function ColumnEditDialog({
  column,
  onOpenChange,
  open,
}: {
  column: Column;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) {
  return (
    <NameIconColorDialog
      itemLabel="Column"
      namePlaceholder="Follow up"
      description="Update the column label, icon, and accent color."
      initialValues={{
        color: column.color ?? "violet",
        icon: column.icon ?? "list-plus",
        name: column.name,
      }}
      onOpenChange={onOpenChange}
      onSubmit={(values) => updateColumn(column.id, values)}
      open={open}
      submitLabel="Save column"
      title="Edit column"
    />
  );
}
