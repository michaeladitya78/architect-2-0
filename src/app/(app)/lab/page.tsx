import { FlaskConical } from "lucide-react";
import { EmptyState, SimulatedBadge } from "@/components/common/state-view";

export default function ThesisLabPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Thesis Lab</h1>
          <p className="text-sm text-muted-foreground">
            State-transition logs, token telemetry, and M.Tech evaluation
            exports.
          </p>
        </div>
        <SimulatedBadge label="Telemetry Pending" />
      </div>

      <EmptyState
        icon={<FlaskConical className="size-5" aria-hidden="true" />}
        title="No build telemetry recorded yet"
        description="Every agent harness build run will log state transitions, recovery loops, and token usage here for quantitative analysis."
      />
    </div>
  );
}
