"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Download,
  FlaskConical,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState, SimulatedBadge } from "@/components/common/state-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDb } from "@/lib/db";
import {
  analyzeRepairChain,
  analyzeStarChainBenchmark,
  type MarkovRepairAnalysis,
} from "@/lib/lab/markov";
import type { RepairTransitionRecord } from "@/types/project";

interface GroupedRun {
  runId: string;
  projectId: string;
  modelId: string;
  steps: number;
  tokens: number;
  durationMs: number;
  finalState: string;
  createdAt: string;
}

const EPSILON = 0.05;

function triggerDownload(filename: string, mime: string, text: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function MatrixGrid({
  title,
  subtitle,
  rowLabels,
  colLabels,
  values,
  counts,
  decimals = 3,
  testId,
}: {
  title: string;
  subtitle: string;
  rowLabels: readonly string[];
  colLabels: readonly string[];
  values: number[][];
  counts?: number[][];
  decimals?: number;
  testId?: string;
}) {
  return (
    <Card className="workshop-card" data-testid={testId}>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">{title}</CardTitle>
        <CardDescription className="text-xs">{subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full border-collapse text-left font-mono text-[11px]">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="py-1.5 pr-3 font-medium">from \ to</th>
              {colLabels.map((col) => (
                <th key={col} className="px-2 py-1.5 text-right font-medium">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rowLabels.map((row, rIdx) => (
              <tr key={row}>
                <td className="py-1.5 pr-3 font-medium text-foreground">
                  {row}
                </td>
                {colLabels.map((col, cIdx) => {
                  const val = values[rIdx]?.[cIdx] ?? 0;
                  const count = counts?.[rIdx]?.[cIdx];
                  return (
                    <td
                      key={`${row}-${col}`}
                      className="px-2 py-1.5 text-right tabular-nums text-foreground"
                    >
                      <span>{val.toFixed(decimals)}</span>
                      {count !== undefined && count > 0 ? (
                        <span className="ml-1 text-[10px] text-muted-foreground">
                          ({count})
                        </span>
                      ) : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

export default function ThesisLabPage() {
  const [transitions, setTransitions] = useState<RepairTransitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTransitions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await getDb()
        .repairTransitions.orderBy("createdAt")
        .reverse()
        .toArray();
      setTransitions(rows);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load build telemetry transitions."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void getDb()
      .repairTransitions.orderBy("createdAt")
      .reverse()
      .toArray()
      .then((rows) => {
        if (!cancelled) setTransitions(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load build telemetry transitions."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const analysis: MarkovRepairAnalysis = useMemo(
    () => analyzeRepairChain(transitions, EPSILON),
    [transitions]
  );

  const starBenchmark = useMemo(
    () =>
      analyzeStarChainBenchmark({
        pSyntax: 0.15,
        pType: 0.2,
        pRuntime: 0.15,
        costEdit: 1200,
        costSyntax: 900,
        costType: 1100,
        costRuntime: 1500,
        epsilon: EPSILON,
      }),
    []
  );

  const runs: GroupedRun[] = useMemo(() => {
    const map = new Map<string, GroupedRun>();
    for (const tr of [...transitions].reverse()) {
      const existing = map.get(tr.runId);
      if (!existing) {
        map.set(tr.runId, {
          runId: tr.runId,
          projectId: tr.projectId,
          modelId: tr.modelId,
          steps: 1,
          tokens: tr.tokens,
          durationMs: tr.durationMs,
          finalState: tr.toState,
          createdAt: tr.createdAt,
        });
      } else {
        existing.steps += 1;
        existing.tokens += tr.tokens;
        existing.durationMs += tr.durationMs;
        existing.finalState = tr.toState;
        existing.createdAt = tr.createdAt;
      }
    }
    return Array.from(map.values()).reverse();
  }, [transitions]);

  const handleExportJson = () => {
    triggerDownload(
      "architect-lab-telemetry.json",
      "application/json",
      JSON.stringify({ analysis, starBenchmark, transitions }, null, 2)
    );
    toast.success("Exported JSON telemetry bundle.");
  };

  const handleExportCsv = () => {
    const header =
      "id,runId,projectId,fromState,toState,tokens,durationMs,modelId,createdAt";
    const lines = transitions.map((t) =>
      [
        t.id,
        t.runId,
        t.projectId,
        t.fromState,
        t.toState,
        t.tokens,
        t.durationMs,
        t.modelId,
        t.createdAt,
      ].join(",")
    );
    triggerDownload(
      "architect-lab-transitions.csv",
      "text/csv",
      [header, ...lines].join("\n")
    );
    toast.success("Exported CSV transition log.");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              Thesis Lab
            </h1>
            <SimulatedBadge label="Markov Telemetry" />
          </div>
          <p className="text-sm text-muted-foreground">
            Absorbing Markov chain estimation{" "}
            <code className="font-mono text-xs">N = (I - Q)^(-1)</code>,
            repair-loop token variance, and Cantelli chance-constrained budgets (
            epsilon = {EPSILON.toFixed(2)}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void loadTransitions()}
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={transitions.length === 0}
            onClick={handleExportCsv}
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleExportJson}
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </Button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          {error}
        </div>
      ) : null}

      {transitions.length < 30 ? (
        <div
          data-testid="lab-low-sample-note"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warn/40 bg-warn/10 px-4 py-2.5 text-xs text-foreground"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0 text-warn" aria-hidden="true" />
            <span>
              Low transition count ({transitions.length} / 30 recommended):
              unobserved rows in <code className="font-mono">Q</code> use
              smoothing priors until more build runs complete.
            </span>
          </div>
          <Link
            href="/p/seed-customer-dispute-triage"
            className="inline-flex h-7 items-center rounded-md border bg-background px-2.5 text-xs font-medium hover:bg-muted"
          >
            Run a build
          </Link>
        </div>
      ) : null}

      {loading ? (
        <div className="workshop-card p-6 text-xs text-muted-foreground">
          Loading repair-loop transitions and computing N = (I - Q)^(-1)...
        </div>
      ) : transitions.length === 0 ? (
        <EmptyState
          icon={<FlaskConical className="size-5" aria-hidden="true" />}
          title="No build telemetry recorded yet"
          description="Run any build in the Workspace or trigger the Deterministic Story Build in /models to record state transitions."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                href="/p/seed-customer-dispute-triage"
                className="inline-flex h-8 items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                Open seeded project
              </Link>
              <Link
                href="/models"
                className="inline-flex h-8 items-center rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted"
              >
                Open Model Hub
              </Link>
            </div>
          }
        />
      ) : (
        <>
          {/* Summary KPI cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="workshop-card">
              <CardHeader className="pb-1">
                <CardDescription className="text-xs">
                  Recorded transitions
                </CardDescription>
                <CardTitle
                  className="font-mono text-2xl"
                  data-testid="lab-sample-count"
                >
                  {analysis.sampleCount}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Across {runs.length} build run{runs.length === 1 ? "" : "s"}
              </CardContent>
            </Card>

            <Card className="workshop-card">
              <CardHeader className="pb-1">
                <CardDescription className="text-xs">
                  Expected steps (from plan)
                </CardDescription>
                <CardTitle
                  className="font-mono text-2xl"
                  data-testid="lab-expected-steps"
                >
                  {analysis.expectedStepsFromState["plan"]?.toFixed(2) ?? "—"}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                From edit:{" "}
                <span className="font-mono text-foreground">
                  {analysis.expectedStepsFromState["edit"]?.toFixed(2) ?? "—"}
                </span>{" "}
                steps
              </CardContent>
            </Card>

            <Card className="workshop-card">
              <CardHeader className="pb-1">
                <CardDescription className="text-xs">
                  Expected tokens E[T] ± SD
                </CardDescription>
                <CardTitle
                  className="font-mono text-2xl"
                  data-testid="lab-expected-tokens"
                >
                  {Math.round(
                    analysis.expectedTokensFromState["plan"] ?? 0
                  ).toLocaleString()}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                SD:{" "}
                <span className="font-mono text-foreground">
                  {Math.round(
                    analysis.stdDevTokensFromState["plan"] ?? 0
                  ).toLocaleString()}
                </span>{" "}
                tok
              </CardContent>
            </Card>

            <Card className="workshop-card">
              <CardHeader className="pb-1">
                <CardDescription className="text-xs">
                  Cantelli budget (z = {analysis.cantelliZFactor})
                </CardDescription>
                <CardTitle
                  className="font-mono text-2xl text-primary"
                  data-testid="lab-cantelli-budget"
                >
                  {(
                    analysis.cantelliBudgetFromState["plan"] ?? 0
                  ).toLocaleString()}{" "}
                  tok
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                P(verify) ={" "}
                {(
                  (analysis.absorptionProbabilities["plan"]?.verified ?? 0) *
                  100
                ).toFixed(1)}
                %
              </CardContent>
            </Card>
          </div>

          {/* Empirical Q and Fundamental N matrices */}
          <div className="grid gap-4 lg:grid-cols-2">
            <MatrixGrid
              title="Transition Matrix Q (row-normalized)"
              subtitle="Transient-to-transient probabilities with observed transition counts in parentheses."
              rowLabels={analysis.transientStates}
              colLabels={analysis.transientStates}
              values={analysis.Q}
              counts={analysis.countsQ}
              testId="lab-matrix-q"
            />
            <MatrixGrid
              title="Fundamental Matrix N = (I - Q)^(-1)"
              subtitle="Expected visits to column transient state when starting from row state."
              rowLabels={analysis.transientStates}
              colLabels={analysis.transientStates}
              values={analysis.N}
              testId="lab-matrix-n"
            />
          </div>

          {/* Recorded Runs */}
          <Card className="workshop-card" data-testid="lab-runs-table">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Recorded Run Logs</CardTitle>
              <CardDescription className="text-xs">
                Ordered chronologically from IndexedDB build and mock-story
                executions.
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Run ID</th>
                    <th className="px-3 py-2 font-medium">Model</th>
                    <th className="px-3 py-2 text-right font-medium">Steps</th>
                    <th className="px-3 py-2 text-right font-medium">Tokens</th>
                    <th className="px-3 py-2 text-right font-medium">Duration</th>
                    <th className="pl-3 py-2 font-medium">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {runs.map((run) => (
                    <tr key={run.runId}>
                      <td className="py-2 pr-3 font-mono text-[11px]">
                        {run.runId}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                        {run.modelId}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {run.steps}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {run.tokens.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {run.durationMs}ms
                      </td>
                      <td className="pl-3 py-2">
                        <Badge
                          variant={
                            run.finalState === "verified"
                              ? "secondary"
                              : "destructive"
                          }
                          className="text-[10px]"
                        >
                          {run.finalState}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      )}

      {/* Hand-checkable Star-Chain Analytical Benchmark */}
      <Card className="workshop-card" data-testid="lab-star-benchmark">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm">
                Analytical Star-Chain Benchmark (Thesis Reference)
              </CardTitle>
              <CardDescription className="text-xs">
                Closed-form check: p_s=0.15, p_t=0.20, p_r=0.15 with costs
                1200/900/1100/1500 tokens from edit state.
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-[10px]">
              eps = {EPSILON.toFixed(2)} · z = {starBenchmark.cantelliZFactor}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs sm:grid-cols-4">
          <div className="rounded-lg border bg-background p-3">
            <div className="text-[11px] text-muted-foreground">
              Expected tokens E[T]
            </div>
            <div
              className="mt-0.5 font-mono text-base font-semibold"
              data-testid="star-expected-tokens"
            >
              {starBenchmark.expectedTokensFromState["edit"]?.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border bg-background p-3">
            <div className="text-[11px] text-muted-foreground">
              Standard deviation SD
            </div>
            <div
              className="mt-0.5 font-mono text-base font-semibold"
              data-testid="star-sd-tokens"
            >
              {Math.round(
                starBenchmark.stdDevTokensFromState["edit"] ?? 0
              ).toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border bg-background p-3">
            <div className="text-[11px] text-muted-foreground">
              Expected steps (from edit)
            </div>
            <div className="mt-0.5 font-mono text-base font-semibold">
              {starBenchmark.expectedStepsFromState["edit"]}
            </div>
          </div>
          <div className="rounded-lg border bg-background p-3">
            <div className="text-[11px] text-muted-foreground">
              Cantelli budget
            </div>
            <div className="mt-0.5 font-mono text-base font-semibold text-primary">
              {starBenchmark.cantelliBudgetFromState["edit"]?.toLocaleString()}{" "}
              tok
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
