"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Code2,
  Cpu,
  Eye,
  GitBranch,
  History,
  ListChecks,
  Network,
  Pencil,
  Rocket,
} from "lucide-react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SimulatedBadge,
} from "@/components/common/state-view";
import { RoadmapCard } from "@/components/common/roadmap-card";
import { LensSwitcher } from "@/components/shell/lens-switcher";
import { ChatPanel } from "@/components/workspace/chat-panel";
import { PlanPanel } from "@/components/workspace/plan-panel";
import {
  BuildTheater,
  type BuildEventEntry,
} from "@/components/workspace/build-theater";
import { PreviewPanel } from "@/components/workspace/preview-panel";
import { AgentGraphPanel } from "@/components/agents/agent-graph-panel";
import { getProjectRepo } from "@/lib/db/repo";
import { generatePlanFromPrompt } from "@/lib/harness/plan-generator";
import { logHarnessTransition } from "@/lib/harness/run-logger";
import { mockAdapter } from "@/lib/models/adapters/mock";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import type {
  HarnessStageCode,
} from "@/types/models";
import type {
  PlanSpec,
  Project,
  ProjectFile,
  ProjectMessage,
} from "@/types/project";

type StageTab = "preview" | "plan" | "agents" | "code";

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === "undefined") return () => {};
      const mq = window.matchMedia("(min-width: 768px)");
      mq.addEventListener("change", onStoreChange);
      return () => mq.removeEventListener("change", onStoreChange);
    },
    () =>
      typeof window !== "undefined"
        ? window.matchMedia("(min-width: 768px)").matches
        : true,
    () => true
  );
}

