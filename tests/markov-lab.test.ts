import { describe, expect, it } from "vitest";
import {
  analyzeRepairChain,
  analyzeStarChainBenchmark,
} from "@/lib/lab/markov";
import type { RepairTransitionRecord } from "@/types/project";

describe("Repair-Loop Absorbing Markov Chain (Part C5)", () => {
  it("computes N = (I - Q)^(-1), expected steps, SD, Cantelli budget, and absorption probabilities", () => {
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

    const analysis = analyzeRepairChain(transitions, 0.05);

    expect(analysis.sampleCount).toBe(7);
    expect(analysis.expectedStepsFromState["plan"]).toBeGreaterThan(2);
    expect(analysis.expectedTokensFromState["plan"]).toBeGreaterThan(800);
    expect(analysis.stdDevTokensFromState["plan"]).toBeGreaterThan(0);
    expect(analysis.cantelliBudgetFromState["plan"]).toBeGreaterThan(
      analysis.expectedTokensFromState["plan"]!
    );

    const planAbs = analysis.absorptionProbabilities["plan"]!;
    expect(planAbs.verified + planAbs.capped).toBeCloseTo(1, 3);
    expect(planAbs.verified).toBeGreaterThan(0);
    expect(planAbs.capped).toBeGreaterThan(0);
  });

  it("matches hand-checked star-chain moments (E[T]=3560, SD=3346 within 0.5)", () => {
    const benchmark = analyzeStarChainBenchmark({
      pSyntax: 0.15,
      pType: 0.2,
      pRuntime: 0.15,
      costEdit: 1200,
      costSyntax: 900,
      costType: 1100,
      costRuntime: 1500,
      epsilon: 0.05,
    });

    const expectedMean = benchmark.expectedTokensFromState["edit"]!;
    const expectedSd = benchmark.stdDevTokensFromState["edit"]!;

    expect(expectedMean).toBeCloseTo(3560, 1);
    expect(Math.abs(expectedSd - 3346)).toBeLessThanOrEqual(0.5);
    expect(benchmark.cantelliZFactor).toBeCloseTo(4.3589, 3);
    expect(benchmark.cantelliBudgetFromState["edit"]).toBe(
      Math.ceil(expectedMean + Math.sqrt(19) * expectedSd)
    );
  });
});
