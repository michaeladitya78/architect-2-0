import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SimulatedBadge,
} from "@/components/common/state-view";

describe("StateView components", () => {
  it("renders loading, empty, error, and simulated badge cleanly", () => {
    const onRetry = vi.fn();
    render(
      <div>
        <SimulatedBadge />
        <LoadingState title="Loading demo" />
        <EmptyState title="Empty list" description="Nothing here yet." />
        <ErrorState
          title="Load error"
          description="Failed to read project."
          onRetry={onRetry}
        />
      </div>
    );

    expect(screen.getByText("Simulated")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Loading demo");
    expect(screen.getByText("Empty list")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Load error");

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
