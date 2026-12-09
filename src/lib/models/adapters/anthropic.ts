import type { ModelAdapter, ModelAdapterRequest } from "@/lib/models/types";
import type { ModelConnectionResult, ModelStreamChunk } from "@/types/models";

const ANTHROPIC_API = "https://api.anthropic.com/v1/messages";

export const anthropicAdapter: ModelAdapter = {
  provider: "anthropic",
  displayName: "Anthropic Claude",
  capabilities: {
    streaming: true,
    toolCalling: true,
    jsonMode: false,
    maxContextTokens: 200000,
  },

  async testConnection({ apiKey }): Promise<ModelConnectionResult> {
    if (!apiKey) {
      return {
        ok: false,
        latencyMs: 0,
        models: [],
        detail: "Add an Anthropic API key in the Encrypted Vault first.",
      };
    }
    const started = performance.now();
    try {
      const response = await fetch("https://api.anthropic.com/v1/models", {
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        signal: AbortSignal.timeout(4000),
      });
      const latencyMs = Math.round(performance.now() - started);
      if (!response.ok) {
        return {
          ok: false,
          latencyMs,
          models: [],
          detail: `Anthropic returned HTTP ${response.status}.`,
        };
      }
      return {
        ok: true,
        latencyMs,
        models: ["claude-sonnet-4-5", "claude-haiku-4-5"],
        detail: "Anthropic API key verified directly from browser.",
      };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - started),
        models: [],
        detail:
          error instanceof Error ? error.message : "Failed to reach Anthropic.",
      };
    }
  },

  async *streamGenerate(
    request: ModelAdapterRequest
  ): AsyncGenerator<ModelStreamChunk, void, unknown> {
    if (!request.apiKey) {
      throw new Error("Anthropic API key is locked or missing.");
    }
    const systemPrompt = request.messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n");
    const nonSystem = request.messages.filter((m) => m.role !== "system");

    const response = await fetch(ANTHROPIC_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": request.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      signal: request.signal,
      body: JSON.stringify({
        model: request.modelId || "claude-sonnet-4-5",
        max_tokens: 1024,
        ...(systemPrompt ? { system: systemPrompt } : {}),
        messages: nonSystem.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic error (${response.status})`);
    }
    const data = (await response.json()) as {
      content?: Array<{ text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const text = data.content?.map((c) => c.text ?? "").join("") ?? "";
    if (text) yield { type: "text", delta: text };
    yield {
      type: "usage",
      promptTokens: data.usage?.input_tokens ?? 100,
      completionTokens: data.usage?.output_tokens ?? 100,
    };
    yield { type: "done" };
  },
};
