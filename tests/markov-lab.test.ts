import { describe, expect, it } from "vitest";
import { analyzeRepairChain } from "@/lib/lab/markov";
import type { RepairTransitionRecord } from "@/types/project";

describe("Repair-Loop Absorbing Markov Chain (Part C5)", () => {
  it("computes N = (I - Q)^(-1), expected steps, and absorption probabilities", () => {
    const now = "2026-12-09T10:00:00.000Z";
    const transitions: RepairTransitionRecord[] = [
      { id: "1", projectId: "p1", runId: "r1", fromState: "plan", toState: "edit", tokens: 300, durationMs: 200, modelId: "mock", createdAt: now },
      { id: "2", projectId: "p1", runId: "r1", fromState: "edit", toState: "type_err", tokens: 500, durationMs: 300, modelId: "mock", createdAt: now },
      { id: "3", projectId: "p1", runId: "r1", fromState: "type_err", toState: "edit", tokens: 400, durationMs: 250, modelId: "mock", createdAt: now },
      { id: "4", projectId: "p1", runId: "r1", fromState: "edit", toState: "verified", tokens: 450, durationMs: 220, modelId: "mock", createdAt: now },
      { id: "5", projectId: "p1", runId: "r2", fromState: "plan", toState: "edit", tokens: 300, durationMs: 180, modelId: "mock", createdAt: now },
      { id: "6", projectId: "p1", runId: "r2", fromState: "edit", toState: "runtime_err", tokens: 550, durationMs: 310, modelId: "mock", createdAt: now },
      { id: "7", projectId: "p1", runId: "r2", fromState: "runtime_err", toState: "capped", tokens: 600, durationMs: 400, modelId: "mock", createdAt: now },
    ];

    const analysis = analyzeRepairChain(transitions);

    expect(analysis.sampleCount).toBe(7);
    expect(analysis.expectedStepsFromState["plan"]).toBeGreaterThan(2);
    expect(analysis.expectedTokensFromState["plan"]).toBeGreaterThan(800);

    const planAbs = analysis.absorptionProbabilities["plan"]!;
    expect(planAbs.verified + planAbs.capped).toBeCloseTo(1, 3);
    expect(planAbs.verified).toBeGreaterThan(0);
    expect(planAbs.capped).toBeGreaterThan(0);
  });
});
