import type { ArchitectDatabase } from "@/lib/db";
import type { ModelLimitConfig, RouterLogEntry } from "@/types/models";

export type BudgetThreshold = "ok" | "50" | "80" | "100";

export function refillBucket(
  config: ModelLimitConfig,
  nowMs = Date.now()
): ModelLimitConfig {
  const lastMs = Date.parse(config.lastRefillAt);
  if (Number.isNaN(lastMs) || nowMs <= lastMs) {
    return config;
  }
  const elapsedMinutes = (nowMs - lastMs) / 60_000;
  const nextTokens = Math.min(
    config.tpmLimit,
    config.bucketTokensRemaining + elapsedMinutes * config.tpmLimit
  );
  const nextRequests = Math.min(
    config.rpmLimit,
    config.bucketRequestsRemaining + elapsedMinutes * config.rpmLimit
  );

  return {
    ...config,
    bucketTokensRemaining: Math.round(nextTokens),
    bucketRequestsRemaining: Math.round(nextRequests),
    lastRefillAt: new Date(nowMs).toISOString(),
  };
}

export function getBucketUsedPercent(config: ModelLimitConfig): number {
  if (config.tpmLimit <= 0) return 100;
  const used = Math.max(0, config.tpmLimit - config.bucketTokensRemaining);
  return Math.min(100, Math.round((used / config.tpmLimit) * 100));
}

export function getBudgetThreshold(usedPercent: number): BudgetThreshold {
  if (usedPercent >= 100) return "100";
  if (usedPercent >= 80) return "80";
  if (usedPercent >= 50) return "50";
  return "ok";
}

export function consumeFromBucket(
  config: ModelLimitConfig,
  tokens: number,
  nowMs = Date.now()
): {
  allowed: boolean;
  updated: ModelLimitConfig;
  usedPercent: number;
  threshold: BudgetThreshold;
} {
  const refilled = refillBucket(config, nowMs);
  if (
    refilled.bucketRequestsRemaining < 1 ||
    refilled.bucketTokensRemaining < tokens
  ) {
    const depleted: ModelLimitConfig = {
      ...refilled,
      bucketTokensRemaining: 0,
      bucketRequestsRemaining: 0,
    };
    return {
      allowed: false,
      updated: depleted,
      usedPercent: 100,
      threshold: "100",
    };
  }

  const updated: ModelLimitConfig = {
    ...refilled,
    bucketTokensRemaining: Math.max(0, refilled.bucketTokensRemaining - tokens),
    bucketRequestsRemaining: Math.max(0, refilled.bucketRequestsRemaining - 1),
  };
  const usedPercent = getBucketUsedPercent(updated);
  return {
    allowed: true,
    updated,
    usedPercent,
    threshold: getBudgetThreshold(usedPercent),
  };
}

export function selectFailoverTarget(
  configs: ModelLimitConfig[],
  excludeId: string
): ModelLimitConfig | undefined {
  const sorted = [...configs]
    .filter((c) => c.enabled && c.id !== excludeId)
    .sort((a, b) => a.priority - b.priority);

  const nonMockAvailable = sorted.find(
    (c) =>
      c.provider !== "mock" &&
      c.bucketTokensRemaining > 0 &&
      c.bucketRequestsRemaining > 0
  );
  if (nonMockAvailable) return nonMockAvailable;

  return (
    sorted.find((c) => c.provider === "mock") ??
    configs.find((c) => c.provider === "mock")
  );
}

export async function simulateRateLimitSpike(
  db: ArchitectDatabase,
  targetId: string
): Promise<{
  depleted: ModelLimitConfig | undefined;
  failover: ModelLimitConfig | undefined;
}> {
  const all = await db.modelLimits.toArray();
  const target = all.find((c) => c.id === targetId) ?? all[0];
  if (!target) return { depleted: undefined, failover: undefined };

  const now = new Date().toISOString();
  const depleted: ModelLimitConfig = {
    ...target,
    bucketTokensRemaining: 0,
    bucketRequestsRemaining: 0,
    lastRefillAt: now,
  };
  await db.modelLimits.put(depleted);

  const failover = selectFailoverTarget(all, target.id);
  const logs: RouterLogEntry[] = [
    {
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: now,
      provider: target.provider,
      modelId: target.modelId,
      status: "rate_limited",
      latencyMs: 310,
      tokensUsed: target.tpmLimit,
      message: `Simulated 429 rate-limit spike on ${target.displayName} (bucket depleted).`,
    },
  ];

  if (failover) {
    logs.push({
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date(Date.now() + 5).toISOString(),
      provider: failover.provider,
      modelId: failover.modelId,
      status: "fallback",
      latencyMs: 24,
      tokensUsed: 0,
      message: `Automatically failed over to ${failover.displayName} (priority #${failover.priority}).`,
    });
  }

  await db.routerLogs.bulkPut(logs);
  return { depleted, failover };
}
