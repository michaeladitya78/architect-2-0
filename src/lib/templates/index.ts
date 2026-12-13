import type { AgentFramework, AgentGraph, PlanSpec } from "@/types/project";

export interface TemplateFileSeed {
  path: string;
  language: string;
  content: string;
}

export interface AppTemplate {
  id: string;
  name: string;
  tagline: string;
  description: string;
  badge: string;
  framework: AgentFramework;
  plan: PlanSpec;
  agentGraph: AgentGraph;
  files: TemplateFileSeed[];
  sampleQuestions: string[];
}

function buildPreviewHtml(
  title: string,
  subtitle: string,
  accent: string,
  samplePrompts: string[],
  mockResponses: Record<string, string>
): string {
  const promptsJson = JSON.stringify(samplePrompts);
  const responsesJson = JSON.stringify(mockResponses);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
  <style>
    :root { --accent: ${accent}; font-family: Inter, system-ui, sans-serif; }
    body { margin: 0; background: #FAFAF7; color: #14161A; padding: 24px; }
    .card { max-width: 720px; margin: 0 auto; background: #FFF; border: 1px solid #E4E4DE; border-radius: 12px; padding: 20px; box-shadow: 0 2px 10px rgba(0,0,0,.04); }
    h1 { margin: 0 0 6px; font-size: 20px; }
    p.sub { margin: 0 0 16px; color: #5B6270; font-size: 13px; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
    .chip { border: 1px solid #E4E4DE; background: #FAFAF7; border-radius: 8px; padding: 6px 10px; font-size: 12px; cursor: pointer; }
    .chip:hover { border-color: var(--accent); color: var(--accent); }
    .row { display: flex; gap: 8px; }
    input { flex: 1; padding: 10px 12px; border: 1px solid #E4E4DE; border-radius: 8px; font-size: 14px; }
    button.primary { background: var(--accent); color: #FFF; border: 0; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; }
    .out { margin-top: 16px; padding: 14px; border-radius: 8px; background: #F4F8F6; border: 1px solid #DCEBE5; font-size: 13px; line-height: 1.5; white-space: pre-wrap; }
  </style>
</head>
<body>
  <div class="card" data-component="AgentWorkbench">
    <h1>${title}</h1>
    <p class="sub">${subtitle}</p>
    <div class="chips" id="chips" data-component="SamplePrompts"></div>
    <div class="row" data-component="PromptBar">
      <input id="q" placeholder="Enter a test case..." />
      <button class="primary" id="run">Run Agent</button>
    </div>
    <div class="out" id="out" data-component="ResponsePanel">Pick a sample case above or type your own prompt to run the workflow.</div>
  </div>
  <script>
    const prompts = ${promptsJson};
    const responses = ${responsesJson};
    const chips = document.getElementById("chips");
    const input = document.getElementById("q");
    const out = document.getElementById("out");
    prompts.forEach((p) => {
      const b = document.createElement("button");
      b.className = "chip";
      b.textContent = p;
      b.onclick = () => { input.value = p; run(); };
      chips.appendChild(b);
    });
    function run() {
      const val = input.value.trim();
      if (!val) return;
      out.textContent = responses[val] || ("Processed by ${title}:\\n• Status: Verified\\n• Input: " + val + "\\n• Next action: Ready for review.");
    }
    document.getElementById("run").onclick = run;
  </script>
</body>
</html>`;
}

export const APP_TEMPLATES: readonly AppTemplate[] = [
  {
    id: "customer-dispute-triage",
    name: "Customer dispute triage",
    tagline: "Manager + 2 workflow agents with policy knowledge lookup",
    description:
      "Routes incoming chargebacks and refund disputes through a triage manager, policy verifier, and resolution drafter.",
    badge: "Multi-Agent",
    framework: "langgraph",
    plan: {
      summary:
        "Triage customer payment disputes, verify eligibility against refund policies, and draft an empathetic response or escalation packet.",
      users: "Support leads and billing operations analysts",
      mainFlow: [
        "Customer dispute ticket enters Triage Manager",
        "Policy Verifier checks Refund Policy Knowledge base",
        "Resolution Drafter prepares refund approval or chargeback evidence",
      ],
      agents: [
        {
          name: "Dispute Manager",
          role: "Classifies urgency, amount, and routes to specialist agents",
          kind: "manager",
        },
        {
          name: "Policy Verifier",
          role: "Checks 30-day guarantee and duplicate-charge rules",
          kind: "workflow",
        },
        {
          name: "Resolution Drafter",
          role: "Writes customer reply and billing ticket summary",
          kind: "workflow",
        },
      ],
      screens: [
        {
          name: "Dispute Queue",
          purpose: "Review incoming tickets and trigger triage",
          blocks: ["Ticket selector", "Urgency badge", "Run triage button"],
        },
        {
          name: "Resolution Draft",
          purpose: "Inspect policy citations and approve reply",
          blocks: ["Policy citation card", "Draft reply editor", "Escalate button"],
        },
      ],
      exclusions: [
        { id: "ex-1", text: "Direct Stripe refund execution without human click", excluded: true },
        { id: "ex-2", text: "Multi-currency FX ledger reconciliation", excluded: true },
      ],
    },
    agentGraph: {
      nodes: [
        {
          id: "mgr-dispute",
          type: "manager",
          label: "Dispute Manager",
          role: "Routes disputes by amount & category",
          instructions: "Inspect dispute reason and delegate to Policy Verifier first.",
          modelId: "mock-architect-1",
          framework: "langgraph",
          tools: ["tickets", "database"],
          maxIterations: 25,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 240, y: 40 },
        },
        {
          id: "wf-policy",
          type: "workflow",
          label: "Policy Verifier",
          role: "Checks refund window & SLA",
          instructions: "Query Refund Policy KB and return eligibility verdict with quote.",
          modelId: "mock-architect-1",
          framework: "langgraph",
          tools: ["database"],
          maxIterations: 25,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 80, y: 200 },
        },
        {
          id: "wf-draft",
          type: "workflow",
          label: "Resolution Drafter",
          role: "Drafts response & escalation",
          instructions: "Compose polite resolution message citing policy findings.",
          modelId: "mock-architect-1",
          framework: "langgraph",
          tools: ["email", "tickets"],
          maxIterations: 3,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 400, y: 200 },
        },
        {
          id: "kb-refund",
          type: "knowledge",
          label: "Refund Policy KB",
          role: "Markdown policy handbooks & SLA rules",
          instructions: "Serve grounded refund eligibility clauses.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: [],
          maxIterations: 2,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 60, y: 360 },
        },
        {
          id: "tool-stripe",
          type: "tool",
          label: "Billing Ledger Tool",
          role: "Reads invoice & duplicate charge metadata",
          instructions: "Fetch invoice line items read-only.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: ["database"],
          maxIterations: 2,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 260, y: 360 },
        },
        {
          id: "grd-refund",
          type: "guardrail",
          label: "Refund Approval Guard",
          role: "Blocks auto-refund above $200 without human review",
          instructions: "Enforce human sign-off on high-value claims.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: [],
          maxIterations: 2,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 440, y: 360 },
        },
      ],
      edges: [
        { id: "e1", source: "mgr-dispute", target: "wf-policy", kind: "delegates", label: "verify" },
        { id: "e1b", source: "wf-policy", target: "mgr-dispute", kind: "delegates", label: "re-route" },
        { id: "e2", source: "wf-policy", target: "kb-refund", kind: "fixed_step", label: "lookup" },
        { id: "e3", source: "mgr-dispute", target: "wf-draft", kind: "delegates", label: "draft" },
        { id: "e4", source: "wf-policy", target: "tool-stripe", kind: "fixed_step", label: "fetch invoice" },
        { id: "e5", source: "wf-draft", target: "grd-refund", kind: "fixed_step", label: "check limit" },
      ],
    },
    files: [
      {
        path: "index.html",
        language: "html",
        content: buildPreviewHtml(
          "Customer Dispute Triage",
          "Manager agent + policy verifier + resolution drafter",
          "#0E7C66",
          [
            "Duplicate charge of $149 on invoice #4401",
            "Annual renewal refund requested after 42 days",
          ],
          {
            "Duplicate charge of $149 on invoice #4401":
              "Verdict: Auto-approve refund ($149)\nPolicy: Section 2.1 (Duplicate billing within 7 days)\nDraft: We spotted the duplicate charge on invoice #4401 and queued a full refund.",
            "Annual renewal refund requested after 42 days":
              "Verdict: Escalate to Billing Lead\nPolicy: Section 4.3 (30-day annual refund window)\nDraft: Offers prorated credit or manual exception review.",
          }
        ),
      },
      {
        path: "agents/triage_graph.py",
        language: "python",
        content: `from langgraph.graph import StateGraph, END\n\ndef dispute_manager(state):\n    return {"route": "policy_verifier"}\n\ndef policy_verifier(state):\n    return {"eligible": True, "citation": "Policy 2.1"}\n\ngraph = StateGraph(dict)\ngraph.add_node("manager", dispute_manager)\ngraph.add_node("verifier", policy_verifier)\ngraph.set_entry_point("manager")\ngraph.add_edge("manager", "verifier")\ngraph.add_edge("verifier", END)\n`,
      },
      {
        path: "AGENTS.md",
        language: "markdown",
        content: `# Dispute Triage Agents\n- Dispute Manager: routes cases under $200 vs high-value chargebacks.\n- Policy Verifier: grounds every decision in Refund Policy KB.\n- Resolution Drafter: never executes refunds automatically.\n`,
      },
    ],
    sampleQuestions: [
      "Duplicate charge of $149 on invoice #4401",
      "Annual renewal refund requested after 42 days",
      "Unauthorized chargeback dispute for enterprise seat upgrade",
    ],
  },
  {
    id: "sales-lead-qualifier",
    name: "Sales lead qualifier",
    tagline: "Scores inbound leads and drafts tailored outreach",
    description:
      "Enriches inbound demo requests against ICP criteria, assigns a fit score, and drafts personalized follow-up emails.",
    badge: "CRM Workflow",
    framework: "crewai",
    plan: {
      summary:
        "Qualify inbound B2B leads using ICP scoring rules and produce tailored outreach drafts ready for rep approval.",
      users: "Founders and B2B SDR teams",
      mainFlow: [
        "Inbound lead form submitted",
        "ICP Scorer evaluates company size, stack, and urgency",
        "Outreach Drafter generates a 3-sentence personalized email",
      ],
      agents: [
        { name: "ICP Scorer", role: "Scores lead fit 0-100 against B2B rubric", kind: "workflow" },
        { name: "Outreach Drafter", role: "Writes concise personalized follow-up", kind: "workflow" },
      ],
      screens: [
        { name: "Lead Scoring Desk", purpose: "Paste lead info and view score + draft", blocks: ["Lead input", "Score meter", "Email draft"] },
      ],
      exclusions: [
        { id: "ex-1", text: "Automatic cold email sending without review", excluded: true },
      ],
    },
    agentGraph: {
      nodes: [
        {
          id: "mgr-sales",
          type: "manager",
          label: "Sales Router",
          role: "Routes inbound demos and retries enrichment if sparse",
          instructions: "Send lead to ICP Scorer, then Outreach Drafter.",
          modelId: "mock-architect-1",
          framework: "crewai",
          tools: ["database"],
          maxIterations: 25,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 240, y: 40 },
        },
        {
          id: "wf-scorer",
          type: "workflow",
          label: "ICP Scorer",
          role: "Evaluates budget, authority, need, timeline",
          instructions: "Score 0-100 and list top 2 buying signals.",
          modelId: "mock-architect-1",
          framework: "crewai",
          tools: ["database", "notes"],
          maxIterations: 25,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 100, y: 190 },
        },
        {
          id: "wf-outreach",
          type: "workflow",
          label: "Outreach Drafter",
          role: "Writes tailored reply with CTA",
          instructions: "Keep under 90 words, reference specific use case.",
          modelId: "mock-architect-1",
          framework: "crewai",
          tools: ["email"],
          maxIterations: 3,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 380, y: 190 },
        },
        {
          id: "kb-icp",
          type: "knowledge",
          label: "ICP Playbook KB",
          role: "Case studies and enterprise qualification rubric",
          instructions: "Provide matching customer proofs.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: [],
          maxIterations: 2,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 60, y: 340 },
        },
        {
          id: "tool-crm",
          type: "tool",
          label: "CRM Enrichment Tool",
          role: "Fetches company size & stack signals",
          instructions: "Read-only domain lookup.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: ["database"],
          maxIterations: 2,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 240, y: 340 },
        },
        {
          id: "grd-spam",
          type: "guardrail",
          label: "Outreach Approval Guard",
          role: "Prevents auto-sending without rep review",
          instructions: "Always require human click before email send.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: [],
          maxIterations: 2,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 420, y: 340 },
        },
      ],
      edges: [
        { id: "e1", source: "mgr-sales", target: "wf-scorer", kind: "delegates", label: "score" },
        { id: "e1b", source: "wf-scorer", target: "mgr-sales", kind: "delegates", label: "needs info" },
        { id: "e2", source: "wf-scorer", target: "wf-outreach", kind: "fixed_step", label: "score >= 60" },
        { id: "e3", source: "wf-scorer", target: "kb-icp", kind: "fixed_step", label: "rubric" },
        { id: "e4", source: "wf-scorer", target: "tool-crm", kind: "fixed_step", label: "enrich" },
        { id: "e5", source: "wf-outreach", target: "grd-spam", kind: "fixed_step", label: "review" },
      ],
    },
    files: [
      {
        path: "index.html",
        language: "html",
        content: buildPreviewHtml(
          "Sales Lead Qualifier",
          "Scores inbound B2B leads and drafts rep-ready outreach",
          "#2563EB",
          [
            "VP Eng at 180-person fintech asking for SOC2 sandbox",
            "Student exploring free tier for hackathon",
          ],
          {
            "VP Eng at 180-person fintech asking for SOC2 sandbox":
              "ICP Score: 92 / 100 (High Priority)\nSignals: VP decision-maker, mid-market headcount, compliance requirement.\nDraft Email: Hi — saw your note on SOC2-isolated sandboxes for your 180-person team. Happy to walk through our Firecracker architecture Thursday.",
            "Student exploring free tier for hackathon":
              "ICP Score: 28 / 100 (Self-Serve Track)\nDraft Email: Thanks for trying Architect! Here is our quickstart guide for Demo Mode.",
          }
        ),
      },
      {
        path: "agents/crew.py",
        language: "python",
        content: `from crewai import Agent, Task, Crew\n\nicp_scorer = Agent(role="ICP Scorer", goal="Score inbound B2B leads")\noutreach = Agent(role="Outreach Drafter", goal="Draft concise replies")\n`,
      },
      {
        path: "AGENTS.md",
        language: "markdown",
        content: "# Sales Lead Qualifier\nScores inbound leads and drafts human-approved outreach.\n",
      },
    ],
    sampleQuestions: [
      "VP Eng at 180-person fintech asking for SOC2 sandbox",
      "Student exploring free tier for hackathon",
      "Head of Operations at logistics SaaS migrating from Zapier",
    ],
  },
  {
    id: "hr-policy-assistant",
    name: "HR policy assistant",
    tagline: "Knowledge-heavy Q&A with strict grounding guardrails",
    description:
      "Answers employee questions about PTO, parental leave, and reimbursements using indexed handbook excerpts with citations.",
    badge: "Knowledge RAG",
    framework: "native",
    plan: {
      summary:
        "Provide grounded answers from company HR handbooks while refusing unsupported legal or payroll guesses.",
      users: "Employees and People Ops teams",
      mainFlow: [
        "Employee asks a policy question",
        "Handbook Retriever pulls matching policy clauses",
        "Grounding Guardrail verifies every claim cites a handbook section",
      ],
      agents: [
        { name: "Policy Concierge", role: "Answers employee questions clearly", kind: "manager" },
        { name: "Grounding Guard", role: "Blocks uncited or speculative claims", kind: "support" },
      ],
      screens: [
        { name: "Ask People Ops", purpose: "Search policies with cited clauses", blocks: ["Question bar", "Answer + Citations", "Escalate to HR"] },
      ],
      exclusions: [
        { id: "ex-1", text: "Personal salary or performance review lookup", excluded: true },
      ],
    },
    agentGraph: {
      nodes: [
        {
          id: "mgr-hr",
          type: "manager",
          label: "Policy Concierge",
          role: "Answers handbook questions",
          instructions: "Always cite handbook section numbers.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: ["notes"],
          maxIterations: 25,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 220, y: 40 },
        },
        {
          id: "wf-hr-retrieve",
          type: "workflow",
          label: "Clause Verifier",
          role: "Validates policy applicability by region & tenure",
          instructions: "Cross-check exceptions and loop back if clarification needed.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: ["notes"],
          maxIterations: 25,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 380, y: 180 },
        },
        {
          id: "kb-handbook",
          type: "knowledge",
          label: "Employee Handbook KB",
          role: "Leave, benefits, expense policies",
          instructions: "Chunk size 512 tokens.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: [],
          maxIterations: 2,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 80, y: 200 },
        },
        {
          id: "tool-hris",
          type: "tool",
          label: "Policy Index Tool",
          role: "Semantic lookup over handbook sections",
          instructions: "Return top 3 grounded paragraphs.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: ["notes"],
          maxIterations: 2,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 160, y: 340 },
        },
        {
          id: "grd-cite",
          type: "guardrail",
          label: "Citation Guardrail",
          role: "Requires handbook source for every claim",
          instructions: "Reject ungrounded answers.",
          modelId: "mock-architect-1",
          framework: "native",
          tools: [],
          maxIterations: 2,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 380, y: 340 },
        },
      ],
      edges: [
        { id: "e1", source: "mgr-hr", target: "kb-handbook", kind: "fixed_step", label: "retrieve" },
        { id: "e2", source: "mgr-hr", target: "wf-hr-retrieve", kind: "delegates", label: "verify" },
        { id: "e2b", source: "wf-hr-retrieve", target: "mgr-hr", kind: "delegates", label: "refine" },
        { id: "e3", source: "kb-handbook", target: "tool-hris", kind: "fixed_step", label: "search" },
        { id: "e4", source: "wf-hr-retrieve", target: "grd-cite", kind: "fixed_step", label: "cite check" },
      ],
    },
    files: [
      {
        path: "index.html",
        language: "html",
        content: buildPreviewHtml(
          "HR Policy Assistant",
          "Grounded answers with handbook citations & PII redaction",
          "#B7791F",
          [
            "How many days of parental leave do new parents get?",
            "What is the home office equipment stipend?",
          ],
          {
            "How many days of parental leave do new parents get?":
              "Answer: Full-time employees receive 16 weeks of paid parental leave within 12 months of birth or adoption.\nCitation: Employee Handbook §6.2",
            "What is the home office equipment stipend?":
              "Answer: Up to $1,000 upon onboarding plus $50/month internet reimbursement.\nCitation: Expense Policy §3.4",
          }
        ),
      },
      {
        path: "knowledge/handbook.md",
        language: "markdown",
        content: "## §6.2 Parental Leave\n16 weeks paid leave.\n\n## §3.4 Remote Stipend\n$1,000 setup + $50/month internet.\n",
      },
      {
        path: "AGENTS.md",
        language: "markdown",
        content: "# HR Policy Assistant\nNever answer without citing Employee Handbook sections.\n",
      },
    ],
    sampleQuestions: [
      "How many days of parental leave do new parents get?",
      "What is the home office equipment stipend?",
      "Can unused PTO roll over to next year?",
    ],
  },
  {
    id: "contract-clause-reviewer",
    name: "Contract Clause Reviewer",
    tagline: "Flags risky indemnification, IP, and auto-renewal terms",
    description:
      "Scans vendor MSAs and SaaS agreements clause-by-clause, highlighting non-standard risk and suggesting redlines.",
    badge: "Legal Ops",
    framework: "autogen",
    plan: {
      summary:
        "Review vendor contracts against company legal playbook, surface risky clauses, and propose fallback wording.",
      users: "Procurement managers and founders",
      mainFlow: [
        "Paste contract snippet or upload clause",
        "Risk Analyzer compares against fallback playbook",
        "Redline Proposer suggests balanced counter-language",
      ],
      agents: [
        { name: "Clause Analyzer", role: "Detects uncapped liability & auto-renewal traps", kind: "workflow" },
        { name: "Redline Proposer", role: "Generates standard fallback text", kind: "workflow" },
      ],
      screens: [
        { name: "Clause Review", purpose: "Inspect severity tags and copy redline", blocks: ["Clause input", "Risk flags", "Suggested redline"] },
      ],
      exclusions: [
        { id: "ex-1", text: "Binding legal sign-off without counsel", excluded: true },
      ],
    },
    agentGraph: {
      nodes: [
        {
          id: "wf-risk",
          type: "workflow",
          label: "Clause Analyzer",
          role: "Flags liability caps, IP assignment, notice windows",
          instructions: "Classify Low / Medium / High risk.",
          modelId: "mock-architect-1",
          framework: "autogen",
          tools: ["notes"],
          maxIterations: 3,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 140, y: 80 },
        },
        {
          id: "wf-redline",
          type: "workflow",
          label: "Redline Proposer",
          role: "Drafts mutual liability & 30-day termination clause",
          instructions: "Provide clean track-changes wording.",
          modelId: "mock-architect-1",
          framework: "autogen",
          tools: ["notes"],
          maxIterations: 3,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 400, y: 80 },
        },
      ],
      edges: [
        { id: "e1", source: "wf-risk", target: "wf-redline", kind: "fixed_step", label: "high/med risk" },
      ],
    },
    files: [
      {
        path: "index.html",
        language: "html",
        content: buildPreviewHtml(
          "Contract Clause Reviewer",
          "Playbook-checked risk flags & fallback redlines",
          "#0E7C66",
          [
            "Vendor liability capped at $500 while customer indemnity is unlimited",
            "Auto-renews for 24 months unless cancelled 90 days prior",
          ],
          {
            "Vendor liability capped at $500 while customer indemnity is unlimited":
              "Risk: HIGH (Asymmetric Liability)\nSuggested Redline: Cap aggregate liability mutually at 12 months of fees paid.",
            "Auto-renews for 24 months unless cancelled 90 days prior":
              "Risk: MEDIUM (Long Lock-in)\nSuggested Redline: 12-month renewal with 30-day written notice.",
          }
        ),
      },
      {
        path: "agents/reviewer.py",
        language: "python",
        content: "# AutoGen clause review pipeline\nPLAYBOOK = ['mutual_liability_cap', '30_day_notice', 'no_ip_transfer']\n",
      },
      {
        path: "AGENTS.md",
        language: "markdown",
        content: "# Contract Clause Reviewer\nAdvisory only; always remind user to confirm with legal counsel.\n",
      },
    ],
    sampleQuestions: [
      "Vendor liability capped at $500 while customer indemnity is unlimited",
      "Auto-renews for 24 months unless cancelled 90 days prior",
      "Vendor owns all derivative data outputs",
    ],
  },
  {
    id: "oncall-incident-summarizer",
    name: "On-Call Incident Summarizer",
    tagline: "Correlates alerts, logs, and timeline into status updates",
    description:
      "Turns noisy PagerDuty alerts and stack traces into structured root-cause hypotheses, Slack updates, and postmortem drafts.",
    badge: "SRE / DevOps",
    framework: "langgraph",
    plan: {
      summary:
        "Ingest incident logs and alert timelines, isolate likely root cause, and draft clear stakeholder status updates.",
      users: "On-call engineers and incident commanders",
      mainFlow: [
        "Paste error log or alert payload",
        "Log Correlator extracts failing service and timeline",
        "Comms Agent produces internal Slack update + customer status text",
      ],
      agents: [
        { name: "Log Correlator", role: "Finds anomalous error spike and affected service", kind: "workflow" },
        { name: "Incident Comms", role: "Drafts internal & external status updates", kind: "workflow" },
      ],
      screens: [
        { name: "Incident War Room", purpose: "Paste logs and generate status comms", blocks: ["Log paste box", "Timeline summary", "Status update copy"] },
      ],
      exclusions: [
        { id: "ex-1", text: "Automated production Kubernetes restarts", excluded: true },
      ],
    },
    agentGraph: {
      nodes: [
        {
          id: "wf-correlate",
          type: "workflow",
          label: "Log Correlator",
          role: "Parses tracebacks & timestamps",
          instructions: "Identify first failing dependency and blast radius.",
          modelId: "mock-architect-1",
          framework: "langgraph",
          tools: ["database"],
          maxIterations: 4,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 140, y: 80 },
        },
        {
          id: "wf-comms",
          type: "workflow",
          label: "Incident Comms",
          role: "Drafts Slack & statuspage blurbs",
          instructions: "Keep customer update jargon-free.",
          modelId: "mock-architect-1",
          framework: "langgraph",
          tools: ["chat"],
          maxIterations: 3,
          piiRedaction: true,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 400, y: 80 },
        },
      ],
      edges: [
        { id: "e1", source: "wf-correlate", target: "wf-comms", kind: "fixed_step", label: "summary" },
      ],
    },
    files: [
      {
        path: "index.html",
        language: "html",
        content: buildPreviewHtml(
          "On-Call Incident Summarizer",
          "Turns noisy stack traces into clear timelines & status updates",
          "#C0392B",
          [
            "502 Bad Gateway spike on checkout-api after deploy #812",
            "Postgres connection pool exhausted in worker-eu-west",
          ],
          {
            "502 Bad Gateway spike on checkout-api after deploy #812":
              "Root Cause Signal: Upstream timeout on checkout-api right after deploy #812.\nSlack Update: [SEV-2] Investigating elevated 502s on checkout-api since 14:08 UTC; rollback of #812 recommended.",
            "Postgres connection pool exhausted in worker-eu-west":
              "Root Cause Signal: Idle-in-transaction leak in worker-eu-west.\nAction: Drain worker pool and inspect long-running queries.",
          }
        ),
      },
      {
        path: "agents/incident.py",
        language: "python",
        content: "# Incident summarization workflow\nSEVERITY_LEVELS = ['SEV-1', 'SEV-2', 'SEV-3']\n",
      },
      {
        path: "AGENTS.md",
        language: "markdown",
        content: "# On-Call Incident Summarizer\nNever fabricate metrics or timestamps not present in logs.\n",
      },
    ],
    sampleQuestions: [
      "502 Bad Gateway spike on checkout-api after deploy #812",
      "Postgres connection pool exhausted in worker-eu-west",
      "Redis cache eviction storm during flash sale",
    ],
  },
  {
    id: "timeseries-forecaster",
    name: "Time-Series Forecaster",
    tagline: "Forecasts weekly demand & explains anomaly drivers",
    description:
      "Analyzes historical metric series, computes short-horizon projections, and narrates seasonality or outlier drivers.",
    badge: "Analytics",
    framework: "custom_python",
    plan: {
      summary:
        "Forecast upcoming operational metrics from historical series and explain key drivers in plain English.",
      users: "Ops analysts and founders",
      mainFlow: [
        "Load historical weekly numbers",
        "Forecast Engine computes 4-week projection + confidence band",
        "Narrative Analyst explains trend and anomaly drivers",
      ],
      agents: [
        { name: "Forecast Engine", role: "Computes rolling trend & seasonality", kind: "workflow" },
        { name: "Narrative Analyst", role: "Explains forecast in executive summary", kind: "workflow" },
      ],
      screens: [
        { name: "Forecast Studio", purpose: "Run projections and inspect confidence bands", blocks: ["Metric selector", "4-week forecast", "Driver notes"] },
      ],
      exclusions: [
        { id: "ex-1", text: "Automated inventory purchase order placement", excluded: true },
      ],
    },
    agentGraph: {
      nodes: [
        {
          id: "wf-forecast",
          type: "workflow",
          label: "Forecast Engine",
          role: "Runs trend + seasonal decomposition",
          instructions: "Output point estimate and 90% interval.",
          modelId: "mock-architect-1",
          framework: "custom_python",
          tools: ["database"],
          maxIterations: 3,
          piiRedaction: false,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 140, y: 80 },
        },
        {
          id: "wf-narrator",
          type: "workflow",
          label: "Narrative Analyst",
          role: "Summarizes drivers for non-technical readers",
          instructions: "Highlight week-over-week delta clearly.",
          modelId: "mock-architect-1",
          framework: "custom_python",
          tools: ["notes"],
          maxIterations: 2,
          piiRedaction: false,
          groundingCheck: true,
          injectionShield: true,
          position: { x: 400, y: 80 },
        },
      ],
      edges: [
        { id: "e1", source: "wf-forecast", target: "wf-narrator", kind: "fixed_step", label: "metrics" },
      ],
    },
    files: [
      {
        path: "index.html",
        language: "html",
        content: buildPreviewHtml(
          "Time-Series Forecaster",
          "4-week demand forecast with confidence bounds & plain commentary",
          "#0E7C66",
          [
            "Forecast next 4 weeks of SaaS signups (+12% MoM trend)",
            "Explain sudden dip in Week 42 support volume",
          ],
          {
            "Forecast next 4 weeks of SaaS signups (+12% MoM trend)":
              "4-Week Forecast: 1,240 → 1,310 → 1,385 → 1,460 signups (±6% CI)\nDriver: Sustained +12% MoM organic momentum with Friday peak.",
            "Explain sudden dip in Week 42 support volume":
              "Anomaly Note: -24% ticket drop aligns with v2.4 onboarding checklist release.",
          }
        ),
      },
      {
        path: "agents/forecaster.py",
        language: "python",
        content: "def forecast_next_4_weeks(series):\n    slope = (series[-1] - series[0]) / max(1, len(series) - 1)\n    return [round(series[-1] + slope * i, 1) for i in range(1, 5)]\n",
      },
      {
        path: "AGENTS.md",
        language: "markdown",
        content: "# Time-Series Forecaster\nAlways report confidence bounds alongside point forecasts.\n",
      },
    ],
    sampleQuestions: [
      "Forecast next 4 weeks of SaaS signups (+12% MoM trend)",
      "Explain sudden dip in Week 42 support volume",
      "Estimate Q1 compute GPU hours based on last 8 weeks",
    ],
  },
];

export function getTemplateById(id: string): AppTemplate | undefined {
  return APP_TEMPLATES.find((tpl) => tpl.id === id);
}
