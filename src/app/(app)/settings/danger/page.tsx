import { RoadmapCard } from "@/components/common/roadmap-card";

export default function SettingsDangerPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Data Export &amp; Danger Zone
        </h1>
        <p className="text-sm text-muted-foreground">
          Export all IndexedDB data or reset local browser storage.
        </p>
      </div>
      <RoadmapCard
        feature="Workspace Archive & Wipe Controls"
        promise="One-click full JSON backup and complete IndexedDB/cloud purge controls are planned for the final release."
      />
    </div>
  );
}
