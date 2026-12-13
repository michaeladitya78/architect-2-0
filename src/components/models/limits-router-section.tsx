"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Flame,
  Gauge,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SimulatedBadge } from "@/components/common/state-view";
import {
  defaultModelLimitsSeed,
  ensureSeededDemoData,
  getDb,
} from "@/lib/db";
import {
  solveChanceConstrainedRouting,
  type BoundMode,
  type RouterCandidateModel,
  type RouterTaskSpec,
} from "@/lib/router/chance-router";
import {
  getBucketUsedPercent,
  getBudgetThreshold,
  simulateRateLimitSpike,
} from "@/lib/router/token-bucket";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { cn } from "@/lib/utils";
import type {
  ModelLimitConfig,
  ModelProviderId,
  RouterLogEntry,
} from "@/types/models";

const MODEL_SCORING_TABLE: Record<
  ModelProviderId,
  { quality: number; latency: number; costPer1kTokens: number }
> = {
  mock: { quality: 0.82, latency: 0.08, costPer1kTokens: 0 },
  ollama: { quality: 0.84, latency: 0.3, costPer1kTokens: 0 },
  gemini: { quality: 0.91, latency: 0.34, costPer1kTokens: 0.0005 },
  anthropic: { quality: 0.96, latency: 0.42, costPer1kTokens: 0.003 },
  "openai-compat": { quality: 0.9, latency: 0.32, costPer1kTokens: 0.0015 },
};

const SAMPLE_BUILD_TASKS: RouterTaskSpec[] = [
  { id: "plan", name: "Plan architecture", meanTokens: 1200, varianceTokens: 90_000 },
  { id: "edit", name: "Generate app files", meanTokens: 2800, varianceTokens: 320_000 },
  { id: "verify", name: "Verify runtime & DOM", meanTokens: 900, varianceTokens: 45_000 },
  { id: "repair", name: "Self-repair pass", meanTokens: 1100, varianceTokens: 80_000 },
];

