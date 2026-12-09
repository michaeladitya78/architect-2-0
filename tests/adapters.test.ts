import { describe, expect, it, vi } from "vitest";
import { getModelAdapter } from "@/lib/models/registry";

describe("Model Adapters", () => {
  it("streams response and usage chunks from MockAdapter", async () => {
    const adapter = getModelAdapter("mock");
    let text = "";
    let usageSeen = false;

    for await (const chunk of adapter.streamGenerate({
      modelId: "mock-architect-1",
      messages: [{ role: "user", content: "Create an incident bot" }],
    })) {
      if (chunk.type === "text") text += chunk.delta;
      if (chunk.type === "usage") usageSeen = true;
    }

    expect(text).toContain("Demo AI plan");
    expect(usageSeen).toBe(true);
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
