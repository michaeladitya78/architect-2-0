"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Layers,
  Rocket,
  Server,
} from "lucide-react";
import { toast } from "sonner";
import { RoadmapCard } from "@/components/common/roadmap-card";
import { SimulatedBadge } from "@/components/common/state-view";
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
import { getDb } from "@/lib/db";
import { getProjectRepo } from "@/lib/db/repo";
import {
  createSelfHostZip,
  SELF_HOST_ENV_EXAMPLE,
} from "@/lib/deploy/bundle";
import type { Project, ProjectFile } from "@/types/project";

const PIPELINE_STAGES = ["Build", "Checks", "Release", "Live"] as const;

export function DeployModal({
  open,
  onOpenChange,
  project,
  files,
  onPublished,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  files: ProjectFile[];
  onPublished: (updated: Project) => void;
}) {
  const repo = useMemo(() => getProjectRepo(), []);
  const [publishing, setPublishing] = useState(false);
  const [stageIdx, setStageIdx] = useState<number>(-1);
  const [liveUrl, setLiveUrl] = useState<string | null>(null);
  const [zipDownloaded, setZipDownloaded] = useState(false);
  const [showFreeChecklist, setShowFreeChecklist] = useState(false);

  const handlePublishArchitect = async () => {
    setPublishing(true);
    setLiveUrl(null);
    for (let i = 0; i < PIPELINE_STAGES.length; i++) {
      setStageIdx(i);
      await new Promise((r) => setTimeout(r, 150));
    }

    const url = `/live/${project.slug}`;
    await getDb().deployments.put({
      id: `dep-${project.id}`,
      projectId: project.id,
      target: "architect",
      status: "live",
      url,
      logs: [
        "Build: bundled HTML/CSS/JS preview artifact",
        "Checks: HTML syntax + iframe bridge verified",
        `Release: published showcase endpoint ${url}`,
        "Live: serving latest build version",
      ],
      createdAt: new Date().toISOString(),
    });

    const updated = await repo.update(project.id, { status: "live" });
    onPublished(updated);
    setLiveUrl(url);
    setPublishing(false);
    toast.success("Published on Architect (Showcase Hosting)");
  };

  const handleDownloadSelfHostZip = async () => {
    const zip = await createSelfHostZip(project, files);
    const blob = await zip.generateAsync({ type: "blob" });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = dlUrl;
    a.download = `${project.slug}-self-host.zip`;
    a.click();
    URL.revokeObjectURL(dlUrl);
    setZipDownloaded(true);
    toast.success(`Downloaded ${project.slug}-self-host.zip`);
  };

  const copyEnvExample = async () => {
    try {
      await navigator.clipboard.writeText(SELF_HOST_ENV_EXAMPLE);
      toast.success("Copied .env.example to clipboard");
    } catch {
      toast.info("Clipboard blocked — copy from preview below.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[88vh] overflow-y-auto sm:max-w-4xl"
        data-testid="deploy-dialog"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Rocket className="size-4 text-primary" aria-hidden="true" />
            <span>Deploy {project.name}</span>
          </DialogTitle>
          <DialogDescription>
            Choose showcase publishing, a free community stack guide, or download
            a runnable Docker self-host bundle.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-3">
          {/* Card 1: Publish on Architect */}
          <Card className="workshop-card flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">Publish on Architect</CardTitle>
                <SimulatedBadge label="Simulated" />
              </div>
              <CardDescription className="text-xs">
                One-click showcase release served at{" "}
                <code className="font-mono text-[11px]">
                  /live/{project.slug}
                </code>
                .
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {stageIdx >= 0 ? (
                <div className="space-y-1.5 rounded-lg border bg-muted/40 p-2.5">
                  {PIPELINE_STAGES.map((stage, i) => (
                    <div key={stage} className="flex items-center justify-between">
                      <span>{stage}</span>
                      <Badge
                        variant={i <= stageIdx ? "secondary" : "outline"}
                        className="text-[10px]"
                      >
                        {i < stageIdx || (!publishing && liveUrl)
                          ? "done"
                          : i === stageIdx
                            ? "running"
                            : "pending"}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : null}

              {liveUrl ? (
                <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-2.5">
                  <div className="flex items-center gap-1.5 font-medium text-primary">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>Live URL ready</span>
                  </div>
                  <Link
                    href={liveUrl}
                    target="_blank"
                    className="inline-flex items-center gap-1 font-mono text-[11px] underline"
                  >
                    <span>{liveUrl}</span>
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </Link>
                </div>
              ) : null}

              <Button
                type="button"
                size="sm"
                className="w-full"
                disabled={publishing}
                onClick={() => void handlePublishArchitect()}
              >
                {publishing ? "Publishing..." : liveUrl ? "Republish live" : "Publish live"}
              </Button>
            </CardContent>
          </Card>

          {/* Card 2: Free Stack Guide */}
          <Card className="workshop-card flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">Free Stack Guide</CardTitle>
                <Badge variant="outline" className="text-[10px]">
                  Zero cost
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Step-by-step free-tier hosting across Vercel, Supabase, and local
                Ollama.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <ul className="space-y-1.5 text-muted-foreground">
                <li>1. Frontend: Vercel Hobby / Cloudflare Pages</li>
                <li>2. Database: Supabase Free (RLS enabled)</li>
                <li>3. Agents: Local Ollama or free API keys</li>
              </ul>

              {showFreeChecklist ? (
                <div className="space-y-1.5 rounded-lg border bg-background p-2">
                  <pre className="overflow-x-auto font-mono text-[10px] text-muted-foreground">
                    {SELF_HOST_ENV_EXAMPLE}
                  </pre>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => void copyEnvExample()}
                  >
                    <Copy className="size-3" aria-hidden="true" />
                    <span>Copy .env.example</span>
                  </Button>
                </div>
              ) : null}

              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-full"
                onClick={() => setShowFreeChecklist((v) => !v)}
              >
                <Layers className="size-3.5" aria-hidden="true" />
                <span>{showFreeChecklist ? "Hide guide" : "Open guide"}</span>
              </Button>
            </CardContent>
          </Card>

          {/* Card 3: Self-Host Zip Bundle (REAL download) */}
          <Card className="workshop-card flex flex-col justify-between">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm">Self-Host Bundle</CardTitle>
                <Badge variant="secondary" className="text-[10px]">
                  Real Zip
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Download <code className="font-mono text-[11px]">.zip</code> with
                Docker Compose, Dockerfile, .env.example, and app source.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="rounded-lg border bg-muted/40 p-2.5 font-mono text-[11px] text-muted-foreground">
                <div>docker-compose.yml</div>
                <div>Dockerfile</div>
                <div>.env.example</div>
                <div>README.md</div>
                <div>app/ ({files.length} file(s))</div>
              </div>

              {zipDownloaded ? (
                <p className="text-[11px] font-medium text-primary">
                  Bundle downloaded ({project.slug}-self-host.zip).
                </p>
              ) : null}

              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() => void handleDownloadSelfHostZip()}
              >
                <Download className="size-3.5" aria-hidden="true" />
                <span>Download self-host zip</span>
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <RoadmapCard
            feature="Firecracker MicroVM Sandboxes"
            promise="Managed E2B / self-hosted Firecracker execution for arbitrary Python and Node agents."
            showBackHome={false}
          />
          <RoadmapCard
            feature="Team Collaboration & Billing"
            promise="Shared multiplayer workspaces, organization seats, and usage metering."
            showBackHome={false}
          />
        </div>
        <div className="flex items-center justify-end gap-2 text-[11px] text-muted-foreground">
          <Server className="size-3.5" aria-hidden="true" />
          <span>Showcase mode stores live releases locally in IndexedDB.</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
