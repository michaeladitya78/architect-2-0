"use client";

import { useEffect, useMemo, useState } from "react";
import { diffLines } from "diff";
import { History, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, SimulatedBadge } from "@/components/common/state-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getProjectRepo } from "@/lib/db/repo";
import type { Project, ProjectFile, ProjectVersion } from "@/types/project";

function parseVersionFiles(version: ProjectVersion): ProjectFile[] {
  try {
    return JSON.parse(version.filesJson) as ProjectFile[];
  } catch {
    return [];
  }
}

export function VersionsDrawer({
  open,
  onOpenChange,
  project,
  currentFiles,
  onRestored,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  currentFiles: ProjectFile[];
  onRestored: (nextFiles: ProjectFile[], nextVersion: ProjectVersion) => void;
}) {
  const repo = useMemo(() => getProjectRepo(), []);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void repo
      .listVersions(project.id)
      .then((list) => {
        if (cancelled) return;
        setVersions(list);
        if (list.length > 0) {
          setSelectedId((prev) => prev ?? list[0]!.id);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, project.id, repo]);

  const selectedVersion = useMemo(
    () => versions.find((v) => v.id === selectedId) ?? versions[0] ?? null,
    [selectedId, versions]
  );

  const diffChunks = useMemo(() => {
    if (!selectedVersion) return [];
    const targetFiles = parseVersionFiles(selectedVersion);
    const oldHtml =
      targetFiles.find((f) => f.path.endsWith("index.html"))?.content ??
      targetFiles[0]?.content ??
      "";
    const newHtml =
      currentFiles.find((f) => f.path.endsWith("index.html"))?.content ??
      currentFiles[0]?.content ??
      "";
    return diffLines(oldHtml, newHtml).slice(0, 40);
  }, [currentFiles, selectedVersion]);

  const handleSaveSnapshot = async () => {
    const saved = await repo.saveVersion(project.id, {
      label: `v${versions.length + 1}`,
      commitMessage: "Manual workspace snapshot",
      tokenCost: 0,
      files: currentFiles,
    });
    setVersions((prev) => [saved, ...prev]);
    setSelectedId(saved.id);
    toast.success(`Saved snapshot ${saved.label}.`);
  };

  const handleRestore = async (version: ProjectVersion) => {
    const restoredFiles = parseVersionFiles(version).map((file) => ({
      ...file,
      updatedAt: new Date().toISOString(),
    }));
    await repo.saveFiles(project.id, restoredFiles);
    const newVersion = await repo.saveVersion(project.id, {
      label: `v${versions.length + 1}`,
      commitMessage: `Restore ${version.label} (${version.commitMessage})`,
      tokenCost: 0,
      files: restoredFiles,
    });
    setVersions((prev) => [newVersion, ...prev]);
    setSelectedId(newVersion.id);
    setConfirmRestoreId(null);
    onRestored(restoredFiles, newVersion);
    toast.success(`Restored ${version.label} as ${newVersion.label}.`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85vh] overflow-y-auto sm:max-w-3xl"
        data-testid="versions-dialog"
      >
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2">
                <History className="size-4 text-primary" aria-hidden="true" />
                <span>Version History &amp; Diff</span>
                <SimulatedBadge label="Local History" />
              </DialogTitle>
              <DialogDescription>
                Every AI turn and restore creates an immutable version snapshot.
              </DialogDescription>
            </div>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => void handleSaveSnapshot()}
            >
              <Save className="size-3.5" aria-hidden="true" />
              <span>Save snapshot</span>
            </Button>
          </div>
        </DialogHeader>

        {loading ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            Loading saved versions...
          </p>
        ) : versions.length === 0 ? (
          <EmptyState
            icon={<History className="size-5" aria-hidden="true" />}
            title="No versions recorded yet"
            description="Run a build or save a snapshot to track history and diff changes."
            action={
              <Button
                type="button"
                size="sm"
                onClick={() => void handleSaveSnapshot()}
              >
                Save first snapshot
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Saved snapshots ({versions.length})
              </p>
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {versions.map((ver) => {
                  const selected = selectedVersion?.id === ver.id;
                  const confirming = confirmRestoreId === ver.id;
                  return (
                    <div
                      key={ver.id}
                      className={`rounded-lg border p-2.5 text-xs ${
                        selected
                          ? "border-primary bg-primary/5"
                          : "border-border bg-card"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedId(ver.id)}
                          className="text-left focus-visible:outline-none"
                        >
                          <div className="flex items-center gap-1.5 font-medium">
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {ver.label}
                            </Badge>
                            <span>{ver.commitMessage}</span>
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-muted-foreground">
                            {new Date(ver.createdAt).toLocaleString()} ·{" "}
                            {ver.tokenCost.toLocaleString()} tok
                          </div>
                        </button>

                        {confirming ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="destructive"
                            onClick={() => void handleRestore(ver)}
                          >
                            Confirm restore
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => setConfirmRestoreId(ver.id)}
                          >
                            <RotateCcw className="size-3" aria-hidden="true" />
                            <span>Restore</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Diff vs current workspace ({selectedVersion?.label})
              </p>
              <div className="max-h-72 overflow-auto rounded-lg border bg-background p-2.5 font-mono text-[10px] leading-relaxed">
                {diffChunks.every((c) => !c.added && !c.removed) ? (
                  <p className="text-muted-foreground">
                    Identical to current workspace files.
                  </p>
                ) : (
                  diffChunks.map((part, idx) => (
                    <pre
                      key={idx}
                      className={
                        part.added
                          ? "bg-primary/15 text-primary"
                          : part.removed
                            ? "bg-destructive/15 text-destructive"
                            : "text-muted-foreground"
                      }
                    >
                      {part.value.slice(0, 400)}
                    </pre>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
