import type { ModelAdapter, ModelAdapterRequest } from "@/lib/models/types";
import type { ModelConnectionResult, ModelStreamChunk } from "@/types/models";

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

export const geminiAdapter: ModelAdapter = {
  provider: "gemini",
  displayName: "Google Gemini",
  capabilities: {
    streaming: true,
    toolCalling: true,
    jsonMode: true,
    maxContextTokens: 1000000,
  },

  async testConnection({ apiKey }): Promise<ModelConnectionResult> {
    if (!apiKey) {
      return {
        ok: false,
        latencyMs: 0,
        models: [],
        detail: "Add a Gemini API key in the Encrypted Vault first.",
      };
    }
    const started = performance.now();
    try {
      const response = await fetch(
        `${GEMINI_BASE}/models?key=${encodeURIComponent(apiKey)}`,
        { signal: AbortSignal.timeout(4000) }
      );
      const latencyMs = Math.round(performance.now() - started);
      if (!response.ok) {
        return {
          ok: false,
          latencyMs,
          models: [],
          detail: `Gemini API returned HTTP ${response.status}.`,
        };
      }
      const data = (await response.json()) as {
        models?: Array<{ name?: string }>;
      };
      const models = (data.models ?? [])
        .map((m) => m.name?.replace(/^models\//, ""))
        .filter((name): name is string => Boolean(name))
        .slice(0, 10);
      return {
        ok: true,
        latencyMs,
        models,
        detail: `Gemini API verified (${models.length} models).`,
      };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - started),
        models: [],
        detail:
          error instanceof Error ? error.message : "Failed to reach Gemini.",
      };
    }
  },

  async *streamGenerate(
    request: ModelAdapterRequest
  ): AsyncGenerator<ModelStreamChunk, void, unknown> {
    if (!request.apiKey) {
      throw new Error("Gemini API key is locked or missing.");
    }
    const model = request.modelId || "gemini-2.5-flash";
    const response = await fetch(
      `${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(request.apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: request.signal,
        body: JSON.stringify({
          contents: request.messages.map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          })),
        }),
      }
    );
    if (!response.ok) {
      throw new Error(`Gemini error (${response.status})`);
    }
    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };
    const text =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ??
      "";
    if (text) yield { type: "text", delta: text };
    yield {
      type: "usage",
      promptTokens: data.usageMetadata?.promptTokenCount ?? 100,
      completionTokens: data.usageMetadata?.candidatesTokenCount ?? 100,
    };
    yield { type: "done" };
  },
};
