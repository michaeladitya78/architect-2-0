import { describe, expect, it } from "vitest";
import {
  computeZFactor,
  solveChanceConstrainedRouting,
  type RouterCandidateModel,
  type RouterTaskSpec,
} from "@/lib/router/chance-router";

const MODELS: RouterCandidateModel[] = [
  {
    id: "ollama-qwen",
    provider: "ollama",
    modelId: "qwen2.5-coder:7b",
    quality: 0.92,
    latency: 0.25,
    costPer1kTokens: 0,
    bucketRemaining: 10000,
    enabled: true,
  },
  {
    id: "mock-fast",
    provider: "mock",
    modelId: "mock-architect-1",
    quality: 0.72,
    latency: 0.05,
    costPer1kTokens: 0,
    bucketRemaining: 50000,
    enabled: true,
  },
  {
    id: "paid-cloud",
    provider: "anthropic",
    modelId: "claude-sonnet-4-5",
    quality: 0.99,
    latency: 0.3,
    costPer1kTokens: 0.003,
    bucketRemaining: 100000,
    enabled: true,
  },
];

const TASKS: RouterTaskSpec[] = [
  { id: "t1", name: "Plan", meanTokens: 3000, varianceTokens: 400000 },
  { id: "t2", name: "Edit", meanTokens: 4000, varianceTokens: 600000 },
  { id: "t3", name: "Verify", meanTokens: 2500, varianceTokens: 250000 },
];

describe("Chance-Constrained Model Router (Part C5)", () => {
  it("computes Cantelli (default) and Gaussian risk factors", () => {
    const zCantelli = computeZFactor(0.1, "cantelli");
    const zGaussian = computeZFactor(0.1, "gaussian");

    expect(zCantelli).toBeCloseTo(3.0, 4);
    expect(zGaussian).toBeCloseTo(1.2816, 3);
    expect(zCantelli).toBeGreaterThan(zGaussian);
  });

  it("excludes non-zero-cost models by default and solves exact assignment within slack", () => {
    const res = solveChanceConstrainedRouting(TASKS, MODELS, {
      epsilon: 0.1,
      boundMode: "cantelli",
      zeroCostOnly: true,
    });

    expect(res.feasible).toBe(true);
    expect(res.strategy).toBe("exact");
    for (const assignedModelId of Object.values(res.assignments)) {
      expect(assignedModelId).not.toBe("paid-cloud");
    }
    for (const slack of res.slackByModel) {
      expect(slack.slack).toBeGreaterThanOrEqual(0);
    }
  });

  it("falls back to greedy + repair when exact combination limit is exceeded", () => {
    const res = solveChanceConstrainedRouting(TASKS, MODELS, {
      maxExactCombinations: 2,
      zeroCostOnly: true,
    });

    expect(res.feasible).toBe(true);
    expect(res.strategy).toBe("greedy_repair");
    expect(Object.keys(res.assignments)).toHaveLength(TASKS.length);
  });
});
