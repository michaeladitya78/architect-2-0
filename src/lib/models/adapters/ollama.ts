import { z } from "zod";
import type { ModelAdapter, ModelAdapterRequest } from "@/lib/models/types";
import type { ModelConnectionResult, ModelStreamChunk } from "@/types/models";

const OllamaTagsSchema = z.object({
  models: z
    .array(
      z.object({
        name: z.string(),
      })
    )
    .default([]),
});

export const DEFAULT_OLLAMA_URL = "http://localhost:11434";

export const ollamaAdapter: ModelAdapter = {
  provider: "ollama",
  displayName: "Local · Ollama",
  capabilities: {
    streaming: true,
    toolCalling: true,
    jsonMode: true,
    maxContextTokens: 32768,
  },

  async testConnection({ baseUrl }): Promise<ModelConnectionResult> {
    const endpoint = (baseUrl || DEFAULT_OLLAMA_URL).replace(/\/$/, "");
    const started = performance.now();
    try {
      const response = await fetch(`${endpoint}/api/tags`, {
        signal: AbortSignal.timeout(2000),
      });
      const latencyMs = Math.round(performance.now() - started);
      if (!response.ok) {
        return {
          ok: false,
          latencyMs,
          models: [],
          detail: `Ollama responded with HTTP ${response.status}.`,
        };
      }
      const parsed = OllamaTagsSchema.safeParse(await response.json());
      if (!parsed.success) {
        return {
          ok: false,
          latencyMs,
          models: [],
          detail: "Unexpected response shape from Ollama /api/tags.",
        };
      }
      const models = parsed.data.models.map((m) => m.name);
      return {
        ok: true,
        latencyMs,
        models,
        detail:
          models.length > 0
            ? `Found ${models.length} local model(s).`
            : "Ollama is running, but no models are pulled yet.",
      };
    } catch (error) {
      const latencyMs = Math.round(performance.now() - started);
      const message =
        error instanceof Error ? error.message : "Connection refused";
      return {
        ok: false,
        latencyMs,
        models: [],
        detail: `Ollama unreachable at ${endpoint} (${message}).`,
      };
    }
  },

  async *streamGenerate(
    request: ModelAdapterRequest
  ): AsyncGenerator<ModelStreamChunk, void, unknown> {
    const endpoint = (request.baseUrl || DEFAULT_OLLAMA_URL).replace(/\/$/, "");
    const response = await fetch(`${endpoint}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: request.signal,
      body: JSON.stringify({
        model: request.modelId,
        messages: request.messages,
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama error (${response.status})`);
    }
    const json = (await response.json()) as {
      message?: { content?: string };
      prompt_eval_count?: number;
      eval_count?: number;
    };
    const text = json.message?.content ?? "";
    if (text) {
      yield { type: "text", delta: text };
    }
    yield {
      type: "usage",
      promptTokens: json.prompt_eval_count ?? 120,
      completionTokens: json.eval_count ?? Math.ceil(text.length / 4),
    };
    yield { type: "done" };
  },
};
