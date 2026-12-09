import { describe, expect, it } from "vitest";
import {
  createTestDb,
  defaultModelLimitsSeed,
  ensureSeededDemoData,
} from "@/lib/db";
import {
  consumeFromBucket,
  getBudgetThreshold,
  selectFailoverTarget,
  simulateRateLimitSpike,
} from "@/lib/router/token-bucket";

describe("Token Bucket & Failover Router", () => {
  it("tracks 50%, 80%, and 100% consumption thresholds", () => {
    const seed = defaultModelLimitsSeed("2026-01-01T00:00:00.000Z")[0]!;
    const now = Date.parse("2026-01-01T00:00:00.000Z");

    const half = consumeFromBucket(seed, 60000, now);
    expect(half.allowed).toBe(true);
    expect(half.usedPercent).toBe(50);
    expect(half.threshold).toBe("50");

    const high = consumeFromBucket(half.updated, 40000, now);
    expect(high.allowed).toBe(true);
    expect(high.usedPercent).toBe(83);
    expect(high.threshold).toBe("80");

    const over = consumeFromBucket(high.updated, 30000, now);
    expect(over.allowed).toBe(false);
    expect(over.threshold).toBe("100");
    expect(getBudgetThreshold(100)).toBe("100");
  });

  it("simulates a rate-limit spike and fails over cleanly", async () => {
    const db = createTestDb(`test-bucket-${crypto.randomUUID()}`);
    await ensureSeededDemoData(db);

    const limits = await db.modelLimits.orderBy("priority").toArray();
    const target = limits[1]!; // Ollama
    const next = selectFailoverTarget(limits, target.id);
    expect(next).toBeDefined();

    const { depleted, failover } = await simulateRateLimitSpike(db, target.id);
    expect(depleted?.bucketTokensRemaining).toBe(0);
    expect(failover?.id).not.toBe(target.id);

    const logs = await db.routerLogs.toArray();
    expect(logs.some((l) => l.status === "rate_limited")).toBe(true);
    expect(logs.some((l) => l.status === "fallback")).toBe(true);

    await db.delete();
  });
});
