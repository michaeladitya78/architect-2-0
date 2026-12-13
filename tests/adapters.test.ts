import { describe, expect, it, vi } from "vitest";
import { createTestDb } from "@/lib/db";
import { logHarnessTransition } from "@/lib/harness/run-logger";
import { getModelAdapter } from "@/lib/models/registry";

describe("Model Adapters (T08-T10 + S2)", () => {
  it("streams deterministic story (G->S->T->R->V) with identical output twice", async () => {
    const adapter = getModelAdapter("mock");

    const collect = async (prompt: string) => {
      let text = "";
      const stages: string[] = [];
      let totalTokens = 0;

      for await (const chunk of adapter.streamGenerate({
        modelId: "mock-architect-1",
        messages: [{ role: "user", content: prompt }],
        chunkDelayMs: 0,
      })) {
        if (chunk.type === "stage") stages.push(chunk.code);
        if (chunk.type === "text") text += chunk.delta;
        if (chunk.type === "usage") {
          totalTokens += chunk.promptTokens + chunk.completionTokens;
        }
      }
      return { text, stages, totalTokens };
    };

    const run1 = await collect("Build a dispute triage bot");
    const run2 = await collect("Build a dispute triage bot");

    expect(run1.stages).toEqual(["G", "S", "T", "R", "V"]);
    expect(run1.text).toBe(run2.text);
    expect(run1.totalTokens).toBe(run2.totalTokens);
    expect(run1.text).toContain("TS2322");
    expect(run1.text).toContain("Self-repair applied");
  });

  it("aborts cleanly on signal and emits retryable 429 on demand", async () => {
    const adapter = getModelAdapter("mock");
    const controller = new AbortController();
    let chunks = 0;

    for await (const chunk of adapter.streamGenerate({
      modelId: "mock-architect-1",
      messages: [{ role: "user", content: "Abort test" }],
      signal: controller.signal,
      chunkDelayMs: 5,
    })) {
      chunks += 1;
      if (chunk.type === "text") {
        controller.abort();
      }
    }
    expect(chunks).toBeLessThan(10);

    const errEvents: Array<{ code: string; retryable: boolean }> = [];
    for await (const chunk of adapter.streamGenerate({
      modelId: "mock-architect-1",
      messages: [{ role: "user", content: "429 test" }],
      simulate429: true,
    })) {
      if (chunk.type === "error") {
        errEvents.push({ code: chunk.code, retryable: chunk.retryable });
      }
    }
    expect(errEvents).toEqual([{ code: "rate_limited", retryable: true }]);
  });

  it("logs harness state transitions to IndexedDB", async () => {
    const db = createTestDb(`test-runlog-${crypto.randomUUID()}`);
    await logHarnessTransition(
      {
        projectId: "p-1",
        runId: "r-1",
        fromCode: "T",
        toCode: "R",
        tokens: 305,
        durationMs: 120,
        modelId: "mock-architect-1",
        provider: "mock",
        errorSignature: "TS2322",
      },
      db
    );
    const transitions = await db.repairTransitions.toArray();
    expect(transitions).toHaveLength(1);
    expect(transitions[0]?.fromState).toBe("type_err");
    expect(transitions[0]?.toState).toBe("edit");
    expect(await db.telemetryEvents.count()).toBe(1);
    await db.delete();
  });

  it("probes Ollama /api/tags and handles offline errors gracefully", async () => {
    const adapter = getModelAdapter("ollama");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ models: [{ name: "qwen2.5-coder:7b" }] }),
          { status: 200 }
        )
      )
      .mockRejectedValueOnce(new Error("ECONNREFUSED"));

    const okResult = await adapter.testConnection({});
    expect(okResult.ok).toBe(true);
    expect(okResult.models).toEqual(["qwen2.5-coder:7b"]);

    const failResult = await adapter.testConnection({});
    expect(failResult.ok).toBe(false);
    expect(failResult.detail).toContain("unreachable");

    fetchSpy.mockRestore();
  });
});
