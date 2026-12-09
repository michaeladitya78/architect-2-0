import { Settings } from "lucide-react";
import { EmptyState } from "@/components/common/state-view";

export default function SettingsGeneralPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Workspace defaults, GitHub connection, and deployment targets.
        </p>
      </div>

      <EmptyState
        icon={<Settings className="size-5" aria-hidden="true" />}
        title="Demo Mode configuration active"
        description="Architect 2.0 is running locally without external environment secrets. GitHub App and deployment tokens can be connected in upcoming tasks."
      />
    </div>
  );
}
