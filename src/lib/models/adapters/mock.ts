import type { ModelAdapter, ModelAdapterRequest } from "@/lib/models/types";
import type {
  HarnessStageCode,
  ModelConnectionResult,
  ModelStreamChunk,
} from "@/types/models";
import { APP_TEMPLATES } from "@/lib/templates";

export interface MockStoryStep {
  code: HarnessStageCode;
  label: string;
  text: string;
  promptTokens: number;
  completionTokens: number;
  repairNote?: string;
}

function matchTemplateForPrompt(prompt: string) {
  const lower = prompt.toLowerCase();
  return (
    APP_TEMPLATES.find(
      (t) =>
        lower.includes(t.id.replace(/-/g, " ")) ||
        lower.includes(t.name.toLowerCase()) ||
        (lower.includes("dispute") && t.id === "customer-dispute-triage") ||
        (lower.includes("sales") && t.id === "sales-lead-qualifier") ||
        (lower.includes("hr") && t.id === "hr-policy-assistant") ||
        (lower.includes("contract") && t.id === "contract-clause-reviewer") ||
        (lower.includes("incident") && t.id === "oncall-incident-summarizer") ||
        (lower.includes("forecast") && t.id === "timeseries-forecaster")
    ) ?? APP_TEMPLATES[0]!
  );
}

export function buildDeterministicMockQuestions(prompt: string): Array<{
  id: string;
  question: string;
  options: string[];
}> {
  const tpl = matchTemplateForPrompt(prompt);
  return [
    {
      id: "q-audience",
      question: `Who will use "${prompt.slice(0, 48)}" primarily?`,
      options: [tpl.plan.users, "Internal ops team", "External customers", "Just me"],
    },
    {
      id: "q-guardrail",
      question: "What safety rule should apply before external actions?",
      options: [
        "Ask human approval first",
        "Auto-run with PII redaction",
        "Log only (dry-run)",
      ],
    },
    {
      id: "q-framework",
      question: "Which agent orchestration style do you prefer?",
      options: [
        `Recommended (${tpl.framework})`,
        "Simple single workflow",
        "Manager + specialist team",
      ],
    },
  ];
}

export function buildDeterministicStorySteps(prompt: string): MockStoryStep[] {
  const cleanPrompt = prompt.trim() || "Build an agentic workflow";
  const tpl = matchTemplateForPrompt(cleanPrompt);
  const basePromptTokens = Math.max(48, Math.ceil(cleanPrompt.length / 3));

  return [
    {
      code: "G",
      label: "Understanding",
      text: `Clarifying & planning "${cleanPrompt}" (${tpl.name} pattern): ${tpl.plan.summary}\n`,
      promptTokens: basePromptTokens,
      completionTokens: 160,
    },
    {
      code: "S",
      label: "Designing the agents",
      text: `Scaffolded ${tpl.agentGraph.nodes.length} agent/tool nodes and ${tpl.files.length} project files.\n`,
      promptTokens: 120,
      completionTokens: 280,
    },
    {
      code: "T",
      label: "Building the screens",
      text: "Typecheck flagged 1 error: TS2322 Type 'string | undefined' is not assignable to type 'string' in src/agents/handler.ts:14.\n",
      promptTokens: 95,
      completionTokens: 145,
    },
    {
      code: "R",
      label: "Checking it works",
      repairNote: "Found a small problem, fixed it",
      text: "Self-repair applied: added null-safe fallback in src/agents/handler.ts:14 and re-ran checks.\n",
      promptTokens: 110,
      completionTokens: 195,
    },
    {
      code: "V",
      label: "Verified",
      text: "All syntax, type, and preview render checks passed. App is ready to preview.\n",
      promptTokens: 65,
      completionTokens: 115,
    },
  ];
}

export const mockAdapter: ModelAdapter = {
  provider: "mock",
  displayName: "Demo AI (Built-in Mock)",
  capabilities: {
    streaming: true,
    toolCalling: true,
    jsonMode: true,
    maxContextTokens: 128000,
  },

  async testConnection(): Promise<ModelConnectionResult> {
    return {
      ok: true,
      latencyMs: 18,
      models: ["mock-architect-1", "mock-architect-fast"],
      detail: "Built-in simulated model ready (no API key required).",
    };
  },

  async *streamGenerate(
    request: ModelAdapterRequest
  ): AsyncGenerator<ModelStreamChunk, void, unknown> {
    if (request.simulate429) {
      yield {
        type: "error",
        code: "rate_limited",
        message: "Simulated 429: Demo AI bucket limit reached. Switch model or wait to retry.",
        retryable: true,
      };
      return;
    }

    const lastUser =
      [...request.messages].reverse().find((m) => m.role === "user")?.content ??
      "Build an agentic application";
    const steps = buildDeterministicStorySteps(lastUser);
    const delayMs = request.chunkDelayMs ?? 24;

    for (const step of steps) {
      if (request.signal?.aborted) return;

      yield {
        type: "stage",
        code: step.code,
        label: step.label,
        repairNote: step.repairNote,
      };

      const words = step.text.split(" ");
      for (let i = 0; i < words.length; i++) {
        if (request.signal?.aborted) return;
        if (delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
        yield { type: "text", delta: (i === 0 ? "" : " ") + words[i] };
      }

      yield {
        type: "usage",
        promptTokens: step.promptTokens,
        completionTokens: step.completionTokens,
      };
    }

    if (!request.signal?.aborted) {
      yield { type: "done" };
    }
  },
};
