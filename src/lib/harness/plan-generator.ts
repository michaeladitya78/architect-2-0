import {
  buildDeterministicMockQuestions,
} from "@/lib/models/adapters/mock";
import { APP_TEMPLATES } from "@/lib/templates";
import type { AgentGraph, PlanSpec, ProjectFile } from "@/types/project";

export interface ClarifyingQuestion {
  id: string;
  question: string;
  options: string[];
  selectedOption?: string;
}

export function generateClarifyingQuestions(prompt: string): ClarifyingQuestion[] {
  return buildDeterministicMockQuestions(prompt).map((q) => ({
    id: q.id,
    question: q.question,
    options: q.options,
  }));
}

export function generatePlanFromPrompt(
  prompt: string,
  answers: Record<string, string> = {}
): {
  plan: PlanSpec;
  agentGraph: AgentGraph;
  starterFiles: Omit<ProjectFile, "id" | "projectId" | "updatedAt">[];
} {
  const clean = prompt.trim() || "Custom Agentic App";
  const lower = clean.toLowerCase();
  const matched =
    APP_TEMPLATES.find(
      (t) =>
        lower.includes("dispute") && t.id === "customer-dispute-triage" ||
        lower.includes("sales") && t.id === "sales-lead-qualifier" ||
        lower.includes("hr") && t.id === "hr-policy-assistant" ||
        lower.includes("contract") && t.id === "contract-clause-reviewer" ||
        lower.includes("incident") && t.id === "oncall-incident-summarizer" ||
        lower.includes("forecast") && t.id === "timeseries-forecaster"
    ) ?? APP_TEMPLATES[0]!;

  const audience = answers["q-audience"] || matched.plan.users;
  const safety = answers["q-guardrail"] || "Human approval before external actions";

  const plan: PlanSpec = {
    summary: `Build "${clean}" for ${audience}. Enforces ${safety.toLowerCase()} with deterministic verification.`,
    users: audience,
    mainFlow: [
      `User submits a request for ${clean.slice(0, 60)}`,
      "Coordinator agent routes context to specialist workflow & knowledge lookup",
      "Guardrail checks grounding and drafts final output for review",
    ],
    agents: matched.plan.agents,
    screens: [
      {
        name: "Primary Workspace",
        purpose: `Run "${clean.slice(0, 40)}" interactively with sample inputs`,
        blocks: ["Prompt input bar", "Sample cases", "Verified agent output"],
      },
      {
        name: "Audit & Citations",
        purpose: "Inspect citations, confidence, and safety check status",
        blocks: ["Grounding citations", "Approval toggle"],
      },
    ],
    exclusions: [
      {
        id: "ex-1",
        text: "Unapproved external side effects or production writes",
        excluded: true,
      },
      {
        id: "ex-2",
        text: "Multi-tenant SSO billing portal in v1",
        excluded: true,
      },
    ],
  };

  const titleSafe = clean
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .slice(0, 64);

  const htmlContent = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${titleSafe}</title>
  <style>
    :root { --accent: #0E7C66; font-family: Inter, system-ui, sans-serif; }
    body { margin: 0; background: #FAFAF7; color: #14161A; padding: 24px; }
    .card { max-width: 720px; margin: 0 auto; background: #FFF; border: 1px solid #E4E4DE; border-radius: 12px; padding: 20px; box-shadow: 0 2px 10px rgba(0,0,0,.04); }
    h1 { margin: 0 0 6px; font-size: 20px; }
    p.sub { margin: 0 0 16px; color: #5B6270; font-size: 13px; }
    .row { display: flex; gap: 8px; }
    input { flex: 1; padding: 10px 12px; border: 1px solid #E4E4DE; border-radius: 8px; font-size: 14px; }
    button.primary { background: var(--accent); color: #FFF; border: 0; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; }
    .out { margin-top: 16px; padding: 14px; border-radius: 8px; background: #F4F8F6; border: 1px solid #DCEBE5; font-size: 13px; line-height: 1.5; white-space: pre-wrap; }
  </style>
</head>
<body>
  <div class="card" data-component="AgentWorkbench">
    <h1 data-component="AppHeader">${titleSafe}</h1>
    <p class="sub" data-component="AudienceBanner">Audience: ${audience.replace(/</g, "&lt;")} · Safety: ${safety.replace(/</g, "&lt;")}</p>
    <div class="row" data-component="PromptBar">
      <input id="q" placeholder="Enter a scenario to test..." />
      <button class="primary" id="run">Run Workflow</button>
    </div>
    <div class="out" id="out" data-component="ResponsePanel">Ready. Enter a request and click Run Workflow.</div>
  </div>
  <script>
    document.getElementById("run").onclick = function() {
      var val = document.getElementById("q").value.trim() || "Sample check";
      document.getElementById("out").textContent = "Result for " + val + ":\\n• Status: Verified\\n• Guardrail: Passed (" + ${JSON.stringify(safety)} + ")";
    };
  </script>
</body>
</html>`;

  return {
    plan,
    agentGraph: matched.agentGraph,
    starterFiles: [
      { path: "index.html", language: "html", content: htmlContent, editedByUser: false },
      {
        path: "AGENTS.md",
        language: "markdown",
        content: `# ${clean}\n\n## Summary\n${plan.summary}\n\n## Not in v1\n${plan.exclusions.map((e) => `- ${e.text}`).join("\n")}\n`,
        editedByUser: false,
      },
    ],
  };
}
