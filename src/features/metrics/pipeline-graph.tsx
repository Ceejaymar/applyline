import {
  getStageAriaLabel,
  type PipelineStage,
  type PipelineStageId,
} from "@/features/metrics/pipeline-stages";
import { getAccentColor } from "@/lib/accent-colors";
import { cn } from "@/lib/utils";

const viewWidth = 880;
const viewHeight = 500;
/** Keeps line ends tucked just under the nodes they join. */
const edgeOverlap = 4;

type StageLayout = { cx: number; cy: number; width: number };

const layout: Record<PipelineStageId, StageLayout> = {
  applied: { cx: 110, cy: 250, width: 170 },
  pending: { cx: 440, cy: 60, width: 150 },
  interview: { cx: 440, cy: 160, width: 150 },
  noResponse: { cx: 440, cy: 250, width: 150 },
  rejected: { cx: 440, cy: 340, width: 150 },
  archived: { cx: 440, cy: 440, width: 150 },
  offer: { cx: 730, cy: 160, width: 140 },
};

/** Each line takes its count and color from the stage it leads to. */
const edges: Array<{ delay: number; from: PipelineStageId; to: PipelineStageId }> = [
  { delay: 140, from: "applied", to: "pending" },
  { delay: 200, from: "applied", to: "interview" },
  { delay: 260, from: "applied", to: "noResponse" },
  { delay: 320, from: "applied", to: "rejected" },
  { delay: 380, from: "applied", to: "archived" },
  { delay: 560, from: "interview", to: "offer" },
];

const animationCss = `
@keyframes pl-node-in {
  from { opacity: 0; transform: translate(-50%, -50%) scale(0.94); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}
@keyframes pl-edge-in {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}
@keyframes pl-pulse {
  0%, 100% { box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05), 0 0 0 0 hsl(var(--primary) / 0); }
  50% { box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05), 0 0 26px 0 hsl(var(--primary) / 0.18); }
}
@media (prefers-reduced-motion: no-preference) {
  .pl-node {
    opacity: 0;
    animation: pl-node-in 620ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }
  .pl-node.pl-pulse {
    animation: pl-node-in 620ms cubic-bezier(0.22, 1, 0.36, 1) forwards, pl-pulse 5s ease-in-out infinite;
  }
  .pl-edge {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: pl-edge-in 900ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }
}
`;

function getEdgePath(from: StageLayout, to: StageLayout) {
  const startX = from.cx + from.width / 2 - edgeOverlap;
  const endX = to.cx - to.width / 2 + edgeOverlap;
  const middleX = (startX + endX) / 2;

  return `M ${startX} ${from.cy} C ${middleX} ${from.cy}, ${middleX} ${to.cy}, ${endX} ${to.cy}`;
}

function GraphNode({ delay, stage }: { delay: number; stage: PipelineStage }) {
  const { cx, cy } = layout[stage.id];

  return (
    <div
      aria-label={getStageAriaLabel(stage)}
      className={cn(
        "pl-node absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border bg-card text-center shadow-sm",
        getAccentColor(stage.color)?.border,
        stage.isEmphasized ? "pl-pulse px-5 py-3.5" : "px-4 py-2.5",
      )}
      role="group"
      style={{
        animationDelay: stage.isEmphasized ? `${delay}ms, ${delay + 1800}ms` : `${delay}ms`,
        left: `${(cx / viewWidth) * 100}%`,
        top: `${(cy / viewHeight) * 100}%`,
      }}
    >
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{stage.label}</p>
      <p
        className={cn(
          "mt-1 font-semibold tabular-nums leading-none",
          stage.isEmphasized ? "text-2xl xl:text-[1.75rem]" : "text-lg",
        )}
      >
        {stage.count}
      </p>
      {stage.percent !== null ? (
        <p className="mt-1 text-[10px] text-muted-foreground tabular-nums">{stage.percent}%</p>
      ) : null}
    </div>
  );
}

export function PipelineGraph({ stages }: { stages: Record<PipelineStageId, PipelineStage> }) {
  const nodes = Object.values(stages);
  const appliedCount = stages.applied.count;

  return (
    <div
      aria-label={`Pipeline tree: ${appliedCount} applied ${appliedCount === 1 ? "job" : "jobs"} branching into ${nodes.length - 1} outcome stages.`}
      className="relative mx-auto w-full"
      role="img"
      style={{ aspectRatio: `${viewWidth}/${viewHeight}`, maxWidth: viewWidth }}
    >
      <style dangerouslySetInnerHTML={{ __html: animationCss }} />
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="xMidYMid meet"
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      >
        {edges.map(({ delay, from, to }) => {
          const { color, count } = stages[to];
          const share = appliedCount === 0 ? 0 : Math.min(1, count / appliedCount);

          return (
            <path
              className={cn("pl-edge", getAccentColor(color)?.stroke ?? "text-foreground/50")}
              d={getEdgePath(layout[from], layout[to])}
              fill="none"
              key={to}
              opacity={0.22 + share * 0.55}
              pathLength={1}
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth={1.5 + share * 4}
              style={{ animationDelay: `${delay}ms` }}
            />
          );
        })}
      </svg>
      {nodes.map((stage, index) => (
        <GraphNode delay={index * 80 + 120} key={stage.id} stage={stage} />
      ))}
    </div>
  );
}
