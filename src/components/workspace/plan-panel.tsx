"use client";

import { useState } from "react";
import {
  Ban,
  Bot,
  FileCode2,
  LayoutTemplate,
  ListChecks,
  MessageSquare,
  Plus,
  Rocket,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/common/state-view";
import type { Lens } from "@/types/lens";
import type { PlanSpec } from "@/types/project";

export function PlanPanel({
  plan,
  lens,
  hasPendingQuestions,
  onSkipToPlan,
  onUpdatePlan,
  onChangePlanFocus,
  onBuildIt,
  building,
}: {
  plan: PlanSpec | undefined;
  lens: Lens;
  hasPendingQuestions: boolean;
  onSkipToPlan: () => Promise<void>;
  onUpdatePlan: (nextPlan: PlanSpec) => Promise<void>;
  onChangePlanFocus: () => void;
  onBuildIt: () => Promise<void>;
  building: boolean;
}) {
  const [newExclusion, setNewExclusion] = useState("");
  const [showMarkdown, setShowMarkdown] = useState(false);

  if (!plan) {
    return (
      <EmptyState
        icon={<ListChecks className="size-5" aria-hidden="true" />}
        title={
          hasPendingQuestions
            ? "Answer or skip the questions to build your plan"
            : "No plan generated yet"
        }
        description="Confirm your preferences in the chat panel or skip straight to the 4-card specification."
        action={
          <Button
            type="button"
            size="sm"
            onClick={() => void onSkipToPlan()}
          >
            Skip, you decide
          </Button>
        }
      />
    );
  }

  const toggleExclusion = async (id: string) => {
    const next: PlanSpec = {
      ...plan,
      exclusions: plan.exclusions.map((ex) =>
        ex.id === id ? { ...ex, excluded: !ex.excluded } : ex
      ),
    };
    await onUpdatePlan(next);
  };

  const addExclusion = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newExclusion.trim();
    if (!clean) return;
    const next: PlanSpec = {
      ...plan,
      exclusions: [
        ...plan.exclusions,
        {
          id: `ex-${crypto.randomUUID().slice(0, 6)}`,
          text: clean,
          excluded: true,
        },
      ],
    };
    setNewExclusion("");
    await onUpdatePlan(next);
  };

  const removeExclusion = async (id: string) => {
    const next: PlanSpec = {
      ...plan,
      exclusions: plan.exclusions.filter((ex) => ex.id !== id),
    };
    await onUpdatePlan(next);
  };

  const markdownPreview = `# Plan Specification\n\n## What we'll build\n${plan.summary}\n\n**Users:** ${plan.users}\n\n### Flow\n${plan.mainFlow.map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\n## Agents\n${plan.agents.map((a) => `- **${a.name}** (${a.kind}): ${a.role}`).join("\n")}\n\n## Not in version 1\n${plan.exclusions.filter((x) => x.excluded).map((x) => `- [x] ${x.text}`).join("\n")}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Project Plan</h2>
          <p className="text-xs text-muted-foreground">
            Review the scope and hard exclusions before building.
          </p>
        </div>

        {lens !== "simple" ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setShowMarkdown((v) => !v)}
          >
            <FileCode2 className="size-3.5" aria-hidden="true" />
            <span>{showMarkdown ? "Card view" : "Edit as markdown"}</span>
          </Button>
        ) : null}
      </div>

      {showMarkdown ? (
        <pre className="whitespace-pre-wrap rounded-xl border bg-secondary/40 p-4 font-mono text-xs text-foreground">
          {markdownPreview}
        </pre>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {/* Card 1: What we'll build */}
          <Card className="workshop-card">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <ListChecks className="size-4 text-primary" aria-hidden="true" />
                What we&apos;ll build
              </CardTitle>
              <CardDescription className="text-xs">
                Target users: {plan.users}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <p className="leading-relaxed text-foreground">{plan.summary}</p>
              <ol className="space-y-1 text-muted-foreground list-decimal pl-4">
                {plan.mainFlow.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </CardContent>
          </Card>

          {/* Card 2: Agents */}
          <Card className="workshop-card">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Bot className="size-4 text-primary" aria-hidden="true" />
                Agents
              </CardTitle>
              <CardDescription className="text-xs">
                Role responsibilities in the workflow
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {plan.agents.map((agent) => (
                <div
                  key={agent.name}
                  className="flex items-start justify-between gap-2 rounded-lg border bg-secondary/40 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-foreground">{agent.name}</p>
                    <p className="text-muted-foreground">{agent.role}</p>
                  </div>
                  <Badge variant="outline" className="capitalize text-[10px]">
                    {agent.kind}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Card 3: Screens (low-fi wireframe boxes) */}
          <Card className="workshop-card">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <LayoutTemplate
                  className="size-4 text-primary"
                  aria-hidden="true"
                />
                Screens
              </CardTitle>
              <CardDescription className="text-xs">
                Low-fidelity layout blocks
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {plan.screens.map((scr) => (
                <div
                  key={scr.name}
                  className="rounded-lg border border-dashed bg-secondary/30 p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{scr.name}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {scr.purpose}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {scr.blocks.map((block) => (
                      <span
                        key={block}
                        className="rounded border bg-card px-2 py-0.5 text-[10px] text-muted-foreground"
                      >
                        {block}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Card 4: Not in version 1 (editable) */}
          <Card className="workshop-card">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Ban className="size-4 text-warn" aria-hidden="true" />
                Not in version 1
              </CardTitle>
              <CardDescription className="text-xs">
                Hard exclusions passed to the build step
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="space-y-1.5">
                {plan.exclusions.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-secondary/30 px-2.5 py-1.5"
                  >
                    <label className="flex flex-1 cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={item.excluded}
                        onChange={() => void toggleExclusion(item.id)}
                        className="accent-primary"
                      />
                      <span
                        className={
                          item.excluded
                            ? "text-foreground"
                            : "line-through text-muted-foreground"
                        }
                      >
                        {item.text}
                      </span>
                    </label>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      aria-label={`Remove exclusion ${item.text}`}
                      onClick={() => void removeExclusion(item.id)}
                    >
                      <Trash2
                        className="size-3 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                ))}
              </div>

              <form onSubmit={(e) => void addExclusion(e)} className="flex gap-1.5">
                <Input
                  aria-label="Add Not in version 1 item"
                  value={newExclusion}
                  onChange={(e) => setNewExclusion(e.target.value)}
                  placeholder="Add exclusion..."
                  className="h-7 text-xs"
                />
                <Button type="submit" size="xs" variant="outline">
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>Add</span>
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Plan Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onChangePlanFocus}
        >
          <MessageSquare className="size-3.5" aria-hidden="true" />
          <span>Change the plan</span>
        </Button>

        <Button
          type="button"
          size="sm"
          disabled={building}
          onClick={() => void onBuildIt()}
          className="gap-1.5"
        >
          <Rocket className="size-3.5" aria-hidden="true" />
          <span>{building ? "Building..." : "Build it"}</span>
        </Button>
      </div>
    </div>
  );
}
