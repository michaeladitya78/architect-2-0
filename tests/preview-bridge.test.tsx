import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BuildTheater } from "@/components/workspace/build-theater";
import { injectPreviewBridge } from "@/lib/preview/bridge";

describe("Preview Bridge & BuildTheater (S4)", () => {
  it("injects the postMessage bridge cleanly once before </body>", () => {
    const html = "<html><body><h1>App</h1></body></html>";
    const bridged = injectPreviewBridge(html);
    expect(bridged).toContain("architect-preview-bridge");
    expect(bridged).toContain("set_inspect");
    expect(injectPreviewBridge(bridged)).toBe(bridged);
  });

  it("renders 4 build stages, self-repair chip, and 50%/80% budget banners", () => {
    const { rerender } = render(
      <BuildTheater
        lens="code"
        running={false}
        activeCode="V"
        completedCodes={["G", "S", "T", "R", "V"]}
        repairApplied={true}
        events={[
          {
            id: "1",
            code: "R",
            label: "Checking it works",
            detail: "Self-repair applied",
            tokens: 305,
          },
        ]}
        runTokens={1300}
        sessionTokensUsed={55_000}
        sessionTokenCap={100_000}
        onStop={vi.fn()}
        onRunInBackground={vi.fn()}
      />
    );

    expect(screen.getByText("Understanding")).toBeInTheDocument();
    expect(screen.getByText("Designing the agents")).toBeInTheDocument();
    expect(screen.getByText("Building the screens")).toBeInTheDocument();
    expect(
      screen.getAllByText("Checking it works").length
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText("Found a small problem, fixed it")
    ).toBeInTheDocument();
    expect(screen.getByText(/Budget notice: 55%/i)).toBeInTheDocument();
    expect(screen.getByText("Build events")).toBeInTheDocument();

    rerender(
      <BuildTheater
        lens="simple"
        running={false}
        activeCode="V"
        completedCodes={["G", "S", "T", "R", "V"]}
        repairApplied={false}
        events={[]}
        runTokens={1300}
        sessionTokensUsed={85_000}
        sessionTokenCap={100_000}
        onStop={vi.fn()}
        onRunInBackground={vi.fn()}
      />
    );
    expect(
      screen.getByText(/Session budget warning: 85%/i)
    ).toBeInTheDocument();
  });
});
