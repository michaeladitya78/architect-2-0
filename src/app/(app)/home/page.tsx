"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, FolderGit2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SimulatedBadge } from "@/components/common/state-view";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { LENS_OPTIONS } from "@/types/lens";

const STARTERS = [
  "Support triage agent with Slack escalation",
  "Research assistant that summarizes PDFs into citations",
  "Invoice reconciliation workflow with human approval",
];

export default function HomePage() {
  const router = useRouter();
  const lens = useWorkspaceUIStore((s) => s.lens);
  const [prompt, setPrompt] = useState("");
  const currentLens = LENS_OPTIONS.find((item) => item.id === lens);

  const handleStartBuild = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      toast.error("Describe the app you want to build first.", {
        description: "Pick a starter idea below or write one sentence.",
      });
      return;
    }
    toast.success("Opening demo workspace", {
      description: "Full prompt-to-app generation arrives in the next task.",
    });
    router.push("/p/demo-workspace");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            What do you want to build today?
          </h1>
          <SimulatedBadge label="Shell Preview" />
        </div>
        <p className="text-sm text-muted-foreground">
          Active lens:{" "}
          <span className="font-medium text-foreground">
            {currentLens?.label}
          </span>{" "}
          — {currentLens?.description}
        </p>
      </section>

      <Card className="workshop-card">
        <CardHeader>
          <CardTitle className="text-base">Describe your agentic app</CardTitle>
          <CardDescription>
            Write in plain language. Switch anytime between Simple, Studio, and
            Code lenses.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleStartBuild} className="flex flex-col gap-3 sm:flex-row">
            <Input
              aria-label="Application prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Build a customer onboarding agent that drafts welcome emails..."
              className="flex-1"
            />
            <Button type="submit" className="gap-1.5">
              <Sparkles className="size-4" aria-hidden="true" />
              <span>Start Building</span>
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {STARTERS.map((idea) => (
              <Button
                key={idea}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPrompt(idea)}
                className="text-xs font-normal"
              >
                {idea}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="workshop-card">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-sm">
              <span>Open Demo Workspace</span>
              <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
            </CardTitle>
            <CardDescription>
              Inspect how Simple, Studio, and Code lenses share one workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => router.push("/p/demo-workspace")}
            >
              Launch Workspace
            </Button>
          </CardContent>
        </Card>

        <Card className="workshop-card">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-sm">
              <span>Import from GitHub</span>
              <FolderGit2 className="size-4 text-muted-foreground" aria-hidden="true" />
            </CardTitle>
            <CardDescription>
              Bring an existing repository into Architect 2.0 and keep iterating.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => router.push("/projects")}
            >
              Go to Projects
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
