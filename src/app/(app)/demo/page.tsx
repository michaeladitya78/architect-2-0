"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Play,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import { toast } from "sonner";
import { AgentGraphPanel } from "@/components/agents/agent-graph-panel";
import { SimulatedBadge } from "@/components/common/state-view";
import { LimitsRouterSection } from "@/components/models/limits-router-section";
import {
  BuildTheater,
  type BuildEventEntry,
} from "@/components/workspace/build-theater";
import { PlanPanel } from "@/components/workspace/plan-panel";
import { PreviewPanel } from "@/components/workspace/preview-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ensureSeededDemoData, getDb, resetDemoData } from "@/lib/db";
import { getProjectRepo } from "@/lib/db/repo";
import { generatePlanFromPrompt } from "@/lib/harness/plan-generator";
import { logHarnessTransition } from "@/lib/harness/run-logger";
import { analyzeRepairChain, analyzeStarChainBenchmark } from "@/lib/lab/markov";
import { mockAdapter } from "@/lib/models/adapters/mock";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import type { HarnessStageCode } from "@/types/models";
import type {
  AgentGraph,
  PlanSpec,
  Project,
  ProjectFile,
  RepairTransitionRecord,
} from "@/types/project";

interface TourStepMeta {
  id: number;
  title: string;
  routeHint: string;
  summary: string;
}

const TOUR_STEPS: readonly TourStepMeta[] = [
  {
    id: 1,
    title: "Home Prompt Composer",
    routeHint: "/home",
    summary:
      "Start with plain language. Architect picks a template or generates clarifying questions before writing code.",
  },
  {
    id: 2,
    title: "4-Card Spec & Plan",
    routeHint: "/p/[id] · Plan",
    summary:
      "Review users, agents, low-fi screens, and editable 'Not in version 1' exclusions before building.",
  },
  {
    id: 3,
    title: "Build Theater & Self-Repair",
    routeHint: "/p/[id] · Build",
    summary:
      "Deterministic Mock build runs 4 stages, catches a TS2322 type mismatch, repairs itself, and logs transitions.",
  },
  {
    id: 4,
    title: "Sandboxed Preview & Inspect",
    routeHint: "/p/[id] · Preview",
    summary:
      "Generated HTML runs inside sandbox='allow-scripts' (no same-origin access) with [data-component] Inspect.",
  },
  {
    id: 5,
    title: "Agent Graph Cycle Check",
    routeHint: "/p/[id] · Agents",
    summary:
      "Tarjan SCC detects multi-node feedback loops lacking an iteration cap and warns until bounded.",
  },
  {
    id: 6,
    title: "Models Spike & Failover",
    routeHint: "/models",
    summary:
      "Simulate a 429 spike to drain Demo AI's bucket, fail over to Ollama, and inspect the Cantelli router decision.",
  },
  {
    id: 7,
    title: "Thesis Lab Markov Matrix",
    routeHint: "/lab",
    summary:
      "Every build transition feeds Q and N = (I - Q)^(-1) to compute expected tokens, SD, and Cantelli budgets.",
  },
] as const;

const DEFAULT_TOUR_PROMPT =
  "Build a customer dispute triage workspace with refund eligibility and escalation approval.";

