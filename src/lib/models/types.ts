import type {
  ChatTurnMessage,
  ModelCapabilities,
  ModelConnectionResult,
  ModelProviderId,
  ModelStreamChunk,
} from "@/types/models";

export interface ModelAdapterRequest {
  modelId: string;
  messages: ChatTurnMessage[];
  apiKey?: string;
  baseUrl?: string;
  signal?: AbortSignal;
  simulate429?: boolean;
  storyMode?: "full_story" | "questions" | "plan" | "build";
  chunkDelayMs?: number;
}

export interface ModelAdapter {
  provider: ModelProviderId;
  displayName: string;
  capabilities: ModelCapabilities;
  testConnection(params: {
    apiKey?: string;
    baseUrl?: string;
    modelId?: string;
  }): Promise<ModelConnectionResult>;
  streamGenerate(
    request: ModelAdapterRequest
  ): AsyncGenerator<ModelStreamChunk, void, unknown>;
}
