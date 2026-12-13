import { RoadmapCard } from "@/components/common/roadmap-card";
import { isShowcase } from "@/lib/flags";

export default function SettingsProfilePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile Settings</h1>
        <p className="text-sm text-muted-foreground">
          Display name, default workspace lens, and account preferences.
        </p>
      </div>
      <RoadmapCard
        feature="Profile & Account Preferences"
        promise={
          isShowcase
            ? "Showcase mode runs under Aditya Raj with your lens choice persisted locally; cloud profile sync arrives in full mode."
            : "Cloud profile editing and cross-device preference sync are scheduled next."
        }
      />
    </div>
  );
}
