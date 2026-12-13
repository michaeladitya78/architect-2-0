import { describe, expect, it } from "vitest";
import { analyzeAgentGraph } from "@/lib/agents/graph-checks";
import {
  createProjectFromTemplate,
  createTestDb,
  ensureSeededDemoData,
  resetDemoData,
  SEEDED_TEMPLATE_IDS,
} from "@/lib/db";
import { APP_TEMPLATES } from "@/lib/templates";
import { AgentGraphSchema, PlanSpecSchema } from "@/types/project";

describe("B5 Templates & S1 Seeded Projects", () => {
  it("ships 6 valid templates and 3 seeded templates with 5 node types + a cycle", () => {
    expect(APP_TEMPLATES).toHaveLength(6);

    for (const tpl of APP_TEMPLATES) {
      expect(() => PlanSpecSchema.parse(tpl.plan)).not.toThrow();
      expect(() => AgentGraphSchema.parse(tpl.agentGraph)).not.toThrow();
      expect(tpl.files.length).toBeGreaterThanOrEqual(3);
      expect(tpl.sampleQuestions.length).toBeGreaterThanOrEqual(3);
      expect(tpl.files[0]?.content).toContain("data-component");
    }

    for (const id of SEEDED_TEMPLATE_IDS) {
      const tpl = APP_TEMPLATES.find((item) => item.id === id)!;
      const nodeTypes = new Set(tpl.agentGraph.nodes.map((n) => n.type));
      expect(nodeTypes.has("manager")).toBe(true);
      expect(nodeTypes.has("workflow")).toBe(true);
      expect(nodeTypes.has("knowledge")).toBe(true);
      expect(nodeTypes.has("tool")).toBe(true);
      expect(nodeTypes.has("guardrail")).toBe(true);

      const analysis = analyzeAgentGraph(tpl.agentGraph);
      expect(analysis.cyclicSccs.length).toBeGreaterThanOrEqual(1);
      expect(analysis.warnings.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("seeds 3 projects on first load and supports resetDemoData", async () => {
    const db = createTestDb(`test-db-${crypto.randomUUID()}`);
    await ensureSeededDemoData(db);

    const seeded = await db.projects.toArray();
    expect(seeded.map((p) => p.name).sort()).toEqual([
      "Customer dispute triage",
      "HR policy assistant",
      "Sales lead qualifier",
    ]);

    const extra = await createProjectFromTemplate(
      {
        templateId: "customer-dispute-triage",
        name: "Temp Extra Project",
        initialPrompt: "Triage refunds over $100",
      },
      db
    );
    expect(await db.projects.count()).toBe(4);
    expect(await db.messages.where("projectId").equals(extra.id).count()).toBe(1);

    await resetDemoData(db);
    expect(await db.projects.count()).toBe(3);

    await db.delete();
  });
});