export function ProjectWorkspace({ projectId }: { projectId: string }) {
  const isDesktop = useIsDesktop();
  const resolvedId =
    projectId === "demo-workspace"
      ? "seed-customer-dispute-triage"
      : projectId;
  const repo = useMemo(() => getProjectRepo(), []);

  const lens = useWorkspaceUIStore((s) => s.lens);
  const activeProvider = useWorkspaceUIStore((s) => s.activeProvider);
  const activeModelId = useWorkspaceUIStore((s) => s.activeModelId);
  const sessionTokensUsed = useWorkspaceUIStore((s) => s.sessionTokensUsed);
  const sessionTokenCap = useWorkspaceUIStore((s) => s.sessionTokenCap);
  const addSessionTokens = useWorkspaceUIStore((s) => s.addSessionTokens);
  const setLastRunStatus = useWorkspaceUIStore((s) => s.setLastRunStatus);

  const [project, setProject] = useState<Project | null>(null);
  const [messages, setMessages] = useState<ProjectMessage[]>([]);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stageTab, setStageTab] = useState<StageTab>("plan");
  const [mobileView, setMobileView] = useState<"chat" | "preview" | "plan">(
    "plan"
  );
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [roadmapModal, setRoadmapModal] = useState<string | null>(null);

  // S4 Build Theater state
  const [buildRunning, setBuildRunning] = useState(false);
  const [showBuildTrace, setShowBuildTrace] = useState(false);
  const [buildActiveCode, setBuildActiveCode] =
    useState<HarnessStageCode | null>(null);
  const [buildCompletedCodes, setBuildCompletedCodes] = useState<
    HarnessStageCode[]
  >([]);
  const [buildRepairApplied, setBuildRepairApplied] = useState(false);
  const [buildEvents, setBuildEvents] = useState<BuildEventEntry[]>([]);
  const [buildRunTokens, setBuildRunTokens] = useState(0);
  const backgroundRef = useRef(false);

  const abortRef = useRef<AbortController | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  const fetchAll = useCallback(async () => {
    const proj = await repo.get(resolvedId);
    if (!proj) return { proj: null, msgs: [], fls: [] };
    const [msgs, fls] = await Promise.all([
      repo.listMessages(proj.id),
      repo.listFiles(proj.id),
    ]);
    return { proj, msgs, fls };
  }, [repo, resolvedId]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { proj, msgs, fls } = await fetchAll();
      setProject(proj);
      setMessages(msgs);
      setFiles(fls);
      if (proj) {
        setNameDraft(proj.name);
        setStageTab(proj.plan && fls.length > 0 && proj.status === "live" ? "preview" : "plan");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workspace.");
    } finally {
      setLoading(false);
    }
  }, [fetchAll]);

  useEffect(() => {
    let cancelled = false;
    void fetchAll()
      .then(({ proj, msgs, fls }) => {
        if (cancelled) return;
        setProject(proj);
        setMessages(msgs);
        setFiles(fls);
        if (proj) {
          setNameDraft(proj.name);
          setStageTab(proj.plan && fls.length > 0 && proj.status === "live" ? "preview" : "plan");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load workspace."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  const handleSaveName = async () => {
    if (!project || !nameDraft.trim()) {
      setEditingName(false);
      return;
    }
    const updated = await repo.update(project.id, { name: nameDraft.trim() });
    setProject(updated);
    setEditingName(false);
    toast.success("Project name updated.");
  };

  const applyPlanFromAnswers = async (
    msgId: string | null,
    answers: Record<string, string>,
    skipped: boolean
  ) => {
    if (!project) return;
    const firstPrompt =
      messages.find((m) => m.role === "user")?.content ?? project.description;
    const generated = generatePlanFromPrompt(firstPrompt, answers);

    const updated = await repo.update(project.id, {
      plan: generated.plan,
      agentGraph: generated.agentGraph,
    });
    setProject(updated);

    if (msgId) {
      const targetMsg = messages.find((m) => m.id === msgId);
      if (targetMsg?.payloadJson) {
        try {
          const payload = JSON.parse(targetMsg.payloadJson) as {
            questions: unknown[];
          };
          const updatedMsgs = messages.map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  payloadJson: JSON.stringify({
                    ...payload,
                    answered: !skipped,
                    skipped,
                  }),
                }
              : m
          );
          setMessages(updatedMsgs);
          // Persist resolved question state
          const { getDb } = await import("@/lib/db");
          await getDb().messages.update(msgId, {
            payloadJson: JSON.stringify({
              ...payload,
              answered: !skipped,
              skipped,
            }),
          });
        } catch {
          // ignore payload update errors
        }
      }
    }

    const planMsg = await repo.addMessage(project.id, {
      role: "assistant",
      kind: "plan",
      content: skipped
        ? "Got it — I drafted the 4-card plan on the right. Adjust exclusions or click Build it."
        : "Plan updated with your answers. Review the cards on the right and click Build it.",
    });
    setMessages((prev) => [...prev, planMsg]);
    setStageTab("plan");
  };

  const handleUpdatePlan = async (nextPlan: PlanSpec) => {
    if (!project) return;
    const updated = await repo.update(project.id, { plan: nextPlan });
    setProject(updated);
    toast.success("Plan saved.");
  };

  const handleBuildIt = async () => {
    if (!project) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStreaming(true);
    setBuildRunning(true);
    setShowBuildTrace(true);
    setBuildActiveCode("G");
    setBuildCompletedCodes([]);
    setBuildRepairApplied(false);
    setBuildEvents([]);
    setBuildRunTokens(0);
    backgroundRef.current = false;
    setStageTab("preview");
    setLastRunStatus("Building application...");

    const runId = `run-${crypto.randomUUID().slice(0, 8)}`;
    const firstPrompt =
      messages.find((m) => m.role === "user")?.content ?? project.name;
    const generated = generatePlanFromPrompt(firstPrompt);

    let prevCode: HarnessStageCode = "G";
    let currCode: HarnessStageCode = "G";
    let currLabel = "Understanding";
    let stageText = "";
    let totalTokens = 0;

    try {
      for await (const chunk of mockAdapter.streamGenerate({
        modelId: activeModelId,
        messages: [{ role: "user", content: firstPrompt }],
        signal: controller.signal,
        chunkDelayMs: 14,
      })) {
        if (controller.signal.aborted) break;
        if (chunk.type === "stage") {
          if (currCode && !buildCompletedCodes.includes(currCode)) {
            setBuildCompletedCodes((prev) =>
              prev.includes(currCode) ? prev : [...prev, currCode]
            );
          }
          prevCode = currCode;
          currCode = chunk.code;
          currLabel = chunk.label;
          stageText = "";
          setBuildActiveCode(chunk.code);
          if (chunk.code === "R" || chunk.repairNote) {
            setBuildRepairApplied(true);
          }
          setLastRunStatus(`${chunk.code}: ${chunk.label}`);
        } else if (chunk.type === "text") {
          stageText += chunk.delta;
        } else if (chunk.type === "usage") {
          const stepTok = chunk.promptTokens + chunk.completionTokens;
          totalTokens += stepTok;
          setBuildRunTokens(totalTokens);
          addSessionTokens(stepTok);
          setBuildCompletedCodes((prev) =>
            prev.includes(currCode) ? prev : [...prev, currCode]
          );
          setBuildEvents((prev) => [
            ...prev,
            {
              id: `ev-${prev.length}-${currCode}`,
              code: currCode,
              label: currLabel,
              detail: stageText.trim() || currLabel,
              tokens: stepTok,
            },
          ]);
          await logHarnessTransition({
            projectId: project.id,
            runId,
            fromCode: prevCode,
            toCode: currCode,
            tokens: stepTok,
            durationMs: 110,
            modelId: activeModelId,
            provider: activeProvider,
            errorSignature: currCode === "T" ? "TS2322" : undefined,
          });
        }
      }

      const now = new Date().toISOString();
      const seededFiles: ProjectFile[] =
        files.length > 0
          ? files
          : generated.starterFiles.map((f, idx) => ({
              id: `${project.id}-file-${idx}`,
              projectId: project.id,
              path: f.path,
              content: f.content,
              language: f.language,
              editedByUser: false,
              updatedAt: now,
            }));

      if (controller.signal.aborted) {
        await repo.saveFiles(project.id, seededFiles);
        await repo.saveVersion(project.id, {
          label: `v · Partial (${totalTokens} tok)`,
          commitMessage: `chore: partial build stopped by user`,
          tokenCost: totalTokens,
          files: seededFiles,
        });
        setFiles(seededFiles);
        setLastRunStatus("Build stopped (partial saved)");
        toast.info("Build stopped — partial progress saved as a version.");
      } else {
        await repo.saveFiles(project.id, seededFiles);
        await repo.saveVersion(project.id, {
          label: `v · Build (${totalTokens} tok)`,
          commitMessage: `feat: build ${project.name}`,
          tokenCost: totalTokens,
          files: seededFiles,
        });
        const updatedProj = await repo.update(project.id, { status: "live" });
        setProject(updatedProj);
        setFiles(seededFiles);
        const doneMsg = await repo.addMessage(project.id, {
          role: "assistant",
          kind: "build_event",
          content: `Build verified (${totalTokens} tokens). Found 1 type issue and self-repaired automatically.`,
        });
        setMessages((prev) => [...prev, doneMsg]);
        setStageTab("preview");
        setLastRunStatus("Build verified");
        toast.success(
          backgroundRef.current
            ? "Background build completed!"
            : "Build complete — preview is ready."
        );
      }
    } finally {
      setStreaming(false);
      setBuildRunning(false);
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!project) return;
    const userMsg = await repo.addMessage(project.id, {
      role: "user",
      kind: "text",
      content: text,
    });
    setMessages((prev) => [...prev, userMsg]);

    if (text.startsWith("/plan")) {
      await applyPlanFromAnswers(null, {}, true);
      return;
    }

    setStreaming(true);
    let replyText = "";
    try {
      for await (const chunk of mockAdapter.streamGenerate({
        modelId: activeModelId,
        messages: [{ role: "user", content: text }],
        chunkDelayMs: 10,
      })) {
        if (chunk.type === "text") replyText += chunk.delta;
        if (chunk.type === "usage") {
          addSessionTokens(chunk.promptTokens + chunk.completionTokens);
        }
      }
      const assistantMsg = await repo.addMessage(project.id, {
        role: "assistant",
        kind: "text",
        content: replyText || "Updated workspace based on your request.",
      });
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setStreaming(false);
    }
  };

  if (loading) {
    return <LoadingState title="Opening project workspace" />;
  }

  if (error) {
    return (
      <ErrorState
        title="Could not open workspace"
        description={error}
        onRetry={() => void reload()}
      />
    );
  }

  if (!project) {
    return (
      <EmptyState
        title="Project not found"
        description={`No local project matches "${projectId}".`}
        action={
          <Link href="/projects" className={buttonVariants({ size: "sm" })}>
            Back to Projects
          </Link>
        }
      />
    );
  }

  const hasPendingQuestions = messages.some((m) => {
    if (m.kind !== "questions" || !m.payloadJson) return false;
    try {
      const p = JSON.parse(m.payloadJson) as {
        answered?: boolean;
        skipped?: boolean;
      };
      return !p.answered && !p.skipped;
    } catch {
      return false;
    }
  });

  const stageContent = (
    <div className="flex h-full min-h-[460px] flex-col rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2">
        <Tabs
          value={stageTab}
          onValueChange={(v) => setStageTab(v as StageTab)}
        >
          <TabsList>
            <TabsTrigger value="preview" className="gap-1.5 text-xs">
              <Eye className="size-3.5" aria-hidden="true" />
              <span>Preview</span>
            </TabsTrigger>
            <TabsTrigger value="plan" className="gap-1.5 text-xs">
              <ListChecks className="size-3.5" aria-hidden="true" />
              <span>Plan</span>
            </TabsTrigger>
            <TabsTrigger value="agents" className="gap-1.5 text-xs">
              <Network className="size-3.5" aria-hidden="true" />
              <span>Agents</span>
            </TabsTrigger>
            <TabsTrigger value="code" className="gap-1.5 text-xs">
              <Code2 className="size-3.5" aria-hidden="true" />
              <span>Code</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-1.5">
          <SimulatedBadge />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {stageTab === "plan" ? (
          <PlanPanel
            plan={project.plan}
            lens={lens}
            hasPendingQuestions={hasPendingQuestions}
            onSkipToPlan={() => {
              const qMsg = messages.find((m) => m.kind === "questions");
              return applyPlanFromAnswers(qMsg?.id ?? null, {}, true);
            }}
            onUpdatePlan={handleUpdatePlan}
            onChangePlanFocus={() => composerRef.current?.focus()}
            onBuildIt={handleBuildIt}
            building={streaming}
          />
        ) : null}

        {stageTab === "preview" ? (
          <div className="space-y-4">
            {buildRunning || showBuildTrace ? (
              <BuildTheater
                lens={lens}
                running={buildRunning}
                activeCode={buildActiveCode}
                completedCodes={buildCompletedCodes}
                repairApplied={buildRepairApplied}
                events={buildEvents}
                runTokens={buildRunTokens}
                sessionTokensUsed={sessionTokensUsed}
                sessionTokenCap={sessionTokenCap}
                onStop={() => abortRef.current?.abort()}
                onRunInBackground={() => {
                  backgroundRef.current = true;
                  toast.info(
                    "Build running in background — we will notify you when ready."
                  );
                }}
              />
            ) : null}

            {!buildRunning ? (
              <PreviewPanel
                projectName={project.name}
                htmlContent={files.find((f) => f.path === "index.html")?.content}
                lens={lens}
                onGoToPlan={() => setStageTab("plan")}
                onOpenInEditor={() => setStageTab("code")}
                onSendInspectPrompt={async (componentName, promptText) => {
                  await handleSendMessage(
                    `[Component: ${componentName}] ${promptText}`
                  );
                }}
                onFixError={async (errorMsg) => {
                  await handleSendMessage(`/fix ${errorMsg}`);
                }}
              />
            ) : null}
          </div>
        ) : null}

        {stageTab === "agents" ? (
          <AgentGraphPanel
            graph={project.agentGraph}
            onSaveGraph={async (nextGraph) => {
              const updated = await repo.update(project.id, {
                agentGraph: nextGraph,
              });
              setProject(updated);
            }}
          />
        ) : null}

        {stageTab === "code" ? (
          lens === "simple" ? (
            <EmptyState
              title="Code hidden in Simple lens"
              description="Switch to Studio or Code lens in the top bar whenever you want to inspect files and diffs."
            />
          ) : (
            <div className="space-y-3">
              {files.length === 0 ? (
                <EmptyState
                  title="No files generated yet"
                  description="Click Build it in the Plan tab to generate starter files."
                />
              ) : (
                files.map((file) => (
                  <div key={file.id} className="rounded-lg border">
                    <div className="border-b bg-secondary/40 px-3 py-1.5 font-mono text-xs font-medium">
                      {file.path}
                    </div>
                    <pre className="max-h-56 overflow-auto p-3 font-mono text-[11px] text-foreground">
                      {file.content}
                    </pre>
                  </div>
                ))
              )}
            </div>
          )
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-3">
      {/* Workspace Header */}
      <div className="workshop-card flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <Link
            href="/projects"
            aria-label="Back to projects"
            className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>

          {editingName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveName();
              }}
              className="flex items-center gap-1.5"
            >
              <Input
                aria-label="Edit project name"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="h-7 w-48 text-sm"
              />
              <Button type="submit" size="icon-xs" aria-label="Save name">
                <Check className="size-3.5" aria-hidden="true" />
              </Button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingName(true)}
              className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-sm font-semibold hover:bg-secondary"
            >
              <span className="truncate max-w-52">{project.name}</span>
              <Pencil className="size-3 text-muted-foreground" aria-hidden="true" />
            </button>
          )}

          <Badge variant="outline" className="gap-1 font-mono text-[10px]">
            <GitBranch className="size-3" aria-hidden="true" />
            {project.activeBranch}
          </Badge>

          <Badge variant="secondary" className="capitalize text-[10px]">
            {project.status}
          </Badge>
        </div>

        <div className="hidden lg:block">
          <LensSwitcher />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            href="/models"
            className="hidden sm:inline-flex items-center gap-1 rounded-full border bg-secondary/60 px-2.5 py-1 text-[11px] font-medium"
          >
            <Cpu className="size-3 text-primary" aria-hidden="true" />
            <span>{activeProvider === "mock" ? "Demo AI" : activeModelId}</span>
          </Link>

          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setRoadmapModal("Versions & Restore")}
          >
            <History className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Versions</span>
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setRoadmapModal("GitHub Sync & PR Pipeline")}
          >
            <GitBranch className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">GitHub</span>
          </Button>
          <Button
            type="button"
            size="xs"
            onClick={() => setRoadmapModal("Deploy & Self-Host Bundle")}
          >
            <Rocket className="size-3.5" aria-hidden="true" />
            <span>Deploy</span>
          </Button>
        </div>
      </div>

      {isDesktop ? (
        /* Desktop Resizable Split Panes */
        <div>
          <Group orientation="horizontal" className="min-h-[540px] gap-1">
            <Panel defaultSize="38%" minSize="24%">
              <ChatPanel
                messages={messages}
                lens={lens}
                streaming={streaming}
                composerRef={composerRef}
                onSendMessage={handleSendMessage}
                onStopStream={() => abortRef.current?.abort()}
                onAnswerQuestions={(msgId, ans) =>
                  applyPlanFromAnswers(msgId, ans, false)
                }
                onSkipQuestions={(msgId) =>
                  applyPlanFromAnswers(msgId, {}, true)
                }
              />
            </Panel>
            <Separator className="w-1.5 rounded-full bg-border hover:bg-primary/50 transition-colors" />
            <Panel defaultSize="62%" minSize="35%">
              {stageContent}
            </Panel>
          </Group>
        </div>
      ) : (
        /* Mobile Tabbed View */
        <div className="space-y-3">
          <Tabs
            value={mobileView}
            onValueChange={(v) => {
              const next = v as "chat" | "preview" | "plan";
              setMobileView(next);
              if (next === "preview") setStageTab("preview");
              if (next === "plan") setStageTab("plan");
            }}
          >
            <TabsList className="w-full">
              <TabsTrigger value="chat" className="flex-1 text-xs">
                Chat
              </TabsTrigger>
              <TabsTrigger value="preview" className="flex-1 text-xs">
                Preview
              </TabsTrigger>
              <TabsTrigger value="plan" className="flex-1 text-xs">
                Plan
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {mobileView === "chat" ? (
            <ChatPanel
              messages={messages}
              lens={lens}
              streaming={streaming}
              composerRef={composerRef}
              onSendMessage={handleSendMessage}
              onStopStream={() => abortRef.current?.abort()}
              onAnswerQuestions={(msgId, ans) =>
                applyPlanFromAnswers(msgId, ans, false)
              }
              onSkipQuestions={(msgId) => applyPlanFromAnswers(msgId, {}, true)}
            />
          ) : (
            stageContent
          )}
        </div>
      )}

      {/* Roadmap Modal for GitHub/Deploy/Versions until S8 */}
      <Dialog
        open={roadmapModal !== null}
        onOpenChange={(open) => !open && setRoadmapModal(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{roadmapModal}</DialogTitle>
            <DialogDescription>
              Simulated &amp; roadmap workspace flow.
            </DialogDescription>
          </DialogHeader>
          {roadmapModal ? (
            <RoadmapCard
              feature={roadmapModal}
              promise="Full simulated GitHub sync, self-host zip export, and version restore activate in step S8."
              showBackHome={false}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
