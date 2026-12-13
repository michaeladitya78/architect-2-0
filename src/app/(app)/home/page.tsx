"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Cpu,
  FolderGit2,
  Paperclip,
  Plug,
  Sparkles,
  WifiOff,
  X,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SimulatedBadge,
} from "@/components/common/state-view";
import { RoadmapCard } from "@/components/common/roadmap-card";
import { getProjectRepo } from "@/lib/db/repo";
import { generateClarifyingQuestions } from "@/lib/harness/plan-generator";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { APP_TEMPLATES } from "@/lib/templates";
import { cn } from "@/lib/utils";
import type { Project, ProjectScope } from "@/types/project";

const PLACEHOLDER_EXAMPLES = [
  "Build a customer dispute triage agent that verifies refund policies before drafting replies...",
  "Create an HR policy assistant that cites exact employee handbook sections...",
  "Build a sales lead qualifier that scores inbound demos and drafts outreach...",
];

const SCOPE_OPTIONS: Array<{ id: ProjectScope; label: string }> = [
  { id: "agentic_app", label: "Agentic app" },
  { id: "agent_backend", label: "Agent backend only" },
  { id: "import_existing", label: "Import existing" },
];

export default function HomePage() {
  const router = useRouter();
  const repo = useMemo(() => getProjectRepo(), []);
  const activeProvider = useWorkspaceUIStore((s) => s.activeProvider);
  const activeModelId = useWorkspaceUIStore((s) => s.activeModelId);

  const [prompt, setPrompt] = useState("");
  const [scope, setScope] = useState<ProjectScope>("agentic_app");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [recentProjects, setRecentProjects] = useState<Project[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [recentError, setRecentError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % PLACEHOLDER_EXAMPLES.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const syncOnline = () => setIsOffline(!navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  const loadRecent = useMemo(
    () => async () => {
      const list = await repo.list();
      return list.slice(0, 6);
    },
    [repo]
  );

  useEffect(() => {
    let cancelled = false;
    void loadRecent()
      .then((rows) => {
        if (!cancelled) {
          setRecentProjects(rows);
          setRecentError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setRecentError(
            err instanceof Error ? err.message : "Failed to load recent projects."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRecent(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadRecent]);

  const handleTextareaChange = (val: string) => {
    setPrompt(val);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(220, textareaRef.current.scrollHeight)}px`;
    }
  };

  const submitPrompt = async () => {
    const clean = prompt.trim();
    if (!clean) {
      toast.error("Describe what you want to build first.", {
        description: "Type an idea or click one of the templates below.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const attachmentNote =
        attachments.length > 0
          ? ` (attached: ${attachments.join(", ")})`
          : "";
      const projectName =
        clean.length > 44 ? `${clean.slice(0, 44).trim()}...` : clean;
      const created = await repo.create({
        name: projectName,
        description: `${clean}${attachmentNote}`,
        scope,
        initialPrompt: clean,
      });

      const questions = generateClarifyingQuestions(clean);
      await repo.addMessage(created.id, {
        role: "assistant",
        kind: "questions",
        content:
          "Before I draft the plan, confirm up to 3 quick choices (or skip and let me decide):",
        payloadJson: JSON.stringify({ questions, answered: false, skipped: false }),
      });

      toast.success("Workspace ready", {
        description: "Answer the quick questions or skip straight to the plan.",
      });
      router.push(`/p/${created.id}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create project."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenTemplate = async (templateId: string) => {
    const seededId = `seed-${templateId}`;
    const existing = await repo.get(seededId);
    if (existing) {
      router.push(`/p/${existing.id}`);
      return;
    }
    const created = await repo.create({
      name:
        APP_TEMPLATES.find((t) => t.id === templateId)?.name ??
        "Template App",
      description:
        APP_TEMPLATES.find((t) => t.id === templateId)?.tagline ?? "",
      scope: "agentic_app",
      templateId,
    });
    router.push(`/p/${created.id}`);
  };

  const modelLabel =
    activeProvider === "mock"
      ? "Demo AI"
      : activeProvider === "ollama"
        ? `Local · ${activeModelId}`
        : `${activeProvider} · ${activeModelId}`;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {isOffline ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-warn/40 bg-warn/10 px-3.5 py-2 text-xs text-foreground"
        >
          <WifiOff className="size-4 text-warn" aria-hidden="true" />
          <span>
            You are offline — Showcase Mode continues locally using IndexedDB and
            Demo AI.
          </span>
        </div>
      ) : null}

      {/* Hero Composer (max 760px) */}
      <section className="mx-auto max-w-[760px] space-y-4 pt-2">
        <div className="space-y-1.5 text-center">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            What do you want to build today?
          </h1>
          <p className="text-sm text-muted-foreground">
            Describe an agentic app in plain English. Switch anytime between
            Simple, Studio, and Code lenses.
          </p>
        </div>

        {/* Scope chips */}
        <div
          role="radiogroup"
          aria-label="Project scope"
          className="flex flex-wrap items-center justify-center gap-2"
        >
          {SCOPE_OPTIONS.map((opt) => (
            <Button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={scope === opt.id}
              size="xs"
              variant={scope === opt.id ? "default" : "outline"}
              onClick={() => {
                setScope(opt.id);
                if (opt.id === "import_existing") setImportOpen(true);
              }}
              className="rounded-full"
            >
              {opt.label}
            </Button>
          ))}
        </div>

        <Card className="workshop-card">
          <CardContent className="space-y-3 p-4">
            <textarea
              ref={textareaRef}
              aria-label="Application prompt"
              rows={3}
              value={prompt}
              onChange={(e) => handleTextareaChange(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void submitPrompt();
                }
              }}
              placeholder={PLACEHOLDER_EXAMPLES[placeholderIdx]}
              className="w-full resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
            />

            {attachments.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {attachments.map((name) => (
                  <Badge
                    key={name}
                    variant="secondary"
                    className="gap-1 text-[11px]"
                  >
                    <span>{name}</span>
                    <button
                      type="button"
                      aria-label={`Remove attachment ${name}`}
                      onClick={() =>
                        setAttachments((prev) => prev.filter((x) => x !== name))
                      }
                    >
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </Badge>
                ))}
                <SimulatedBadge label="Names only (Simulated)" />
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []).map(
                      (f) => f.name
                    );
                    if (files.length > 0) {
                      setAttachments((prev) => [
                        ...new Set([...prev, ...files]),
                      ]);
                      toast.info("Attached file names (simulated in Showcase).");
                    }
                  }}
                />
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="size-3.5" aria-hidden="true" />
                  <span>Attach</span>
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => setImportOpen(true)}
                >
                  <FolderGit2 className="size-3.5" aria-hidden="true" />
                  <span>Import project</span>
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => setToolsOpen(true)}
                >
                  <Plug className="size-3.5" aria-hidden="true" />
                  <span>Connect tools</span>
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  href="/models"
                  className="inline-flex items-center gap-1 rounded-full border bg-secondary/70 px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-secondary"
                >
                  <Cpu className="size-3 text-primary" aria-hidden="true" />
                  <span>{modelLabel}</span>
                </Link>

                <Button
                  type="button"
                  size="sm"
                  disabled={submitting}
                  onClick={() => void submitPrompt()}
                  className="gap-1.5"
                >
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  <span>{submitting ? "Creating..." : "Build"}</span>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Templates Row (6 B5 templates) */}
      <section aria-labelledby="templates-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="templates-heading" className="text-base font-semibold">
              Start from a template
            </h2>
            <p className="text-xs text-muted-foreground">
              Pre-configured agent graphs, plans, and runnable previews.
            </p>
          </div>
          <Badge variant="outline" className="text-[11px]">
            6 templates
          </Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {APP_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => void handleOpenTemplate(tpl.id)}
              className="workshop-card motion-control flex flex-col justify-between gap-3 p-4 text-left hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {tpl.name}
                  </span>
                  <Badge variant="secondary" className="text-[10px]">
                    {tpl.badge}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {tpl.tagline}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                <span>Open template</span>
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Projects */}
      <section aria-labelledby="recent-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="recent-heading" className="text-base font-semibold">
            Recent projects
          </h2>
          <Link
            href="/projects"
            className="text-xs font-medium text-primary hover:underline"
          >
            View all
          </Link>
        </div>

        {loadingRecent ? (
          <LoadingState title="Loading recent projects" />
        ) : recentError ? (
          <ErrorState
            title="Could not load recent projects"
            description={recentError}
            onRetry={() => {
              setLoadingRecent(true);
              void loadRecent()
                .then(setRecentProjects)
                .finally(() => setLoadingRecent(false));
            }}
          />
        ) : recentProjects.length === 0 ? (
          <EmptyState
            title="No recent projects yet"
            description="Describe an app above or click a template to launch your first workspace."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recentProjects.map((project) => (
              <Card
                key={project.id}
                className={cn(
                  "workshop-card motion-control hover:border-primary/50"
                )}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="truncate text-sm">
                      {project.name}
                    </CardTitle>
                    <Badge
                      variant={
                        project.status === "live"
                          ? "default"
                          : project.status === "building"
                            ? "secondary"
                            : "outline"
                      }
                      className="capitalize text-[10px]"
                    >
                      {project.status}
                    </Badge>
                  </div>
                  <CardDescription className="truncate text-xs">
                    {new Date(project.updatedAt).toLocaleDateString()} ·{" "}
                    {project.framework}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <Link
                    href={`/p/${project.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <span>Open workspace</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Import Dialog (Roadmap / Simulated in Showcase) */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Import existing project</DialogTitle>
            <DialogDescription>
              GitHub repository import and zip ingestion status.
            </DialogDescription>
          </DialogHeader>
          <RoadmapCard
            feature="GitHub & Archive Import"
            promise="Public GitHub repository scanning and zip/code ingestion will light up in the GitHub integration step."
            showBackHome={false}
          />
        </DialogContent>
      </Dialog>

      {/* Connect Tools Dialog */}
      <Dialog open={toolsOpen} onOpenChange={setToolsOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Connect external tools</DialogTitle>
            <DialogDescription>
              Email, Slack, tickets, and OpenAPI REST connectors.
            </DialogDescription>
          </DialogHeader>
          <RoadmapCard
            feature="Live Tool Connectors"
            promise="OAuth and OpenAPI connector bindings are planned; simulated tool toggles are available inside the Agent drawer."
            showBackHome={false}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
