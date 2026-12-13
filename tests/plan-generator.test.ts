import { describe, expect, it } from "vitest";
import {
  generateClarifyingQuestions,
  generatePlanFromPrompt,
} from "@/lib/harness/plan-generator";
import { AgentGraphSchema, PlanSpecSchema } from "@/types/project";

describe("Plan Generator (S3)", () => {
  it("creates 3 deterministic clarifying questions and a 4-card PlanSpec", () => {
    const q1 = generateClarifyingQuestions("Build a dispute triage bot");
    const q2 = generateClarifyingQuestions("Build a dispute triage bot");
    expect(q1).toHaveLength(3);
    expect(q1).toEqual(q2);

    const { plan, agentGraph, starterFiles } = generatePlanFromPrompt(
      "Build a dispute triage bot",
      { "q-audience": "Billing Ops" }
    );
    expect(() => PlanSpecSchema.parse(plan)).not.toThrow();
    expect(() => AgentGraphSchema.parse(agentGraph)).not.toThrow();
    expect(plan.users).toBe("Billing Ops");
    expect(plan.exclusions.length).toBeGreaterThanOrEqual(1);
    expect(starterFiles.some((f) => f.path === "index.html")).toBe(true);
  });
});
