"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { RoadmapCard } from "@/components/common/roadmap-card";
import { LoadingState, SimulatedBadge } from "@/components/common/state-view";
import { Button } from "@/components/ui/button";
import { ensureSeededDemoData, getDb } from "@/lib/db";
import { injectPreviewBridge } from "@/lib/preview/bridge";
import type { Project, ProjectFile } from "@/types/project";

export function LiveAppViewer({ slug }: { slug: string }) {
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<Project | null>(null);
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const db = getDb();
        await ensureSeededDemoData(db, { seedProjects: true });
        const allDeployments = await db.deployments.toArray();
        const deployment = allDeployments.find((d) => d.url === `/live/${slug}`);
        const proj = deployment
          ? await db.projects.get(deployment.projectId)
          : await db.projects.where("slug").equals(slug).first();

        if (!proj) {
          if (!cancelled) {
            setProject(null);
            setHtml(null);
          }
          return;
        }

        const files: ProjectFile[] = await db.projectFiles
          .where("projectId")
          .equals(proj.id)
          .toArray();
        const entry =
          files.find((f) => f.path.endsWith("index.html")) ?? files[0];

        if (!cancelled) {
          setProject(proj);
          setHtml(entry ? injectPreviewBridge(entry.content) : null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return <LoadingState title={`Loading live release /live/${slug}`} />;
  }

  if (!project || !html) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 py-8">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              Live App: <span className="font-mono text-lg">{slug}</span>
            </h1>
            <SimulatedBadge label="Showcase Hosting" />
          </div>
          <p className="text-sm text-muted-foreground">
            No published showcase build found yet for this slug.
          </p>
        </div>

        <RoadmapCard
          feature={`Published Host Route (/live/${slug})`}
          promise="Open any project workspace, click Deploy -> Publish live, and this route will render your live sandboxed app."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-semibold">{project.name}</h1>
          <SimulatedBadge label="Showcase Hosting" />
          <span className="font-mono text-xs text-muted-foreground">
            /live/{slug}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/p/${project.id}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-card px-3 text-xs font-medium hover:bg-muted"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Open in Workspace</span>
          </Link>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              const blob = new Blob([html], { type: "text/html" });
              window.open(URL.createObjectURL(blob), "_blank", "noopener");
            }}
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span>Open standalone</span>
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-background shadow-sm">
        <iframe
          title={`Live release ${project.name}`}
          sandbox="allow-scripts"
          srcDoc={html}
          className="h-[72vh] w-full bg-white"
        />
      </div>
    </div>
  );
}
