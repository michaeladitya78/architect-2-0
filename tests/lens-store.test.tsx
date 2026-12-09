import { describe, expect, it, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LensSwitcher } from "@/components/shell/lens-switcher";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import type { Lens } from "@/types/lens";

describe("Workspace UI Store & LensSwitcher", () => {
  beforeEach(() => {
    useWorkspaceUIStore.setState({
      lens: "simple",
      sidebarCollapsed: false,
      commandOpen: false,
      demoMode: true,
    });
  });

  it("switches lenses via store and ignores invalid lens values", () => {
    const { setLens, toggleSidebar } = useWorkspaceUIStore.getState();

    setLens("studio");
    expect(useWorkspaceUIStore.getState().lens).toBe("studio");

    setLens("invalid-lens" as Lens);
    expect(useWorkspaceUIStore.getState().lens).toBe("studio");

    toggleSidebar();
    expect(useWorkspaceUIStore.getState().sidebarCollapsed).toBe(true);
  });

  it("renders accessible lens radio buttons and switches on click", () => {
    render(
      <TooltipProvider>
        <LensSwitcher />
      </TooltipProvider>
    );

    const simpleBtn = screen.getByRole("radio", { name: /simple/i });
    const studioBtn = screen.getByRole("radio", { name: /studio/i });
    const codeBtn = screen.getByRole("radio", { name: /code/i });

    expect(simpleBtn).toHaveAttribute("aria-checked", "true");
    expect(studioBtn).toHaveAttribute("aria-checked", "false");

    fireEvent.click(codeBtn);
    expect(useWorkspaceUIStore.getState().lens).toBe("code");
    expect(codeBtn).toHaveAttribute("aria-checked", "true");
  });
});
