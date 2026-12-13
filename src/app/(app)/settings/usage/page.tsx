import { RoadmapCard } from "@/components/common/roadmap-card";

export default function SettingsUsagePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Usage &amp; Token Telemetry
        </h1>
        <p className="text-sm text-muted-foreground">
          Daily token consumption and model cost breakdown across runs.
        </p>
      </div>
      <RoadmapCard
        feature="Usage & Cost Dashboard"
        promise="Daily token-by-model charts and JSON export are planned here; live bucket gauges and router logs are already available in Models."
      />
    </div>
  );
}