export default function GuidedDemoPage() {
  const repo = useMemo(() => getProjectRepo(), []);
  const setActiveModel = useWorkspaceUIStore((s) => s.setActiveModel);
  const resetSessionTokens = useWorkspaceUIStore((s) => s.resetSessionTokens);
  const addSessionTokens = useWorkspaceUIStore((s) => s.addSessionTokens);
  const setLastRunStatus = useWorkspaceUIStore((s) => s.setLastRunStatus);

  const [stepIndex, setStepIndex] = useState(0);
  const [overlayVisible, setOverlayVisible] = useState(true);
  const [tourCycle, setTourCycle] = useState(1);

  const [disputeProject, setDisputeProject] = useState<Project | null>(null);
  const [disputeFiles, setDisputeFiles] = useState<ProjectFile[]>([]);
  const [salesProject, setSalesProject] = useState<Project | null>(null);
  const [transitions, setTransitions] = useState<RepairTransitionRecord[]>([]);

  const [promptDraft, setPromptDraft] = useState(DEFAULT_TOUR_PROMPT);
  const [buildRunning, setBuildRunning] = useState(false);
  const [buildDone, setBuildDone] = useState(false);
  const [buildActiveCode, setBuildActiveCode] =
    useState<HarnessStageCode | null>(null);
  const [buildCompletedCodes, setBuildCompletedCodes] = useState<
    HarnessStageCode[]
  >([]);
  const [buildRepairApplied, setBuildRepairApplied] = useState(false);
  const [buildEvents, setBuildEvents] = useState<BuildEventEntry[]>([]);
  const [buildRunTokens, setBuildRunTokens] = useState(0);
  const [inspectNotice, setInspectNotice] = useState<string | null>(null);

  const buildAbortRef = useRef<AbortController | null>(null);

  const fetchSeededTourData = useCallback(async () => {
    const db = getDb();
    await ensureSeededDemoData(db, { seedProjects: true });
    const [p1, fls, p2, trs] = await Promise.all([
      repo.get("seed-customer-dispute-triage"),
      repo.listFiles("seed-customer-dispute-triage"),
      repo.get("seed-sales-lead-qualifier"),
      db.repairTransitions.orderBy("createdAt").reverse().toArray(),
    ]);
    return { p1, fls, p2, trs };
  }, [repo]);

  const loadSeededWorkspaceState = useCallback(async () => {
    const { p1, fls, p2, trs } = await fetchSeededTourData();
    setDisputeProject(p1);
    setDisputeFiles(fls);
    setSalesProject(p2);
    setTransitions(trs);
  }, [fetchSeededTourData]);

  useEffect(() => {
    let cancelled = false;
    void fetchSeededTourData()
      .then(({ p1, fls, p2, trs }) => {
        if (cancelled) return;
        setDisputeProject(p1);
        setDisputeFiles(fls);
        setSalesProject(p2);
        setTransitions(trs);
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Failed to load seeded tour data.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [fetchSeededTourData]);

  const runDeterministicDemoBuild = useCallback(async () => {
    if (buildRunning) return;
    buildAbortRef.current?.abort();
    const controller = new AbortController();
    buildAbortRef.current = controller;

    setBuildRunning(true);
    setBuildDone(false);
    setBuildActiveCode("G");
    setBuildCompletedCodes([]);
    setBuildRepairApplied(false);
    setBuildEvents([]);
    setBuildRunTokens(0);

    const runId = `demo-run-${tourCycle}`;
    const projId = disputeProject?.id ?? "seed-customer-dispute-triage";
    let prevCode: HarnessStageCode = "G";
    let currCode: HarnessStageCode = "G";
    let totalTokens = 0;

    try {
      for await (const chunk of mockAdapter.streamGenerate({
        modelId: "mock-architect-1",
        messages: [{ role: "user", content: promptDraft }],
        signal: controller.signal,
        chunkDelayMs: 10,
      })) {
        if (controller.signal.aborted) break;
        if (chunk.type === "stage") {
          setBuildCompletedCodes((prev) =>
            prev.includes(currCode) ? prev : [...prev, currCode]
          );
          prevCode = currCode;
          currCode = chunk.code;
          setBuildActiveCode(chunk.code);
          if (chunk.code === "R") {
            setBuildRepairApplied(true);
          }
          setBuildEvents((prev) => [
            ...prev,
            {
              id: `ev-${prev.length + 1}`,
              code: chunk.code,
              label: chunk.label,
              detail:
                chunk.code === "T"
                  ? "Simulated TS2322 type mismatch triggered"
                  : chunk.code === "R"
                    ? "Applied strict schema repair"
                    : "Completed step",
              tokens: chunk.code === "V" ? 240 : 320,
            },
          ]);
          const stepTok = chunk.code === "V" ? 240 : 320;
          totalTokens += stepTok;
          setBuildRunTokens(totalTokens);
          addSessionTokens(stepTok);
          await logHarnessTransition({
            projectId: projId,
            runId,
            fromCode: prevCode,
            toCode: chunk.code,
            tokens: stepTok,
            durationMs: 120,
            modelId: "mock-architect-1",
            provider: "mock",
            errorSignature: chunk.code === "T" ? "TS2322" : undefined,
          });
        } else if (chunk.type === "error" && chunk.code === "TS2322") {
          setBuildEvents((prev) => [
            ...prev,
            {
              id: `ev-${prev.length + 1}`,
              code: "T",
              label: "Type Check Failed",
              detail: chunk.message,
              tokens: 180,
            },
          ]);
        }
      }

      if (!controller.signal.aborted) {
        setBuildCompletedCodes(["G", "S", "T", "R", "V"]);
        setBuildActiveCode(null);
        setBuildDone(true);
        setLastRunStatus(`Demo build verified (${totalTokens} tok)`);
        const latest = await getDb()
          .repairTransitions.orderBy("createdAt")
          .reverse()
          .toArray();
        setTransitions(latest);
      }
    } finally {
      setBuildRunning(false);
    }
  }, [
    addSessionTokens,
    buildRunning,
    disputeProject?.id,
    promptDraft,
    setLastRunStatus,
    tourCycle,
  ]);

  const handleResetDemo = useCallback(async () => {
    buildAbortRef.current?.abort();
    await resetDemoData(getDb());
    setActiveModel("mock", "mock-architect-1");
    resetSessionTokens();
    setLastRunStatus("Demo reset");
    setPromptDraft(DEFAULT_TOUR_PROMPT);
    setBuildRunning(false);
    setBuildDone(false);
    setBuildActiveCode(null);
    setBuildCompletedCodes([]);
    setBuildRepairApplied(false);
    setBuildEvents([]);
    setBuildRunTokens(0);
    setInspectNotice(null);
    setOverlayVisible(true);
    setStepIndex(0);
    setTourCycle((c) => c + 1);
    await loadSeededWorkspaceState();
    toast.success("Demo seeds restored to clean baseline.");
  }, [loadSeededWorkspaceState, resetSessionTokens, setActiveModel, setLastRunStatus]);

  const refreshLabTransitions = useCallback(async () => {
    const latest = await getDb()
      .repairTransitions.orderBy("createdAt")
      .reverse()
      .toArray();
    setTransitions(latest);
  }, []);

  const currentStep = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0]!;
  const fallbackPlan = useMemo(
    () => generatePlanFromPrompt(DEFAULT_TOUR_PROMPT).plan,
    []
  );
  const labAnalysis = useMemo(
    () => analyzeRepairChain(transitions, 0.05),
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
        epsilon: 0.05,
      }),
    []
  );

  const disputeHtml = useMemo(
    () =>
      disputeFiles.find((f) => f.path.endsWith("index.html"))?.content ??
      disputeFiles[0]?.content,
    [disputeFiles]
  );

  const handleSavePlan = async (nextPlan: PlanSpec) => {
    if (!disputeProject) return;
    const updated = await repo.update(disputeProject.id, { plan: nextPlan });
    setDisputeProject(updated);
  };

  const handleSaveGraph = async (graph: AgentGraph) => {
    if (!salesProject) return;
    const updated = await repo.update(salesProject.id, { agentGraph: graph });
    setSalesProject(updated);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-36">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              Guided 7-Step Showcase Tour
            </h1>
            <SimulatedBadge label="Offline Demo" />
          </div>
          <p className="text-sm text-muted-foreground">
            End-to-end deterministic walkthrough from plain-language prompt to
            Markov lab metrics — works 100% offline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void handleResetDemo()}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Reset demo data</span>
          </Button>
          {!overlayVisible ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setOverlayVisible(true)}
            >
              <Compass className="size-3.5" aria-hidden="true" />
              <span>Resume tour overlay</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Step Indicator Strip */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Tour steps">
        {TOUR_STEPS.map((step, idx) => (
          <button
            key={step.id}
            type="button"
            role="tab"
            aria-selected={idx === stepIndex}
            onClick={() => {
              setStepIndex(idx);
              if (idx === 6) void refreshLabTransitions();
            }}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              idx === stepIndex
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:bg-muted"
            }`}
          >
            {step.id}. {step.title}
          </button>
        ))}
      </div>

      {/* Active Step Stage */}
      <div data-testid={`demo-step-${currentStep.id}`}>
        {stepIndex === 0 ? (
          <Card className="workshop-card">
            <CardHeader>
              <CardTitle className="text-base">
                1. Plain-Language Prompt on Home
              </CardTitle>
              <CardDescription>
                Makers describe the goal in plain words; Architect 2.0 attaches a
                scope and drafts clarifying options before generating code.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Agentic app</Badge>
                <Badge variant="outline">Demo AI · mock-architect-1</Badge>
              </div>
              <textarea
                aria-label="Demo tour prompt"
                value={promptDraft}
                onChange={(e) => setPromptDraft(e.target.value)}
                rows={3}
                className="w-full rounded-lg border bg-background p-3 text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  Seeded target: Customer dispute triage
                </span>
                <div className="flex gap-2">
                  <Link
                    href="/home"
                    className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted"
                  >
                    Open /home
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setStepIndex(1)}
                  >
                    Generate Plan →
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {stepIndex === 1 ? (
          <div className="space-y-3">
            <PlanPanel
              plan={disputeProject?.plan ?? fallbackPlan}
              lens="studio"
              hasPendingQuestions={false}
              onSkipToPlan={async () => {}}
              onUpdatePlan={handleSavePlan}
              onChangePlanFocus={() => setStepIndex(0)}
              onBuildIt={async () => {
                setStepIndex(2);
                await runDeterministicDemoBuild();
              }}
              building={buildRunning}
            />
          </div>
        ) : null}

        {stepIndex === 2 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-2.5 text-xs">
              <span>
                Run the deterministic Mock build to trigger the TS2322 self-repair
                and record Markov transitions.
              </span>
              <Button
                type="button"
                size="xs"
                disabled={buildRunning}
                onClick={() => void runDeterministicDemoBuild()}
              >
                <Play className="size-3.5" aria-hidden="true" />
                <span>
                  {buildRunning
                    ? "Building..."
                    : buildDone
                      ? "Re-run Mock build"
                      : "Run Mock build"}
                </span>
              </Button>
            </div>
            <BuildTheater
              lens="studio"
              running={buildRunning}
              activeCode={buildActiveCode}
              completedCodes={buildCompletedCodes}
              repairApplied={buildRepairApplied}
              events={buildEvents}
              runTokens={buildRunTokens}
              sessionTokensUsed={buildRunTokens}
              sessionTokenCap={100_000}
              onStop={() => buildAbortRef.current?.abort()}
              onRunInBackground={() => setStepIndex(3)}
            />
          </div>
        ) : null}

        {stepIndex === 3 ? (
          <div className="space-y-3">
            {inspectNotice ? (
              <div className="rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-xs text-foreground">
                {inspectNotice}
              </div>
            ) : null}
            <div className="min-h-[480px] rounded-xl border bg-card p-3">
              <PreviewPanel
                projectName={disputeProject?.name ?? "Customer Dispute Triage"}
                htmlContent={disputeHtml}
                lens="studio"
                onGoToPlan={() => setStepIndex(1)}
                onFixError={async (msg) =>
                  setInspectNotice(`Sent error to agent chat: ${msg}`)
                }
                onSendInspectPrompt={async (componentName, promptText) =>
                  setInspectNotice(
                    `Queued inspect change for [${componentName}]: ${promptText}`
                  )
                }
              />
            </div>
          </div>
        ) : null}

        {stepIndex === 4 && salesProject?.agentGraph ? (
          <div className="min-h-[520px] rounded-xl border bg-card p-3">
            <AgentGraphPanel
              graph={salesProject.agentGraph}
              onSaveGraph={handleSaveGraph}
            />
          </div>
        ) : null}

        {stepIndex === 5 ? <LimitsRouterSection /> : null}

        {stepIndex === 6 ? (
          <Card className="workshop-card" data-testid="demo-lab-summary">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
                <span>7. Absorbing Markov Chain &amp; Star-Chain Metrics</span>
              </CardTitle>
              <CardDescription>
                Live estimates from IndexedDB run logs alongside the analytical
                star-chain validation benchmark.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-lg border bg-background p-3">
                  <div className="text-muted-foreground">Recorded transitions</div>
                  <div
                    className="mt-1 font-mono text-lg font-semibold"
                    data-testid="demo-lab-count"
                  >
                    {labAnalysis.sampleCount}
                  </div>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <div className="text-muted-foreground">Live E[T] (plan)</div>
                  <div className="mt-1 font-mono text-lg font-semibold">
                    {Math.round(
                      labAnalysis.expectedTokensFromState["plan"] ?? 0
                    ).toLocaleString()}{" "}
                    tok
                  </div>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <div className="text-muted-foreground">Benchmark E[T]</div>
                  <div className="mt-1 font-mono text-lg font-semibold">
                    {starBenchmark.expectedTokensFromState["edit"]?.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <div className="text-muted-foreground">Benchmark SD</div>
                  <div className="mt-1 font-mono text-lg font-semibold">
                    {Math.round(
                      starBenchmark.stdDevTokensFromState["edit"] ?? 0
                    ).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href="/lab"
                  className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted"
                >
                  Open full Thesis Lab (/lab)
                </Link>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleResetDemo()}
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Reset &amp; run tour again</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>

      {/* Floating 7-Step Guided Tour Overlay */}
      {overlayVisible ? (
        <aside
          aria-label="Guided tour controls"
          data-testid="demo-tour-overlay"
          className="fixed right-4 bottom-12 z-40 w-[calc(100%-2rem)] max-w-md rounded-xl border bg-popover p-4 text-popover-foreground shadow-lg"
        >
          <div className="flex items-center justify-between gap-2">
            <Badge variant="secondary" className="font-mono text-[10px]">
              Step {currentStep.id} of {TOUR_STEPS.length} · Pass #{tourCycle}
            </Badge>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => setOverlayVisible(false)}
            >
              <SkipForward className="size-3.5" aria-hidden="true" />
              <span>Skip</span>
            </Button>
          </div>

          <h2 className="mt-2 text-sm font-semibold">{currentStep.title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {currentStep.summary}
          </p>

          <div className="mt-3 flex items-center justify-between gap-2">
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>Back</span>
            </Button>

            {stepIndex < TOUR_STEPS.length - 1 ? (
              <Button
                type="button"
                size="xs"
                onClick={() => {
                  const next = Math.min(TOUR_STEPS.length - 1, stepIndex + 1);
                  setStepIndex(next);
                  if (next === 6) void refreshLabTransitions();
                }}
              >
                <span>Next</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                type="button"
                size="xs"
                onClick={() => void handleResetDemo()}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Run tour again</span>
              </Button>
            )}
          </div>
        </aside>
      ) : null}
    </div>
  );
}
