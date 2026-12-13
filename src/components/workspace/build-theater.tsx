"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Square,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SimulatedBadge } from "@/components/common/state-view";
import { cn } from "@/lib/utils";
import type { Lens } from "@/types/lens";
import type { HarnessStageCode } from "@/types/models";

export interface BuildEventEntry {
  id: string;
  code: HarnessStageCode;
  label: string;
  detail: string;
  tokens: number;
}

const BUILD_STAGES: Array<{
  id: string;
  label: string;
  codes: HarnessStageCode[];
}> = [
  { id: "understand", label: "Understanding", codes: ["G"] },
  { id: "agents", label: "Designing the agents", codes: ["S"] },
  { id: "screens", label: "Building the screens", codes: ["T"] },
  { id: "verify", label: "Checking it works", codes: ["R", "V"] },
];

export function BuildTheater({
  lens,
  running,
  activeCode,
  completedCodes,
  repairApplied,
  events,
  runTokens,
  sessionTokensUsed,
  sessionTokenCap,
  onStop,
  onRunInBackground,
}: {
  lens: Lens;
  running: boolean;
  activeCode: HarnessStageCode | null;
  completedCodes: HarnessStageCode[];
  repairApplied: boolean;
  events: BuildEventEntry[];
  runTokens: number;
  sessionTokensUsed: number;
  sessionTokenCap: number;
  onStop: () => void;
  onRunInBackground: () => void;
}) {
  const budgetPct =
    sessionTokenCap > 0
      ? Math.min(100, Math.round((sessionTokensUsed / sessionTokenCap) * 100))
      : 0;

  return (
    <div className="space-y-4">
      {budgetPct >= 80 ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2 text-xs text-destructive"
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Session budget warning: {budgetPct}% of {sessionTokenCap.toLocaleString()} token cap used.
          </span>
        </div>
      ) : budgetPct >= 50 ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-warn/40 bg-warn/10 px-3.5 py-2 text-xs text-foreground"
        >
          <AlertTriangle className="size-4 shrink-0 text-warn" aria-hidden="true" />
          <span>
            Budget notice: {budgetPct}% of {sessionTokenCap.toLocaleString()} session tokens used.
          </span>
        </div>
      ) : null}

      <Card className="workshop-card">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">
                  {running ? "Building your app" : "Build complete"}
                </CardTitle>
                <SimulatedBadge />
              </div>
              <p className="font-mono text-xs text-muted-foreground">
                Run token meter: {runTokens.toLocaleString()} tokens
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {repairApplied ? (
                <Badge
                  variant="secondary"
                  className="gap-1 border-primary/30 bg-accent text-accent-foreground text-[11px]"
                >
                  <Wrench className="size-3" aria-hidden="true" />
                  <span>Found a small problem, fixed it</span>
                </Badge>
              ) : null}

              {running ? (
                <>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={onRunInBackground}
                  >
                    Run in background
                  </Button>
                  <Button
                    type="button"
                    size="xs"
                    variant="destructive"
                    onClick={onStop}
                  >
                    <Square className="size-3" aria-hidden="true" />
                    <span>Stop</span>
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* 4-stage pipeline */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {BUILD_STAGES.map((stage) => {
              const isActive =
                running &&
                activeCode !== null &&
                stage.codes.includes(activeCode);
              const isDone =
                !isActive &&
                stage.codes.some((code) => completedCodes.includes(code));

              return (
                <div
                  key={stage.id}
                  className={cn(
                    "rounded-lg border p-3 text-xs transition-colors",
                    isActive
                      ? "border-primary bg-accent/60"
                      : isDone
                        ? "border-primary/30 bg-secondary/40"
                        : "bg-card opacity-75"
                  )}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-semibold text-foreground">
                      {stage.label}
                    </span>
                    {isActive ? (
                      <Loader2
                        className="size-3.5 animate-spin text-primary"
                        aria-hidden="true"
                      />
                    ) : isDone ? (
                      <CheckCircle2
                        className="size-3.5 text-primary"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Morphing preview skeleton while building */}
          {running ? (
            <div className="rounded-lg border border-dashed bg-secondary/30 p-4 space-y-2">
              <div className="h-4 w-48 animate-pulse rounded bg-muted" />
              <div className="h-3 w-72 animate-pulse rounded bg-muted" />
              <div className="h-24 w-full animate-pulse rounded-lg bg-muted/70" />
            </div>
          ) : null}

          {/* Detailed event list in Studio / Code lens */}
          {lens !== "simple" && events.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground">
                Build events
              </p>
              <div className="max-h-44 divide-y overflow-y-auto rounded-lg border text-xs">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {ev.code}
                      </Badge>
                      <span className="font-medium">{ev.label}</span>
                      <span className="truncate text-muted-foreground">
                        {ev.detail}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      +{ev.tokens} tok
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
