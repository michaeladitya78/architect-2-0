"use client";

import { Code2, Network, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { SimulatedBadge } from "@/components/common/state-view";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { LENS_OPTIONS } from "@/types/lens";

export function WorkspaceShellPreview({ projectId }: { projectId: string }) {
  const lens = useWorkspaceUIStore((s) => s.lens);
  const setLens = useWorkspaceUIStore((s) => s.setLens);
  const current = LENS_OPTIONS.find((item) => item.id === lens) ?? LENS_OPTIONS[0];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">
              Workspace: <span className="font-mono text-base">{projectId}</span>
            </h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-muted-foreground">
            Viewing through the{" "}
            <span className="font-medium text-foreground">{current.label}</span>{" "}
            lens ({current.shortHint}).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {LENS_OPTIONS.map((option) => (
            <Badge
              key={option.id}
              variant={lens === option.id ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => setLens(option.id)}
            >
              {option.label}
            </Badge>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="workshop-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              Simple Lens
            </CardTitle>
            <CardDescription>
              Plain-language chat, milestone progress, and live preview.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {lens === "simple"
              ? "Active lens: calm prompt & live app preview."
              : "Switch to Simple (Alt+1) to hide technical details."}
          </CardContent>
        </Card>

        <Card className="workshop-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Network className="size-4 text-primary" aria-hidden="true" />
              Studio Lens
            </CardTitle>
            <CardDescription>
              Interactive agent graph, tool runs, and build timeline.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {lens === "studio"
              ? "Active lens: inspecting agent topology and tool steps."
              : "Switch to Studio (Alt+2) to inspect agents & tools."}
          </CardContent>
        </Card>

        <Card className="workshop-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Code2 className="size-4 text-primary" aria-hidden="true" />
              Code Lens
            </CardTitle>
            <CardDescription>
              Monaco editor, semantic diffs, GitHub sync, and terminal.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {lens === "code"
              ? "Active lens: editing files and inspecting diffs."
              : "Switch to Code (Alt+3) for full developer controls."}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
