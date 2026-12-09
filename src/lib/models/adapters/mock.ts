import type { ModelAdapter, ModelAdapterRequest } from "@/lib/models/types";
import type { ModelConnectionResult, ModelStreamChunk } from "@/types/models";

export const mockAdapter: ModelAdapter = {
  provider: "mock",
  displayName: "Demo AI (Built-in Mock)",
  capabilities: {
    streaming: true,
    toolCalling: true,
    jsonMode: true,
    maxContextTokens: 128000,
  },

  async testConnection(): Promise<ModelConnectionResult> {
    return {
      ok: true,
      latencyMs: 18,
      models: ["mock-architect-1", "mock-architect-fast"],
      detail: "Built-in simulated model ready (no API key required).",
    };
  },

  async *streamGenerate(
    request: ModelAdapterRequest
  ): AsyncGenerator<ModelStreamChunk, void, unknown> {
    const lastUser =
      [...request.messages].reverse().find((m) => m.role === "user")?.content ??
      "Build an agentic application";
    const reply = `Demo AI plan for "${lastUser.slice(0, 80)}":\n1. Designing agent roles and tool guardrails.\n2. Generating interactive preview screen.\n3. Running local verification checks.`;
    const words = reply.split(" ");

    for (let i = 0; i < words.length; i++) {
      if (request.signal?.aborted) break;
      await new Promise((resolve) => setTimeout(resolve, 18));
      yield { type: "text", delta: (i === 0 ? "" : " ") + words[i] };
    }

    yield {
      type: "usage",
      promptTokens: Math.max(40, Math.ceil(lastUser.length / 4)),
      completionTokens: words.length * 2,
    };
    yield { type: "done" };
  },
};