export function LimitsRouterSection() {
  const activeProvider = useWorkspaceUIStore((s) => s.activeProvider);
  const activeModelId = useWorkspaceUIStore((s) => s.activeModelId);
  const setActiveModel = useWorkspaceUIStore((s) => s.setActiveModel);
  const [configs, setConfigs] = useState<ModelLimitConfig[]>([]);
  const [logs, setLogs] = useState<RouterLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [boundMode, setBoundMode] = useState<BoundMode>("cantelli");
  const [zeroCostOnly, setZeroCostOnly] = useState(true);
  const epsilon = 0.05;

  const fetchLimitsAndLogs = useCallback(async () => {
    await ensureSeededDemoData();
    const db = getDb();
    const [limitRows, logRows] = await Promise.all([
      db.modelLimits.orderBy("priority").toArray(),
      db.routerLogs.orderBy("timestamp").reverse().limit(15).toArray(),
    ]);
    return { limitRows, logRows };
  }, []);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const { limitRows, logRows } = await fetchLimitsAndLogs();
      setConfigs(limitRows);
      setLogs(logRows);
    } finally {
      setLoading(false);
    }
  }, [fetchLimitsAndLogs]);

  useEffect(() => {
    let cancelled = false;
    void fetchLimitsAndLogs()
      .then(({ limitRows, logRows }) => {
        if (cancelled) return;
        setConfigs(limitRows);
        setLogs(logRows);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchLimitsAndLogs]);

  const updateConfig = async (
    id: string,
    patch: Partial<ModelLimitConfig>
  ) => {
    const target = configs.find((c) => c.id === id);
    if (!target) return;
    const next: ModelLimitConfig = { ...target, ...patch };
    setConfigs((prev) => prev.map((c) => (c.id === id ? next : c)));
    await getDb().modelLimits.put(next);
  };

  const movePriority = async (index: number, delta: -1 | 1) => {
    const swapIndex = index + delta;
    if (swapIndex < 0 || swapIndex >= configs.length) return;
    const copy = [...configs];
    const current = copy[index];
    const neighbor = copy[swapIndex];
    if (!current || !neighbor) return;

    copy[index] = { ...neighbor, priority: index + 1 };
    copy[swapIndex] = { ...current, priority: swapIndex + 1 };
    setConfigs(copy);
    await getDb().modelLimits.bulkPut(copy);
    toast.success("Updated failover order.");
  };

  const handleSpike = async () => {
    const activeCfg =
      configs.find(
        (c) =>
          c.provider === activeProvider &&
          c.modelId === activeModelId &&
          c.bucketTokensRemaining > 0
      ) ??
      configs.find((c) => c.bucketTokensRemaining > 0) ??
      configs[0];
    if (!activeCfg) return;
    const { failover } = await simulateRateLimitSpike(getDb(), activeCfg.id);
    if (failover) {
      setActiveModel(failover.provider, failover.modelId);
      toast.warning(
        `Simulated rate-limit spike on ${activeCfg.displayName}`,
        {
          description: `Failed over to ${failover.displayName}.`,
        }
      );
    }
    await loadState();
  };

  const routerDecision = useMemo(() => {
    const candidates: RouterCandidateModel[] = configs.map((cfg) => {
      const profile = MODEL_SCORING_TABLE[cfg.provider];
      return {
        id: cfg.id,
        provider: cfg.provider,
        modelId: cfg.modelId,
        quality: profile.quality,
        latency: profile.latency,
        costPer1kTokens: profile.costPer1kTokens,
        bucketRemaining: cfg.bucketTokensRemaining,
        enabled: cfg.enabled,
      };
    });
    const result = solveChanceConstrainedRouting(SAMPLE_BUILD_TASKS, candidates, {
      epsilon,
      boundMode,
      zeroCostOnly,
    });
    const primaryTargetId = result.assignments["edit"] ?? result.assignments["plan"];
    const primaryCfg = configs.find((c) => c.id === primaryTargetId);
    return { result, primaryCfg };
  }, [boundMode, configs, zeroCostOnly]);

  const handleRefillAll = async () => {
    const fresh = defaultModelLimitsSeed();
    await getDb().modelLimits.bulkPut(fresh);
    await getDb().routerLogs.put({
      id: `log-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      provider: "mock",
      modelId: "mock-architect-1",
      status: "ok",
      latencyMs: 8,
      tokensUsed: 0,
      message: "Refilled all token & request buckets.",
    });
    await loadState();
    toast.success("All token buckets refilled.");
  };

  if (loading) {
    return (
      <div className="workshop-card p-6 text-xs text-muted-foreground">
        Loading token buckets and failover chain...
      </div>
    );
  }

  return (
    <section aria-labelledby="limits-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="limits-heading" className="text-lg font-semibold">
            Limits, Token Buckets &amp; Failover
          </h2>
          <p className="text-xs text-muted-foreground">
            Per-model TPM/RPM caps, 50%/80% budget markers, and automatic
            failover order.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleRefillAll()}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Refill buckets</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void handleSpike()}
            className="gap-1.5"
          >
            <Flame className="size-3.5 text-warn" aria-hidden="true" />
            <span>Simulate a rate-limit spike</span>
            <SimulatedBadge />
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {configs.map((cfg, index) => {
          const usedPct = getBucketUsedPercent(cfg);
          const threshold = getBudgetThreshold(usedPct);

          return (
            <Card key={cfg.id} className="workshop-card">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        #{cfg.priority}
                      </Badge>
                      <CardTitle className="text-sm">
                        {cfg.displayName}
                      </CardTitle>
                      {cfg.provider === activeProvider &&
                      cfg.modelId === activeModelId ? (
                        <Badge
                          variant="secondary"
                          className="text-[10px]"
                          data-testid={`active-model-${cfg.id}`}
                        >
                          Active
                        </Badge>
                      ) : null}
                    </div>
                    <CardDescription className="mt-0.5 font-mono text-[11px]">
                      {cfg.modelId}
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={`Move ${cfg.displayName} up in failover order`}
                      disabled={index === 0}
                      onClick={() => void movePriority(index, -1)}
                    >
                      <ArrowUp className="size-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={`Move ${cfg.displayName} down in failover order`}
                      disabled={index === configs.length - 1}
                      onClick={() => void movePriority(index, 1)}
                    >
                      <ArrowDown className="size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Bucket Gauge with 50% and 80% markers */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                      <Gauge className="size-3.5" aria-hidden="true" />
                      Bucket usage ({usedPct}%)
                    </span>
                    <span className="font-mono text-[11px] text-foreground">
                      {cfg.bucketTokensRemaining.toLocaleString()} /{" "}
                      {cfg.tpmLimit.toLocaleString()} tok
                    </span>
                  </div>
                  <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        "h-full transition-all",
                        threshold === "100"
                          ? "bg-destructive"
                          : threshold === "80"
                            ? "bg-warn"
                            : "bg-primary"
                      )}
                      style={{ width: `${Math.max(4, 100 - usedPct)}%` }}
                    />
                    <span
                      title="50% budget marker"
                      className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-foreground/30"
                    />
                    <span
                      title="80% budget marker"
                      className="absolute top-0 bottom-0 left-[80%] w-0.5 bg-warn"
                    />
                  </div>
                </div>

                {/* Sliders */}
                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <label className="space-y-1">
                    <span className="flex justify-between text-muted-foreground">
                      <span>Tokens / min</span>
                      <span className="font-mono text-foreground">
                        {cfg.tpmLimit.toLocaleString()}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={10000}
                      max={250000}
                      step={5000}
                      value={cfg.tpmLimit}
                      onChange={(e) =>
                        void updateConfig(cfg.id, {
                          tpmLimit: Number(e.target.value),
                          bucketTokensRemaining: Math.min(
                            cfg.bucketTokensRemaining,
                            Number(e.target.value)
                          ),
                        })
                      }
                      className="w-full accent-primary"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="flex justify-between text-muted-foreground">
                      <span>Requests / min</span>
                      <span className="font-mono text-foreground">
                        {cfg.rpmLimit}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={5}
                      max={120}
                      step={5}
                      value={cfg.rpmLimit}
                      onChange={(e) =>
                        void updateConfig(cfg.id, {
                          rpmLimit: Number(e.target.value),
                        })
                      }
                      className="w-full accent-primary"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="flex justify-between text-muted-foreground">
                      <span>Session cap</span>
                      <span className="font-mono text-foreground">
                        {cfg.sessionTokenCap.toLocaleString()}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={10000}
                      max={300000}
                      step={10000}
                      value={cfg.sessionTokenCap}
                      onChange={(e) =>
                        void updateConfig(cfg.id, {
                          sessionTokenCap: Number(e.target.value),
                        })
                      }
                      className="w-full accent-primary"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="flex justify-between text-muted-foreground">
                      <span>Max iterations</span>
                      <span className="font-mono text-foreground">
                        {cfg.maxIterations}
                      </span>
                    </span>
                    <input
                      type="range"
                      min={2}
                      max={20}
                      step={1}
                      value={cfg.maxIterations}
                      onChange={(e) =>
                        void updateConfig(cfg.id, {
                          maxIterations: Number(e.target.value),
                        })
                      }
                      className="w-full accent-primary"
                    />
                  </label>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Chance-Constrained Router Decision ("Why this model?") */}
      <Card className="workshop-card" data-testid="why-this-model-panel">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <Sparkles className="size-4 text-primary" aria-hidden="true" />
                Why this model?
              </CardTitle>
              <CardDescription className="text-xs">
                Live chance-constrained assignment across token buckets (epsilon ={" "}
                {epsilon.toFixed(2)}).
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="xs"
                variant={boundMode === "cantelli" ? "secondary" : "outline"}
                onClick={() => setBoundMode("cantelli")}
              >
                Cantelli (z={Math.sqrt((1 - epsilon) / epsilon).toFixed(4)})
              </Button>
              <Button
                type="button"
                size="xs"
                variant={boundMode === "gaussian" ? "secondary" : "outline"}
                onClick={() => setBoundMode("gaussian")}
              >
                Gaussian
              </Button>
              <Button
                type="button"
                size="xs"
                variant={zeroCostOnly ? "secondary" : "outline"}
                onClick={() => setZeroCostOnly((v) => !v)}
              >
                {zeroCostOnly ? "Zero-cost only: On" : "Zero-cost only: Off"}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border bg-background p-2.5">
              <div className="text-[11px] text-muted-foreground">Active / Failover</div>
              <div
                className="mt-0.5 truncate font-semibold text-foreground"
                data-testid="active-router-model"
              >
                {activeProvider} · {activeModelId}
              </div>
            </div>
            <div className="rounded-lg border bg-background p-2.5">
              <div className="text-[11px] text-muted-foreground">Router pick (build)</div>
              <div
                className="mt-0.5 truncate font-semibold text-foreground"
                data-testid="router-primary-pick"
              >
                {routerDecision.primaryCfg?.displayName ?? "No feasible model"}
              </div>
            </div>
            <div className="rounded-lg border bg-background p-2.5">
              <div className="text-[11px] text-muted-foreground">Objective value</div>
              <div
                className="mt-0.5 font-mono font-semibold text-foreground"
                data-testid="router-objective"
              >
                {routerDecision.result.objective.toFixed(4)}
              </div>
            </div>
            <div className="rounded-lg border bg-background p-2.5">
              <div className="text-[11px] text-muted-foreground">
                Safety rule ({boundMode})
              </div>
              <div
                className="mt-0.5 font-mono font-semibold text-foreground"
                data-testid="router-safety-factor"
              >
                z = {routerDecision.result.zFactor.toFixed(4)} ({routerDecision.result.strategy})
              </div>
            </div>
          </div>

          <div className="rounded-lg border bg-muted/30 px-3 py-2 font-mono text-[11px] text-muted-foreground">
            {routerDecision.result.logSummary}
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {routerDecision.result.slackByModel.map((item) => {
              const label =
                configs.find((c) => c.id === item.modelId)?.displayName ??
                item.modelId;
              return (
                <div
                  key={item.modelId}
                  className="flex flex-col justify-between rounded-lg border bg-background p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-foreground">
                      {label}
                    </span>
                    <Badge
                      variant={item.slack >= 0 ? "outline" : "destructive"}
                      className="font-mono text-[10px]"
                    >
                      slack {item.slack.toLocaleString()}
                    </Badge>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Remaining: {item.bucketRemaining.toLocaleString()}</span>
                    <span>
                      Tasks:{" "}
                      {item.assignedTaskIds.length > 0
                        ? item.assignedTaskIds.join(", ")
                        : "none"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Router Log */}
      <Card className="workshop-card">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Activity className="size-4 text-primary" aria-hidden="true" />
            Router Log
          </CardTitle>
          <CardDescription className="text-xs">
            Live audit of model routing, rate-limit spikes, and failovers.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No router events logged yet.
            </p>
          ) : (
            <div className="divide-y rounded-lg border">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge
                      variant={
                        entry.status === "rate_limited" ||
                        entry.status === "error"
                          ? "destructive"
                          : entry.status === "fallback"
                            ? "secondary"
                            : "outline"
                      }
                      className="text-[10px]"
                    >
                      {entry.status}
                    </Badge>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {entry.modelId}
                    </span>
                    <span className="truncate text-foreground">
                      {entry.message}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {entry.latencyMs}ms
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
