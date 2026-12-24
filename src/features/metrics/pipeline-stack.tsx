import {
  getStageAriaLabel,
  type PipelineStage,
  type PipelineStageId,
} from "@/features/metrics/pipeline-stages";
import { getAccentColor } from "@/lib/accent-colors";
import { cn } from "@/lib/utils";

function StackNode({ stage }: { stage: PipelineStage }) {
  const accentColor = getAccentColor(stage.color);

  return (
    <div
      aria-label={getStageAriaLabel(stage)}
      className={cn(
        "flex items-center gap-3 rounded-xl border bg-card px-4 py-2.5 shadow-sm",
        accentColor?.border,
      )}
      role="group"
    >
      <span
        className={cn(
          "size-2 shrink-0 rounded-full",
          accentColor?.swatch ?? "bg-muted-foreground/50",
        )}
      />
      <span className="min-w-0 flex-1 text-sm font-medium">{stage.label}</span>
      <span
        className={cn(
          "font-semibold tabular-nums leading-none",
          stage.isEmphasized ? "text-xl" : "text-base",
        )}
      >
        {stage.count}
      </span>
      {stage.percent !== null ? (
        <span className="w-10 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
          {stage.percent}%
        </span>
      ) : null}
    </div>
  );
}

/** The pipeline map for narrow screens. */
export function PipelineStack({ stages }: { stages: Record<PipelineStageId, PipelineStage> }) {
  return (
    <div className="grid gap-2.5">
      <StackNode stage={stages.applied} />
      <div className="ml-6 grid gap-2 border-l border-dashed border-border/60 pl-4">
        <StackNode stage={stages.pending} />
        <StackNode stage={stages.interview} />
        <div className="ml-3 grid gap-2 border-l border-dashed border-border/60 pl-4">
          <StackNode stage={stages.offer} />
        </div>
        <StackNode stage={stages.noResponse} />
        <StackNode stage={stages.rejected} />
        <StackNode stage={stages.archived} />
      </div>
    </div>
  );
}
