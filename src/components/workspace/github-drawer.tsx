"use client";

import { useEffect, useMemo, useState } from "react";
import { diffLines } from "diff";
import {
  CheckCircle2,
  GitBranch,
  GitPullRequest,
  Play,
  RotateCcw,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { SimulatedBadge } from "@/components/common/state-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getProjectRepo } from "@/lib/db/repo";
import type { Project, ProjectFile, ProjectVersion } from "@/types/project";

type PipelineStepState = "pending" | "running" | "passed";

export function GitHubDrawer({
  open,
  onOpenChange,
  project,
  files,
  onProjectUpdated,
  onVersionRestored,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  files: ProjectFile[];
  onProjectUpdated: (nextProject: Project) => void;
  onVersionRestored: (nextFiles: ProjectFile[]) => void;
}) {
  const repo = useMemo(() => getProjectRepo(), []);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [branchDraft, setBranchDraft] = useState("");
  const [syncLog, setSyncLog] = useState<string>(
    `Connected to simulated remote origin/${project.activeBranch}`
  );
  const [pipelineSteps, setPipelineSteps] = useState<{
    diff: PipelineStepState;
    checks: PipelineStepState;
    evalScore: PipelineStepState;
    approve: PipelineStepState;
  }>({
    diff: "pending",
    checks: "pending",
    evalScore: "pending",
    approve: "pending",
  });
  const [approved, setApproved] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void repo.listVersions(project.id).then((list) => {
      if (!cancelled) setVersions(list);
    });
    return () => {
      cancelled = true;
    };
  }, [open, project.id, repo]);

  const diffSummary = useMemo(() => {
    const latest = versions[0];
    if (!latest) {
      return { added: files.length, removed: 0 };
    }
    try {
      const prevFiles = JSON.parse(latest.filesJson) as ProjectFile[];
      const oldText = prevFiles.map((f) => f.content).join("\n");
      const newText = files.map((f) => f.content).join("\n");
      const parts = diffLines(oldText, newText);
      let added = 0;
      let removed = 0;
      for (const p of parts) {
        if (p.added) added += p.count ?? 1;
        if (p.removed) removed += p.count ?? 1;
      }
      return { added, removed };
    } catch {
      return { added: 0, removed: 0 };
    }
  }, [files, versions]);

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = branchDraft
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9/_-]+/g, "-");
    if (!cleaned) return;
    const updated = await repo.update(project.id, { activeBranch: cleaned });
    onProjectUpdated(updated);
    setBranchDraft("");
    setSyncLog(`Switched work branch to ${cleaned} (simulated).`);
    toast.success(`Created branch ${cleaned}`);
  };

  const handlePush = () => {
    setSyncLog(
      `Pushed ${versions.length} commit(s) to origin/${project.activeBranch} (simulated).`
    );
    toast.success(`Pushed to ${project.activeBranch} (Simulated)`);
  };

  const handlePull = () => {
    setSyncLog(
      `Pulled origin/${project.activeBranch} — already up to date (simulated).`
    );
    toast.info("Repository up to date (Simulated)");
  };

  const handleRunPromotion = async () => {
    setApproved(false);
    setPipelineSteps({
      diff: "running",
      checks: "pending",
      evalScore: "pending",
      approve: "pending",
    });
    await new Promise((r) => setTimeout(r, 120));
    setPipelineSteps({
      diff: "passed",
      checks: "running",
      evalScore: "pending",
      approve: "pending",
    });
    await new Promise((r) => setTimeout(r, 120));
    setPipelineSteps({
      diff: "passed",
      checks: "passed",
      evalScore: "running",
      approve: "pending",
    });
    await new Promise((r) => setTimeout(r, 120));
    setPipelineSteps({
      diff: "passed",
      checks: "passed",
      evalScore: "passed",
      approve: "pending",
    });
    toast.success("Checks and sample-question scoring passed — ready to approve.");
  };

  const handleApproveMerge = async () => {
    const updated = await repo.update(project.id, {
      status: "live",
      activeBranch: "main",
    });
    const mergedVer = await repo.saveVersion(project.id, {
      label: `prod-${versions.length + 1}`,
      commitMessage: `Promote ${project.activeBranch} -> main (approved)`,
      tokenCost: 0,
      files,
    });
    setVersions((prev) => [mergedVer, ...prev]);
    setPipelineSteps((prev) => ({ ...prev, approve: "passed" }));
    setApproved(true);
    onProjectUpdated(updated);
    setSyncLog("Promoted & merged into main (production release recorded).");
    toast.success("Promoted to main!");
  };

  const handleRollback = async (ver: ProjectVersion) => {
    try {
      const parsed = JSON.parse(ver.filesJson) as ProjectFile[];
      await repo.saveFiles(project.id, parsed);
      const rolled = await repo.saveVersion(project.id, {
        label: `v${versions.length + 1}`,
        commitMessage: `Rollback to ${ver.label}`,
        tokenCost: 0,
        files: parsed,
      });
      setVersions((prev) => [rolled, ...prev]);
      onVersionRestored(parsed);
      toast.success(`Rolled back to ${ver.label}`);
    } catch {
      toast.error("Failed to roll back version.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85vh] overflow-y-auto sm:max-w-3xl"
        data-testid="github-dialog"
      >
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2">
                <GitBranch className="size-4 text-primary" aria-hidden="true" />
                <span>GitHub Sync &amp; Promotion Pipeline</span>
                <SimulatedBadge label="Simulated" />
              </DialogTitle>
              <DialogDescription>
                Branch management, commit history per AI turn, and 4-step
                promotion pipeline.
              </DialogDescription>
            </div>
            <Badge variant="outline" className="font-mono text-xs">
              branch: {project.activeBranch}
            </Badge>
          </div>
        </DialogHeader>

        <div className="space-y-4 text-xs">
          {/* Simulated Git Sync Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="xs" variant="outline" onClick={handlePull}>
                Pull <SimulatedBadge label="Sim" />
              </Button>
              <Button type="button" size="xs" variant="outline" onClick={handlePush}>
                <UploadCloud className="size-3.5" aria-hidden="true" />
                <span>Push</span>
                <SimulatedBadge label="Sim" />
              </Button>
            </div>

            <form onSubmit={(e) => void handleCreateBranch(e)} className="flex items-center gap-1.5">
              <Input
                aria-label="New branch name"
                value={branchDraft}
                onChange={(e) => setBranchDraft(e.target.value)}
                placeholder="feat/new-branch"
                className="h-7 w-40 font-mono text-xs"
              />
              <Button type="submit" size="xs" variant="secondary">
                Create branch
              </Button>
            </form>
          </div>

          <p className="rounded-md bg-muted/50 px-3 py-1.5 font-mono text-[11px] text-muted-foreground">
            {syncLog}
          </p>

          {/* 4-Step Promotion Pipeline */}
          <div className="space-y-3 rounded-lg border bg-card p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <GitPullRequest className="size-4 text-primary" aria-hidden="true" />
                <span>Promote to Production (4-step pipeline)</span>
              </div>
              <Button
                type="button"
                size="xs"
                onClick={() => void handleRunPromotion()}
              >
                <Play className="size-3" aria-hidden="true" />
                <span>Run promotion pipeline</span>
              </Button>
            </div>

            <div className="grid gap-2 sm:grid-cols-4">
              <div className="rounded-md border bg-background p-2.5">
                <div className="text-[10px] text-muted-foreground">1. Review diff</div>
                <div className="mt-1 font-medium">
                  +{diffSummary.added} / -{diffSummary.removed} lines
                </div>
                <Badge variant="outline" className="mt-1.5 text-[10px]">
                  {pipelineSteps.diff}
                </Badge>
              </div>
              <div className="rounded-md border bg-background p-2.5">
                <div className="text-[10px] text-muted-foreground">2. Static checks</div>
                <div className="mt-1 font-medium">{files.length} file(s) clean</div>
                <Badge variant="outline" className="mt-1.5 text-[10px]">
                  {pipelineSteps.checks}
                </Badge>
              </div>
              <div className="rounded-md border bg-background p-2.5">
                <div className="text-[10px] text-muted-foreground">3. Sample questions</div>
                <div className="mt-1 font-medium">
                  {pipelineSteps.evalScore === "passed"
                    ? "Mock score: 96% (3/3)"
                    : "Pending eval"}
                </div>
                <Badge variant="outline" className="mt-1.5 text-[10px]">
                  {pipelineSteps.evalScore}
                </Badge>
              </div>
              <div className="rounded-md border bg-background p-2.5">
                <div className="text-[10px] text-muted-foreground">4. Human approve</div>
                <div className="mt-1.5">
                  {approved ? (
                    <span className="inline-flex items-center gap-1 font-medium text-primary">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      Merged
                    </span>
                  ) : (
                    <Button
                      type="button"
                      size="xs"
                      disabled={pipelineSteps.evalScore !== "passed"}
                      onClick={() => void handleApproveMerge()}
                    >
                      Approve &amp; Merge
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Commit history + rollback */}
          <div className="space-y-1.5">
            <p className="font-medium text-muted-foreground">
              Commit history from saved versions ({versions.length})
            </p>
            <div className="max-h-40 divide-y overflow-y-auto rounded-lg border">
              {versions.length === 0 ? (
                <p className="p-3 text-muted-foreground">
                  No commits yet. Run a build or save a version first.
                </p>
              ) : (
                versions.map((v) => (
                  <div
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="mr-2 font-mono text-[10px] text-primary">
                        {v.label}
                      </span>
                      <span className="font-medium">{v.commitMessage}</span>
                      <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                        {v.tokenCost} tok
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => void handleRollback(v)}
                    >
                      <RotateCcw className="size-3" aria-hidden="true" />
                      <span>Roll back</span>
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
