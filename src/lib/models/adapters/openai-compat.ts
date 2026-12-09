import type { ModelAdapter, ModelAdapterRequest } from "@/lib/models/types";
import type { ModelConnectionResult, ModelStreamChunk } from "@/types/models";

const DEFAULT_OPENAI_URL = "https://api.openai.com/v1";

export const openAICompatAdapter: ModelAdapter = {
  provider: "openai-compat",
  displayName: "OpenAI-Compatible",
  capabilities: {
    streaming: true,
    toolCalling: true,
    jsonMode: true,
    maxContextTokens: 128000,
  },

  async testConnection({ apiKey, baseUrl }): Promise<ModelConnectionResult> {
    const endpoint = (baseUrl || DEFAULT_OPENAI_URL).replace(/\/$/, "");
    const started = performance.now();
    try {
      const headers: Record<string, string> = {};
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

      const response = await fetch(`${endpoint}/models`, {
        headers,
        signal: AbortSignal.timeout(4000),
      });
      const latencyMs = Math.round(performance.now() - started);
      if (!response.ok) {
        return {
          ok: false,
          latencyMs,
          models: [],
          detail: `Endpoint returned HTTP ${response.status}. Check API key or CORS.`,
        };
      }
      const data = (await response.json()) as {
        data?: Array<{ id?: string }>;
      };
      const models = (data.data ?? [])
        .map((m) => m.id)
        .filter((id): id is string => Boolean(id))
        .slice(0, 12);
      return {
        ok: true,
        latencyMs,
        models,
        detail: `Connected (${models.length} models listed).`,
      };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - started),
        models: [],
        detail:
          error instanceof Error ? error.message : "Failed to reach endpoint.",
      };
    }
  },

  async *streamGenerate(
    request: ModelAdapterRequest
  ): AsyncGenerator<ModelStreamChunk, void, unknown> {
    const endpoint = (request.baseUrl || DEFAULT_OPENAI_URL).replace(/\/$/, "");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (request.apiKey) headers.Authorization = `Bearer ${request.apiKey}`;

    const response = await fetch(`${endpoint}/chat/completions`, {
      method: "POST",
      headers,
      signal: request.signal,
      body: JSON.stringify({
        model: request.modelId,
        messages: request.messages,
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI-compatible error (${response.status})`);
    }
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const content = json.choices?.[0]?.message?.content ?? "";
    if (content) yield { type: "text", delta: content };
    yield {
      type: "usage",
      promptTokens: json.usage?.prompt_tokens ?? 100,
      completionTokens: json.usage?.completion_tokens ?? 100,
    };
    yield { type: "done" };
  },
};
