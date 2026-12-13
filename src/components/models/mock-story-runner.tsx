"use client";

import { useRef, useState } from "react";
import { Play, Square, Zap } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { SimulatedBadge } from "@/components/common/state-view";
import { logHarnessTransition } from "@/lib/harness/run-logger";
import { mockAdapter } from "@/lib/models/adapters/mock";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import type { HarnessStageCode } from "@/types/models";

export function MockStoryRunner() {
  const addSessionTokens = useWorkspaceUIStore((s) => s.addSessionTokens);
  const setLastRunStatus = useWorkspaceUIStore((s) => s.setLastRunStatus);

  const [prompt, setPrompt] = useState("Customer dispute triage");
  const [streaming, setStreaming] = useState(false);
  const [output, setOutput] = useState("");
  const [stages, setStages] = useState<HarnessStageCode[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [runTokens, setRunTokens] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const runStory = async (simulate429 = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStreaming(true);
    setOutput("");
    setStages([]);
    setErrorBanner(null);
    setRunTokens(0);
    setLastRunStatus("Streaming Demo AI story...");

    const runId = `run-${crypto.randomUUID().slice(0, 8)}`;
    let prevCode: HarnessStageCode = "G";
    let currentCode: HarnessStageCode = "G";
    let totalForRun = 0;

    try {
      for await (const chunk of mockAdapter.streamGenerate({
        modelId: "mock-architect-1",
        messages: [{ role: "user", content: prompt }],
        signal: controller.signal,
        simulate429,
        chunkDelayMs: 18,
      })) {
        if (controller.signal.aborted) break;

        if (chunk.type === "stage") {
          prevCode = currentCode;
          currentCode = chunk.code;
          setStages((prev) => [...prev, chunk.code]);
          setLastRunStatus(`${chunk.code}: ${chunk.label}`);
        } else if (chunk.type === "text") {
          setOutput((prev) => prev + chunk.delta);
        } else if (chunk.type === "usage") {
          const stepTokens = chunk.promptTokens + chunk.completionTokens;
          totalForRun += stepTokens;
          setRunTokens(totalForRun);
          addSessionTokens(stepTokens);
          await logHarnessTransition({
            projectId: "demo-story",
            runId,
            fromCode: prevCode,
            toCode: currentCode,
            tokens: stepTokens,
            durationMs: 120,
            modelId: "mock-architect-1",
            provider: "mock",
            errorSignature: currentCode === "T" ? "TS2322" : undefined,
          });
        } else if (chunk.type === "error") {
          setErrorBanner(chunk.message);
          setLastRunStatus("Rate limited (429)");
          toast.warning("Simulated 429 triggered", {
            description: "Retry or fail over to another model.",
          });
        } else if (chunk.type === "done") {
          setLastRunStatus("Verified (Mock story complete)");
        }
      }
    } finally {
      if (controller.signal.aborted) {
        setLastRunStatus("Stopped by user");
      }
      setStreaming(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setStreaming(false);
    setLastRunStatus("Stopped by user");
    toast.info("Stream aborted.");
  };

  return (
    <Card className="workshop-card">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">
              Mock Story &amp; Repair Stream
            </CardTitle>
            <CardDescription className="text-xs">
              Deterministic multi-step output with one intentional type error,
              one self-repair, and IndexedDB transition logging.
            </CardDescription>
          </div>
          <SimulatedBadge />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Input
            aria-label="Mock story prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="flex-1 min-w-56"
          />
          {streaming ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={handleStop}
            >
              <Square className="size-3.5" aria-hidden="true" />
              <span>Stop</span>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={() => void runStory(false)}
            >
              <Play className="size-3.5" aria-hidden="true" />
              <span>Run story</span>
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={streaming}
            onClick={() => void runStory(true)}
          >
            <Zap className="size-3.5 text-warn" aria-hidden="true" />
            <span>Test 429</span>
          </Button>
        </div>

        {stages.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {stages.map((code, i) => (
              <Badge
                key={`${code}-${i}`}
                variant={
                  code === "T"
                    ? "destructive"
                    : code === "R"
                      ? "secondary"
                      : "outline"
                }
                className="font-mono text-[11px]"
              >
                {code}
              </Badge>
            ))}
            <span className="ml-auto font-mono text-xs text-muted-foreground">
              Run tokens: {runTokens.toLocaleString()}
            </span>
          </div>
        ) : null}

        {errorBanner ? (
          <div
            role="alert"
            className="rounded-lg border border-warn/40 bg-warn/10 p-3 text-xs text-foreground"
          >
            {errorBanner}
          </div>
        ) : null}

        <pre
          data-testid="mock-story-output"
          className="min-h-28 whitespace-pre-wrap rounded-lg border bg-secondary/40 p-3 font-mono text-xs text-foreground"
        >
          {output || "Click Run story to stream a deterministic build trace."}
        </pre>
      </CardContent>
    </Card>
  );
}
