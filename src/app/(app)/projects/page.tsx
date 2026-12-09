"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  FolderPlus,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/common/state-view";
import { getProjectRepo } from "@/lib/db/repo";
import { APP_TEMPLATES } from "@/lib/templates";
import type { Project, ProjectScope, ProjectStatus } from "@/types/project";

export default function ProjectsPage() {
  const router = useRouter();
  const repo = useMemo(() => getProjectRepo(), []);

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProjectStatus>("all");
  const [showArchived, setShowArchived] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Create dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newScope, setNewScope] = useState<ProjectScope>("agentic_app");
  const [newTemplateId, setNewTemplateId] = useState<string>("");
  const [creating, setCreating] = useState(false);

  // Rename & Delete dialog states
  const [renameTarget, setRenameTarget] = useState<Project | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  const fetchProjects = useCallback(async () => {
    return repo.list({ includeArchived: true });
  }, [repo]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProjects(await fetchProjects());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load projects.");
    } finally {
      setLoading(false);
    }
  }, [fetchProjects]);

  useEffect(() => {
    let cancelled = false;
    void fetchProjects()
      .then((rows) => {
        if (!cancelled) {
          setProjects(rows);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load projects."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchProjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (!showArchived && p.archived) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [projects, search, showArchived, statusFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error("Enter a project name.");
      return;
    }
    setCreating(true);
    try {
      const created = await repo.create({
        name: newName.trim(),
        description: newDesc.trim(),
        scope: newScope,
        templateId: newTemplateId || undefined,
      });
      setCreateOpen(false);
      setNewName("");
      setNewDesc("");
      setNewTemplateId("");
      toast.success(`Created "${created.name}"`);
      await reload();
      router.push(`/p/${created.id}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create project."
      );
    } finally {
      setCreating(false);
    }
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    try {
      await repo.update(renameTarget.id, { name: renameValue.trim() });
      toast.success("Project renamed.");
      setRenameTarget(null);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rename failed.");
    }
  };

  const handleToggleArchive = async (project: Project) => {
    try {
      await repo.update(project.id, { archived: !project.archived });
      toast.success(project.archived ? "Project restored." : "Project archived.");
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await repo.delete(deleteTarget.id);
      toast.success(`Deleted "${deleteTarget.name}".`);
      setDeleteTarget(null);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="text-sm text-muted-foreground">
            Stored via{" "}
            <span className="font-mono text-xs text-foreground">
              {repo.mode === "supabase" ? "Supabase Postgres" : "Local IndexedDB"}
            </span>
            . Create, rename, archive, or launch any workspace.
          </p>
        </div>

        <Button type="button" onClick={() => setCreateOpen(true)} className="gap-1.5">
          <Plus className="size-4" aria-hidden="true" />
          <span>New project</span>
        </Button>
      </div>

      {/* Filters & View Controls */}
      <div className="workshop-card flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="relative flex-1 min-w-52">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="Search projects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="pl-8"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "draft", "building", "live"] as const).map((status) => (
            <Button
              key={status}
              type="button"
              size="xs"
              variant={statusFilter === status ? "default" : "outline"}
              onClick={() => setStatusFilter(status)}
              className="capitalize"
            >
              {status}
            </Button>
          ))}

          <Button
            type="button"
            size="xs"
            variant={showArchived ? "secondary" : "outline"}
            onClick={() => setShowArchived((v) => !v)}
          >
            {showArchived ? "Hiding? No · Showing archived" : "Show archived"}
          </Button>

          <div className="ml-1 flex items-center rounded-md border p-0.5">
            <Button
              type="button"
              size="icon-xs"
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              aria-label="Grid view"
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon-xs"
              variant={viewMode === "list" ? "secondary" : "ghost"}
              aria-label="List view"
              onClick={() => setViewMode("list")}
            >
              <List className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <LoadingState title="Loading your projects" />
      ) : error ? (
        <ErrorState
          title="Could not load projects"
          description={error}
          onRetry={() => void reload()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderPlus className="size-5" aria-hidden="true" />}
          title={projects.length === 0 ? "No projects yet" : "No matching projects"}
          description={
            projects.length === 0
              ? "Start from a prompt on Home or create a project from one of the 6 starter templates."
              : "Try clearing your search filter or showing archived projects."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => setCreateOpen(true)}
              >
                New project
              </Button>
              <Link
                href="/home"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Go to Home composer
              </Link>
            </div>
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => (
            <Card key={project.id} className="workshop-card flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="truncate text-base">
                    {project.name}
                  </CardTitle>
                  <div className="flex items-center gap-1 shrink-0">
                    {project.archived ? (
                      <Badge variant="outline">Archived</Badge>
                    ) : null}
                    <Badge
                      variant={
                        project.status === "live"
                          ? "default"
                          : project.status === "building"
                            ? "secondary"
                            : "outline"
                      }
                      className="capitalize"
                    >
                      {project.status}
                    </Badge>
                  </div>
                </div>
                <CardDescription className="line-clamp-2 text-xs">
                  {project.description || "No description"}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span className="font-mono">{project.framework}</span>
                  <span>{new Date(project.updatedAt).toLocaleDateString()}</span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t pt-3">
                  <Link
                    href={`/p/${project.id}`}
                    className={buttonVariants({ size: "xs" })}
                  >
                    <span>Open</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </Link>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={`Rename ${project.name}`}
                      onClick={() => {
                        setRenameTarget(project);
                        setRenameValue(project.name);
                      }}
                    >
                      <Pencil className="size-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={
                        project.archived
                          ? `Unarchive ${project.name}`
                          : `Archive ${project.name}`
                      }
                      onClick={() => void handleToggleArchive(project)}
                    >
                      {project.archived ? (
                        <ArchiveRestore className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Archive className="size-3.5" aria-hidden="true" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={`Delete ${project.name}`}
                      onClick={() => setDeleteTarget(project)}
                    >
                      <Trash2
                        className="size-3.5 text-destructive"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="workshop-card divide-y">
          {filtered.map((project) => (
            <div
              key={project.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="truncate font-semibold text-sm">
                    {project.name}
                  </span>
                  <Badge variant="outline" className="capitalize text-[10px]">
                    {project.status}
                  </Badge>
                  {project.archived ? (
                    <Badge variant="secondary" className="text-[10px]">
                      Archived
                    </Badge>
                  ) : null}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {project.description || "No description"}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <Link
                  href={`/p/${project.id}`}
                  className={buttonVariants({ size: "xs" })}
                >
                  Open
                </Link>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Rename ${project.name}`}
                  onClick={() => {
                    setRenameTarget(project);
                    setRenameValue(project.name);
                  }}
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={
                    project.archived
                      ? `Unarchive ${project.name}`
                      : `Archive ${project.name}`
                  }
                  onClick={() => void handleToggleArchive(project)}
                >
                  {project.archived ? (
                    <ArchiveRestore className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Archive className="size-3.5" aria-hidden="true" />
                  )}
                </Button>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Delete ${project.name}`}
                  onClick={() => setDeleteTarget(project)}
                >
                  <Trash2
                    className="size-3.5 text-destructive"
                    aria-hidden="true"
                  />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create project</DialogTitle>
            <DialogDescription>
              Start blank or seed with one of the 6 starter templates.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
            <div className="space-y-1">
              <label htmlFor="new-project-name" className="text-xs font-medium">
                Project name
              </label>
              <Input
                id="new-project-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Support Triage Desk"
                required
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="new-project-desc" className="text-xs font-medium">
                Description
              </label>
              <Input
                id="new-project-desc"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="What should this agentic app do?"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="new-project-scope" className="text-xs font-medium">
                Scope
              </label>
              <select
                id="new-project-scope"
                value={newScope}
                onChange={(e) => setNewScope(e.target.value as ProjectScope)}
                className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm"
              >
                <option value="agentic_app">Agentic app</option>
                <option value="agent_backend">Agent backend only</option>
                <option value="import_existing">Import existing</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="new-project-tpl" className="text-xs font-medium">
                Starter template (optional)
              </label>
              <select
                id="new-project-tpl"
                value={newTemplateId}
                onChange={(e) => {
                  setNewTemplateId(e.target.value);
                  const tpl = APP_TEMPLATES.find((t) => t.id === e.target.value);
                  if (tpl && !newName.trim()) {
                    setNewName(tpl.name);
                    setNewDesc(tpl.tagline);
                  }
                }}
                className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm"
              >
                <option value="">Blank project</option>
                {APP_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.badge})
                  </option>
                ))}
              </select>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? "Creating..." : "Create project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Rename Dialog */}
      <Dialog
        open={renameTarget !== null}
        onOpenChange={(open) => !open && setRenameTarget(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename project</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void handleRename(e)} className="space-y-3">
            <Input
              aria-label="New project name"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              required
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save name</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              This removes &ldquo;{deleteTarget?.name}&rdquo; and its local
              versions, files, and messages from this browser.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleDelete()}
            >
              Delete project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
