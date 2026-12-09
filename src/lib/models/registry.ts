import { anthropicAdapter } from "@/lib/models/adapters/anthropic";
import { geminiAdapter } from "@/lib/models/adapters/gemini";
import { mockAdapter } from "@/lib/models/adapters/mock";
import { ollamaAdapter } from "@/lib/models/adapters/ollama";
import { openAICompatAdapter } from "@/lib/models/adapters/openai-compat";
import type { ModelAdapter } from "@/lib/models/types";
import type { ModelProviderId } from "@/types/models";

const ADAPTERS: Record<ModelProviderId, ModelAdapter> = {
  mock: mockAdapter,
  ollama: ollamaAdapter,
  "openai-compat": openAICompatAdapter,
  gemini: geminiAdapter,
  anthropic: anthropicAdapter,
};

export function getModelAdapter(provider: ModelProviderId): ModelAdapter {
  return ADAPTERS[provider] ?? mockAdapter;
}

export function listModelAdapters(): ModelAdapter[] {
  return Object.values(ADAPTERS);
}
