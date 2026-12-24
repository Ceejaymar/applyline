export function ErrorPanel({ message }: { message: string }) {
  return (
    <div
      className="rounded-lg border bg-card p-5 text-sm text-destructive shadow-sm"
      role="alert"
    >
      {message}
    </div>
  );
}
