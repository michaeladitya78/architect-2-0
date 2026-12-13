import Link from "next/link";
import { Settings } from "lucide-react";
import { EmptyState } from "@/components/common/state-view";
import { buttonVariants } from "@/components/ui/button";

const SETTINGS_SECTIONS = [
  { href: "/settings/profile", label: "Profile" },
  { href: "/settings/secrets", label: "Secrets" },
  { href: "/settings/usage", label: "Usage" },
  { href: "/settings/danger", label: "Danger Zone" },
] as const;

export default function SettingsGeneralPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Workspace defaults, GitHub connection, and deployment targets.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {SETTINGS_SECTIONS.map((sec) => (
          <Link
            key={sec.href}
            href={sec.href}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {sec.label}
          </Link>
        ))}
      </div>

      <EmptyState
        icon={<Settings className="size-5" aria-hidden="true" />}
        title="Demo Mode configuration active"
        description="Architect 2.0 is running locally without external environment secrets. GitHub App and deployment tokens can be connected in upcoming tasks."
      />
    </div>
  );
}
