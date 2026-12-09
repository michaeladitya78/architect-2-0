import { describe, expect, it } from "vitest";
import {
  createProjectFromTemplate,
  createTestDb,
  ensureSeededDemoData,
} from "@/lib/db";
import { APP_TEMPLATES } from "@/lib/templates";
import { AgentGraphSchema, PlanSpecSchema } from "@/types/project";

describe("B5 Templates & Dexie Database", () => {
  it("ships 6 valid templates with plans, graphs, files, and sample questions", () => {
    expect(APP_TEMPLATES).toHaveLength(6);

    for (const tpl of APP_TEMPLATES) {
      expect(() => PlanSpecSchema.parse(tpl.plan)).not.toThrow();
      expect(() => AgentGraphSchema.parse(tpl.agentGraph)).not.toThrow();
      expect(tpl.files.length).toBeGreaterThanOrEqual(3);
      expect(tpl.sampleQuestions.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("seeds default preferences/limits and creates a project from template", async () => {
    const db = createTestDb(`test-db-${crypto.randomUUID()}`);
    await ensureSeededDemoData(db);

    const prefs = await db.preferences.get("default");
    expect(prefs?.activeProvider).toBe("mock");
    expect(await db.modelLimits.count()).toBe(5);

    const project = await createProjectFromTemplate(
      {
        templateId: "customer-dispute-triage",
        initialPrompt: "Triage refunds over $100",
      },
      db
    );

    const storedProject = await db.projects.get(project.id);
    expect(storedProject?.name).toBe("Customer Dispute Triage");
    expect(storedProject?.status).toBe("live");

    const files = await db.projectFiles
      .where("projectId")
      .equals(project.id)
      .toArray();
    expect(files).toHaveLength(3);

    const messages = await db.messages
      .where("projectId")
      .equals(project.id)
      .toArray();
    expect(messages).toHaveLength(1);
    expect(messages[0]?.content).toBe("Triage refunds over $100");

    await db.delete();
  });
});
