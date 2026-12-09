"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Cpu,
  Loader2,
  RefreshCw,
  Server,
} from "lucide-react";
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
import { ollamaAdapter } from "@/lib/models/adapters/ollama";
import { openAICompatAdapter } from "@/lib/models/adapters/openai-compat";
import { useWorkspaceUIStore } from "@/lib/store/workspace-ui";
import { getDb } from "@/lib/db";

interface LocalTargetState {
  status: "idle" | "checking" | "connected" | "offline";
  detail: string;
  models: string[];
  latencyMs?: number;
}

const PULL_CMD = "OLLAMA_ORIGINS=* ollama pull qwen2.5-coder:7b";

export function LocalModelsSection() {
  const activeProvider = useWorkspaceUIStore((s) => s.activeProvider);
  const activeModelId = useWorkspaceUIStore((s) => s.activeModelId);
  const setActiveModel = useWorkspaceUIStore((s) => s.setActiveModel);

  const [ollama, setOllama] = useState<LocalTargetState>({
    status: "idle",
    detail: "Not checked yet",
    models: [],
  });
  const [lmStudio, setLmStudio] = useState<LocalTargetState>({
    status: "idle",
    detail: "LM Studio local server (port 1234)",
    models: [],
  });
  const [webGpu, setWebGpu] = useState<LocalTargetState>({
    status: "idle",
    detail: "Browser WebGPU runtime",
    models: [],
  });

  const testOllama = useCallback(async () => {
    setOllama((prev) => ({ ...prev, status: "checking" }));
    const res = await ollamaAdapter.testConnection({});
    setOllama({
      status: res.ok ? "connected" : "offline",
      detail: res.detail,
      models: res.models,
      latencyMs: res.latencyMs,
    });
    if (res.ok) {
      toast.success(`Ollama connected (${res.latencyMs}ms)`);
    } else {
      toast.info("Ollama not detected locally", {
        description: "Start Ollama with OLLAMA_ORIGINS=* or use Demo AI.",
      });
    }
  }, []);

  const testLmStudio = useCallback(async () => {
    setLmStudio((prev) => ({ ...prev, status: "checking" }));
    const res = await openAICompatAdapter.testConnection({
      baseUrl: "http://localhost:1234/v1",
    });
    setLmStudio({
      status: res.ok ? "connected" : "offline",
      detail: res.ok
        ? res.detail
        : "LM Studio server unreachable at http://localhost:1234/v1.",
      models: res.models,
      latencyMs: res.latencyMs,
    });
  }, []);

  const detectWebGpu = useCallback(async (): Promise<LocalTargetState> => {
    const nav = navigator as Navigator & {
      gpu?: { requestAdapter?: () => Promise<unknown> };
    };
    if (!nav.gpu?.requestAdapter) {
      return {
        status: "offline",
        detail: "WebGPU API is unavailable in this browser.",
        models: [],
      };
    }
    try {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) {
        return {
          status: "connected",
          detail: "WebGPU hardware adapter available.",
          models: ["Phi-3.5-mini-instruct-q4f16", "Qwen2.5-1.5B-Instruct"],
        };
      }
      return {
        status: "offline",
        detail: "No WebGPU GPU adapter exposed by browser.",
        models: [],
      };
    } catch {
      return {
        status: "offline",
        detail: "WebGPU initialization blocked.",
        models: [],
      };
    }
  }, []);

  const checkWebGpu = useCallback(async () => {
    setWebGpu((prev) => ({ ...prev, status: "checking" }));
    setWebGpu(await detectWebGpu());
  }, [detectWebGpu]);

  useEffect(() => {
    let cancelled = false;
    void detectWebGpu().then((res) => {
      if (!cancelled) setWebGpu(res);
    });
    return () => {
      cancelled = true;
    };
  }, [detectWebGpu]);

  const activateModel = async (
    provider: "mock" | "ollama" | "openai-compat",
    modelId: string
  ) => {
    setActiveModel(provider, modelId);
    try {
      await getDb().routerLogs.put({
        id: `log-${crypto.randomUUID().slice(0, 8)}`,
        timestamp: new Date().toISOString(),
        provider,
        modelId,
        status: "ok",
        latencyMs: 12,
        tokensUsed: 0,
        message: `Switched active model to ${provider} · ${modelId}.`,
      });
    } catch {
      // Safe fallback
    }
    toast.success(`Active model set to ${modelId}`);
  };

  return (
    <section aria-labelledby="local-models-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="local-models-heading" className="text-lg font-semibold">
            Local Models
          </h2>
          <p className="text-xs text-muted-foreground">
            Run private models on your machine via Ollama, LM Studio, or
            in-browser WebGPU.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant={activeProvider === "mock" ? "default" : "outline"}
          onClick={() => void activateModel("mock", "mock-architect-1")}
        >
          {activeProvider === "mock" ? "Demo AI Active" : "Use Demo AI"}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {/* Ollama */}
        <Card className="workshop-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Server className="size-4 text-primary" aria-hidden="true" />
                Ollama
              </CardTitle>
              <Badge
                variant={ollama.status === "connected" ? "default" : "outline"}
              >
                {ollama.status === "connected"
                  ? "Connected"
                  : ollama.status === "checking"
                    ? "Probing..."
                    : ollama.status === "offline"
                      ? "Offline"
                      : "Ready"}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              {ollama.detail}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void testOllama()}
              disabled={ollama.status === "checking"}
              className="w-full"
            >
              {ollama.status === "checking" ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-3.5" aria-hidden="true" />
              )}
              <span>Test connection</span>
            </Button>

            {ollama.models.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {ollama.models.map((m) => (
                  <Button
                    key={m}
                    type="button"
                    size="xs"
                    variant={
                      activeProvider === "ollama" && activeModelId === m
                        ? "default"
                        : "secondary"
                    }
                    onClick={() => void activateModel("ollama", m)}
                  >
                    {m}
                  </Button>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* LM Studio */}
        <Card className="workshop-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Cpu className="size-4 text-primary" aria-hidden="true" />
                LM Studio
              </CardTitle>
              <Badge
                variant={lmStudio.status === "connected" ? "default" : "outline"}
              >
                {lmStudio.status === "connected"
                  ? "Connected"
                  : lmStudio.status === "offline"
                    ? "Offline"
                    : "Port 1234"}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              {lmStudio.detail}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void testLmStudio()}
              disabled={lmStudio.status === "checking"}
              className="w-full"
            >
              {lmStudio.status === "checking" ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-3.5" aria-hidden="true" />
              )}
              <span>Test connection</span>
            </Button>
            {lmStudio.models.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {lmStudio.models.map((m) => (
                  <Button
                    key={m}
                    type="button"
                    size="xs"
                    variant={activeModelId === m ? "default" : "secondary"}
                    onClick={() => void activateModel("openai-compat", m)}
                  >
                    {m}
                  </Button>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* WebGPU */}
        <Card className="workshop-card">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
                WebGPU
              </CardTitle>
              <Badge
                variant={webGpu.status === "connected" ? "default" : "outline"}
              >
                {webGpu.status === "connected" ? "Available" : "Unavailable"}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              {webGpu.detail}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void checkWebGpu()}
              className="w-full"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>Re-check WebGPU</span>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Pull command box */}
      <div className="workshop-card flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-foreground">
            Quick local model pull (Ollama)
          </p>
          <code className="block font-mono text-xs text-muted-foreground">
            {PULL_CMD}
          </code>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label="Copy Ollama pull command"
          onClick={() => {
            void navigator.clipboard?.writeText(PULL_CMD);
            toast.success("Copied pull command to clipboard.");
          }}
        >
          <Copy className="size-3.5" aria-hidden="true" />
          <span>Copy command</span>
        </Button>
      </div>
    </section>
  );
}
