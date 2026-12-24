import { AlertCircle } from "lucide-react";

import { EmptyNote } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import type { MetricsSummary } from "@/features/metrics/metrics";
import { Panel } from "@/features/metrics/panel";
import { formatRelativeTime } from "@/lib/dates";

export function NeedsAttention({
  metrics,
  now,
  onOpenJob,
}: {
  metrics: MetricsSummary;
  now: Date;
  onOpenJob: (jobId: string) => void;
}) {
  return (
    <Panel
      aside={
        metrics.needsAttention.length > 0 ? (
          <span className="rounded-sm border bg-background px-1.5 py-0.5 font-medium">
            {metrics.needsAttention.length}
          </span>
        ) : null
      }
      icon={AlertCircle}
      title="Needs attention"
    >
      {metrics.needsAttention.length > 0 ? (
        <div className="overflow-hidden rounded-md border">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b bg-secondary/45 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Job</th>
                <th className="px-3 py-2 font-medium">Company</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Last update</th>
                <th className="w-20 px-3 py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {metrics.needsAttention.map((job) => (
                <tr className="border-b last:border-b-0 hover:bg-secondary/35" key={job.id}>
                  <td className="px-3 py-2 font-medium">{job.title}</td>
                  <td className="px-3 py-2 text-muted-foreground">{job.companyName}</td>
                  <td className="px-3 py-2 text-muted-foreground">{job.status}</td>
                  <td className="px-3 py-2 text-muted-foreground">
                    {formatRelativeTime(job.lastUpdateAt, now)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button onClick={() => onOpenJob(job.id)} size="sm" variant="outline">
                      Open
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyNote>No Applied or Interview jobs have been quiet for 14+ days.</EmptyNote>
      )}
    </Panel>
  );
}
