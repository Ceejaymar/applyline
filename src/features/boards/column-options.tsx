import type { Board, Column } from "@/lib/schemas";

type ColumnOptionsProps = {
  boards: Board[];
  columns: Column[];
};

/** Options for a column select, grouped by board once there is more than one. */
export function ColumnOptions({ boards, columns }: ColumnOptionsProps) {
  const renderOptions = (options: Column[]) =>
    options.map((column) => (
      <option key={column.id} value={column.id}>
        {column.name}
      </option>
    ));

  if (boards.length < 2) {
    return renderOptions(columns);
  }

  return boards.map((board) => (
    <optgroup key={board.id} label={board.name}>
      {renderOptions(columns.filter((column) => column.boardId === board.id))}
    </optgroup>
  ));
}
