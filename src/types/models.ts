import { z } from "zod";

export const ModelProviderIdSchema = z.enum([
  "mock",
  "ollama",
  "openai-compat",
  "gemini",
  "anthropic",
]);
export type ModelProviderId = z.infer<typeof ModelProviderIdSchema>;

export const VaultProviderIdSchema = z.enum([
  "openai",
  "anthropic",
  "gemini",
  "openrouter",
]);
export type VaultProviderId = z.infer<typeof VaultProviderIdSchema>;

export const VaultSecretRecordSchema = z.object({
  id: z.string(),
  provider: VaultProviderIdSchema,
  label: z.string(),
  baseUrl: z.string().optional(),
  encryptedBase64: z.string(),
  ivBase64: z.string(),
  saltBase64: z.string(),
  keyHint: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type VaultSecretRecord = z.infer<typeof VaultSecretRecordSchema>;

export const ModelLimitConfigSchema = z.object({
  id: z.string(),
  provider: ModelProviderIdSchema,
  modelId: z.string(),
  displayName: z.string(),
  tpmLimit: z.number().int().min(1000).max(500000),
  rpmLimit: z.number().int().min(1).max(1000),
  sessionTokenCap: z.number().int().min(5000).max(1000000),
  maxIterations: z.number().int().min(1).max(25),
  priority: z.number().int().min(1),
  enabled: z.boolean(),
  bucketTokensRemaining: z.number().nonnegative(),
  bucketRequestsRemaining: z.number().nonnegative(),
  lastRefillAt: z.string(),
});
export type ModelLimitConfig = z.infer<typeof ModelLimitConfigSchema>;

export const RouterLogEntrySchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  provider: ModelProviderIdSchema,
  modelId: z.string(),
  status: z.enum(["ok", "rate_limited", "fallback", "error"]),
  latencyMs: z.number().int().nonnegative(),
  tokensUsed: z.number().int().nonnegative(),
  message: z.string(),
});
export type RouterLogEntry = z.infer<typeof RouterLogEntrySchema>;

export interface ModelCapabilities {
  streaming: boolean;
  toolCalling: boolean;
  jsonMode: boolean;
  maxContextTokens: number;
}

export interface ChatTurnMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type HarnessStageCode = "G" | "S" | "T" | "R" | "V" | "capped";

export type ModelStreamChunk =
  | { type: "text"; delta: string }
  | {
      type: "stage";
      code: HarnessStageCode;
      label: string;
      repairNote?: string;
    }
  | { type: "usage"; promptTokens: number; completionTokens: number }
  | { type: "error"; code: string; message: string; retryable: boolean }
  | { type: "done" };

export interface ModelConnectionResult {
  ok: boolean;
  latencyMs: number;
  models: string[];
  detail: string;
}
