import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RoadmapCard } from "@/components/common/roadmap-card";
import { TopBar } from "@/components/shell/top-bar";
import SettingsProfilePage from "@/app/(app)/settings/profile/page";
import SettingsSecretsPage from "@/app/(app)/settings/secrets/page";
import SettingsUsagePage from "@/app/(app)/settings/usage/page";
import SettingsDangerPage from "@/app/(app)/settings/danger/page";
import { getAppMode, getFeatures, SHOWCASE_USER } from "@/lib/flags";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe("App Mode Flags, Showcase Identity & RoadmapCard (M1)", () => {
  it("resolves showcase by default and full when NEXT_PUBLIC_APP_MODE=full", () => {
    expect(getAppMode(undefined)).toBe("showcase");
    expect(getAppMode("")).toBe("showcase");
    expect(getAppMode("showcase")).toBe("showcase");
    expect(getAppMode("full")).toBe("full");

    const showcaseFeatures = getFeatures("showcase");
    expect(showcaseFeatures.models).toBe("live");
    expect(showcaseFeatures.build).toBe("simulated");
    expect(showcaseFeatures.github).toBe("roadmap");
    expect(showcaseFeatures.deploy).toBe("roadmap");

    const fullFeatures = getFeatures("full");
    expect(fullFeatures.build).toBe("live");
    expect(fullFeatures.github).toBe("live");
    expect(fullFeatures.deploy).toBe("live");
  });

  it("renders TopBar in showcase mode (Showcase badge + Aditya Raj) and full mode", () => {
    const { rerender } = render(
      <TooltipProvider>
        <TopBar modeOverride="showcase" />
      </TooltipProvider>
    );
    expect(screen.getByText("Showcase")).toBeInTheDocument();
    expect(screen.getByText(SHOWCASE_USER.name)).toBeInTheDocument();

    rerender(
      <TooltipProvider>
        <TopBar modeOverride="full" />
      </TooltipProvider>
    );
    expect(screen.queryByText("Showcase")).not.toBeInTheDocument();
    expect(screen.getByText("Demo mode")).toBeInTheDocument();
  });

  it("renders RoadmapCard and settings roadmap pages without errors", () => {
    render(
      <div>
        <RoadmapCard feature="Cloud MicroVMs" promise="Isolated Firecracker execution." />
        <SettingsProfilePage />
        <SettingsSecretsPage />
        <SettingsUsagePage />
        <SettingsDangerPage />
      </div>
    );

    expect(screen.getByText("Cloud MicroVMs")).toBeInTheDocument();
    expect(screen.getAllByText("Planned").length).toBeGreaterThanOrEqual(5);
    expect(screen.getByText("Profile Settings")).toBeInTheDocument();
    expect(screen.getByText(/Encrypted Environment Secrets/i)).toBeInTheDocument();
    expect(screen.getByText(/Usage & Cost Dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/Workspace Archive & Wipe Controls/i)).toBeInTheDocument();
  });
});
