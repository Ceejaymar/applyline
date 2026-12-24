import type { ReactNode } from "react";

type CaptureStatusProps = {
  actions?: ReactNode;
  icon: ReactNode;
  message: string;
  title: string;
};

/** What capture shows whenever there is no draft to review. */
export function CaptureStatus({ actions, icon, message, title }: CaptureStatusProps) {
  return (
    <div className="grid gap-5">
      <div className="flex items-start gap-4 [&>svg]:mt-1 [&>svg]:size-5 [&>svg]:shrink-0">
        {icon}
        <div className="grid gap-1">
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
      </div>
      {actions ? <div className="flex flex-wrap gap-3 border-t pt-5">{actions}</div> : null}
    </div>
  );
}
