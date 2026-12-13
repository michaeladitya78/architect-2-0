import { describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/lib/db";
import { getProjectRepo, IndexedDbRepo, SupabaseRepo } from "@/lib/db/repo";

describe("ProjectRepo (T06 + S1)", () => {
  it("supports full CRUD, versions, messages, files, and archive in IndexedDbRepo", async () => {
    const db = createTestDb(`test-repo-${crypto.randomUUID()}`);
    const repo = new IndexedDbRepo(db, { seedDefaults: false });

    const created = await repo.create({
      name: "My Support Bot",
      description: "Handles refunds",
      scope: "agentic_app",
      initialPrompt: "Build a refund bot",
    });

    expect(created.name).toBe("My Support Bot");
    expect((await repo.list()).map((p) => p.id)).toContain(created.id);

    const renamed = await repo.update(created.id, {
      name: "Support Triage v2",
      archived: true,
    });
    expect(renamed.name).toBe("Support Triage v2");
    expect(await repo.list()).toHaveLength(0);
    expect(await repo.list({ includeArchived: true })).toHaveLength(1);

    await repo.saveFiles(created.id, [
      {
        id: "f1",
        projectId: created.id,
        path: "index.html",
        content: "<h1>Hello</h1>",
        language: "html",
        editedByUser: false,
        updatedAt: new Date().toISOString(),
      },
    ]);
    expect(await repo.listFiles(created.id)).toHaveLength(1);

    await repo.saveVersion(created.id, {
      label: "v1",
      commitMessage: "feat: initial",
      tokenCost: 120,
      files: await repo.listFiles(created.id),
    });
    expect(await repo.listVersions(created.id)).toHaveLength(1);

    await repo.addMessage(created.id, {
      role: "assistant",
      kind: "text",
      content: "Plan ready.",
    });
    expect(await repo.listMessages(created.id)).toHaveLength(2);

    await repo.delete(created.id);
    expect(await repo.get(created.id)).toBeNull();
    expect(await repo.listFiles(created.id)).toHaveLength(0);
    expect(await repo.listVersions(created.id)).toHaveLength(0);
    expect(await repo.listMessages(created.id)).toHaveLength(0);

    await db.delete();
  });

  it("auto-seeds 3 projects on first list() when seedDefaults is true", async () => {
    const db = createTestDb(`test-repo-seed-${crypto.randomUUID()}`);
    const repo = new IndexedDbRepo(db);
    const list = await repo.list();
    expect(list).toHaveLength(3);
    expect(list.map((p) => p.name).sort()).toEqual([
      "Customer dispute triage",
      "HR policy assistant",
      "Sales lead qualifier",
    ]);
    await db.delete();
  });

  it("selects IndexedDbRepo in demo mode and SupabaseRepo when configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    expect(getProjectRepo()).toBeInstanceOf(IndexedDbRepo);

    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://demo.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    expect(getProjectRepo()).toBeInstanceOf(SupabaseRepo);
    expect(getProjectRepo(true)).toBeInstanceOf(IndexedDbRepo);

    vi.unstubAllEnvs();
  });
});
