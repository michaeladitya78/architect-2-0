# Architect 2.0 — Technical Architecture & Design Decisions

![Architect 2.0 System Architecture](./architecture-diagram.svg)

## 1. The Two Operating Modes (C1)
Architect 2.0 keeps **one codebase, one three-lens UI (`Simple`, `Studio`, `Code`), and one repository interface**, running in two modes:

1. **Free Mode (default for prototype and M.Tech thesis)**:
   - The **Agent Harness** runs directly in the browser.
   - Models are local (**Ollama / LM Studio / WebGPU**), user-owned BYOK keys encrypted in **IndexedDB** via WebCrypto (`PBKDF2` + `AES-GCM`), or the deterministic **MockAdapter** fallback.
   - Generated front-ends run inside a **sandboxed browser iframe** (Tier 2 sandbox) with a `postMessage` telemetry bridge — zero cloud compute cost and zero environment secrets required.
2. **Cloud Mode (production design)**:
   - Stateless **Harness Workers** run behind a session-ordered queue, executing code inside **Firecracker microVMs**.
   - Server-side **Model Router + Token Buckets** (backed by Redis) enforce per-model budgets and route through an **Egress Secret Proxy**.
   - Control-plane state persists in **Supabase Postgres (RLS)** and workspace snapshots live in **Object Storage**.
   - In the prototype, cloud services share clean TypeScript interfaces (`supabase/schema.sql`, `src/lib/*`) and degrade gracefully to simulated mode when unconfigured.

---

## 2. Services, Rationale & Failure Handling (C2)

| Concern | Choice | Why | Notes / Limits |
| --- | --- | --- | --- |
| **Sandboxes (Cloud)** | **Firecracker microVMs** (E2B first, self-hosted later) | Per-tenant kernel isolation, fast start from snapshots, full Linux for Node and Python | E2B Hobby credit & 1 h session limits; self-host on bare-metal/Nitro when steady |
| **Sandboxes (Free)** | **Sandboxed browser `iframe`** (+ optional WebContainers / Pyodide) | Zero server cost; instant HMR | WebContainers needs COOP/COEP headers & license; Pyodide lacks heavy native Python wheels |
| **Agent Harness** | Event-driven FSM (`plan → edit → verify → repair → stop`) with tool checkpoints | Reliability, cost control, and resumability | `StopHook` budget caps at **50% / 80% / 100%**; default **10 iterations/turn** |
| **Edits** | Structural edits where a parser exists (Tree-sitter), else exact-match search/replace patches | Fewer broken files than blind full-file rewrites | Parser catches syntax only; type/runtime errors come from the verifier |
| **Verifier** | Cheap-to-expensive pipeline: syntax → typecheck → unit tests → headless render → preview bridge errors | Catch fast failures before burning tokens | Every stage's time & token cost is logged |
| **Model-Agnostic Layer** | **Canonical Event Stream** + one adapter per provider (`mock`, `ollama`, `openai-compat`, `gemini`, `anthropic`) | Switching models mid-project never touches the harness | Normalizes streaming, tool calls, usage, errors; JSON-schema constrained output where supported |
| **Local Models** | **Ollama / LM Studio / vLLM** (+ WebGPU optional) | Free and private | Requires `OLLAMA_ORIGINS` for HTTPS origins; works in Chrome/Edge/Firefox, unreliable in Safari |
| **Router** | Per-model **token buckets** + **chance-constrained assignment** (Section 5) | Prevents `429` storms and runaway cost | Limits are user-configurable in `/models`, never hardcoded |
| **Frontend ↔ Backend** | HTTPS for CRUD + one WebSocket (or SSE) per session for chat/build events | Simple, firewall-friendly | Events are idempotent and carry sequence numbers for reconnect |
| **Frontend ↔ Sandbox** | Sandbox daemon (file write, exec, port info) behind gateway; wildcard preview subdomain | Origin isolation & live HMR | Preview runs on a separate registrable domain so preview JS cannot read platform cookies |
| **Proxy / Gateway** | Reverse proxy (**Caddy** or **Envoy**, Cloudflare in front) + **Egress Secret Proxy** | TLS, JWT auth, WebSockets, wildcard routing, wake-on-request | Egress proxy injects secrets in flight, rate-limits, blocks `169.254.169.254` / RFC1918, logs requests |
| **GitHub** | **GitHub App** (fine-grained permissions, short-lived tokens, signed webhooks) | Safer than broad PATs | Import = shallow clone; each AI turn = commit on work branch; push webhooks trigger fetch/rebase |
| **Data** | **Postgres** (Supabase RLS), **Redis** (buckets/queues), **Object Storage** (snapshots) | Standard, horizontally scalable | Prototype mirrors Postgres tables in IndexedDB (`Dexie`) |
| **Deploy (User Apps)** | Pipeline: `Build → Checks → Release` across 3 targets (`Publish on Architect`, `Free Stack`, `Self-Host Docker Bundle`) | Serves both non-technical makers and devops teams | Free tiers sleep/pause — cold-start warnings shown inline |
| **Deploy (Platform)** | Frontend on CDN/edge; API & harness workers on Kubernetes; sandbox fleet on bare-metal/E2B | Independent scaling of UI, control plane, and data plane | Prototype runs cleanly on Vercel/Cloudflare Pages + Supabase |
| **Observability** | OpenTelemetry traces per turn, token/cost counters, repair-loop run logs | Debugging + M.Tech thesis empirical evaluation | Experiment Lab (`/lab`) reads and analyzes exported logs |

---

## 3. End-to-End Walkthrough: Prompt to Live App (C3)
1. **Prompt Intake**: User submits a prompt; the client opens a session and emits `turn.start` with prompt, chosen model, and budget limits.
2. **Authentication & Routing**: Edge gateway validates JWT (or enters local Free Mode) and routes to the session service.
3. **Context Assembly**: Harness builds a cache-friendly stable prefix (`system prompt + project spec`) plus relevant files and a minimal tool subset for the current step.
4. **Clarify & Plan**: Planner emits either a 3-question clarification card or the 4-card Plan (`What we'll build`, `Agents`, `Screens`, `Not in v1`).
5. **Sandbox Claim**: Once the user clicks **Build it**, the orchestrator claims a Firecracker sandbox (Cloud) or prepares the local sandboxed preview iframe (Free Mode).
6. **Bounded Repair Loop**: For each sub-task, the router assigns an admissible model within token-bucket slack; the model emits patches; the editor applies exact diffs; the verifier runs cheap-to-expensive checks; diagnostics loop back until `verified` or `capped`.
7. **Checkpoints & Build Theater**: Each verified step creates a commit on the work branch and a version snapshot while streaming stage progress (`Understanding → Designing agents → Building screens → Checking it works`) to the active lens.
8. **Live Preview**: Dev server boots; wildcard reverse proxy serves the preview origin and the injected bridge script streams runtime errors back to the verifier.
9. **Deploy**: User chooses a deployment target; pipeline builds, checks, releases, and returns a shareable URL with rollback support.

---

## 4. Cloud Scaling Design (C4)
- **Deduplicated CoW Sandboxes**: Shared read-only base images with per-sandbox copy-on-write overlays, backed by a warm pool of paused Firecracker microVMs and automatic hibernation to Object Storage when idle.
- **Stateless Harness Workers**: Fed by a queue with per-session ordering and consistent session routing to maximize provider prompt-cache hits.
- **Control Plane vs Data Plane Isolation**: Preview traffic flows through the Edge Reverse Proxy straight to sandboxes, keeping API pods stateless and autoscaled on queue depth.
- **Per-Tenant Quotas**: Concurrency caps and token-bucket limits prevent noisy neighbors. Numeric latency/density targets are measured and reported in Experiment Lab rather than assumed.

---

## 5. Thesis Algorithms Implemented in Code (C5)

### 5.1 Per-Model Token Bucket (`src/lib/router/token-bucket.ts`)
$$b \leftarrow \min\left(B,\; b - \text{used} + r \cdot \Delta t\right)$$
Requests are rejected or rerouted along the priority failover chain whenever $b < \text{estimate}$.

### 5.2 Chance-Constrained Model Router (`src/lib/router/chance-router.ts`)
Assign $K$ sub-tasks to admissible zero-cost models $m \in M$:
$$\max_{x_{k,m} \in \{0,1\}} \sum_{k=1}^{K} \sum_{m \in M} (\alpha \cdot \text{quality}_{k,m} - \beta \cdot \text{latency}_{k,m}) x_{k,m}$$
subject to $\sum_{m \in M} x_{k,m} = 1\;\forall k$, and for every model $m$:
$$\sum_{k=1}^{K} \mu_{k,m} x_{k,m} + z \sqrt{\sum_{k=1}^{K} \sigma^2_{k,m} x_{k,m}} \le b_m$$
where $z = \sqrt{(1 - \varepsilon)/\varepsilon}$ (Cantelli inequality, default) or $z = \Phi^{-1}(1 - \varepsilon)$ (Gaussian bound, optional). Uses **exact enumeration** when $|M|^K \le 50{,}000$, and **greedy assignment with feasibility repair** otherwise, logging the decision, objective score, and remaining slack per model.

### 5.3 Absorbing Markov Chain Repair-Loop Model (`src/lib/lab/markov.ts`)
Transitions across transient states `["plan", "edit", "syntax_err", "type_err", "runtime_err"]` and absorbing states `["verified", "capped"]` yield empirical transition sub-matrix $Q$ and cost vector $c$. Using `mathjs`:
$$N = (I - Q)^{-1}, \qquad \mathbb{E}[\text{steps}] = N \cdot \mathbf{1}, \qquad \mathbb{E}[\text{tokens}] = N \cdot c$$

### 5.4 Agent Graph Structural Checks & Layout (`src/lib/agents/graph-checks.ts`)
- **Tarjan's Strongly Connected Components (SCC)**: Flags any multi-node cycle lacking a finite `maxIterations` cap (`"This loop could run forever. Add a cap."`).
- **Condensation DAG & Topological Order**: Collapses SCCs to verify execution ordering.
- **Layered Drawing**: Computes node coordinates via `@dagrejs/dagre`.

---

## 6. Architecture Diagram (Mermaid, C6)

```mermaid
flowchart LR
  subgraph Browser
    UI["Workspace UI: Simple/Studio/Code"]
    Harness["Client harness - free mode"]
    Vault["Encrypted key vault"]
    Iframe["Preview iframe + bridge"]
    UI --> Iframe
  end

  subgraph Edge
    Gateway["Reverse proxy / gateway"]
    Egress["Egress secret proxy"]
  end

  subgraph Execution
    CloudVM["Firecracker microVM - cloud"]
    FreeSandbox["In-browser sandbox - free"]
  end

  subgraph ControlPlane["Control plane"]
    API["API + session service"]
    Workers["Harness workers"]
    Router["Model router + tokenbuckets"]
    GHDeploy["GitHub + deploy service"]
    API --> Workers
    Workers --> Router
    API --> GHDeploy
  end

  subgraph Data
    Postgres[("Postgres")]
    Redis[("Redis")]
    Obj[("Object storage")]
    Obs["Observability"]
  end

  subgraph Models
    LocalModels["Ollama / vLLM / WebGPU"]
    BYOK["BYOK cloud APIs"]
  end

  GitHub[("GitHub")]
  DeployTargets[("Deploy targets")]

  UI --> Gateway
  Gateway --> API
  Gateway -->|preview| CloudVM
  Harness --> FreeSandbox
  Harness --> LocalModels
  Harness --> BYOK
  Workers --> CloudVM
  CloudVM --> Egress
  Egress --> Router
  Router --> BYOK
  Router --> Redis
  Workers --> Obs
  Workers --> Obj
  GHDeploy --> Postgres
  GHDeploy --> GitHub
  GHDeploy --> DeployTargets
```

---

## 7. Data Model & Security Boundary (C7)
Defined in [supabase/schema.sql](file:///d:/Downloads/architect%202.0/supabase/schema.sql) with strict **owner-only RLS** (`auth.uid() = owner_id`) across `profiles`, `projects`, `versions`, `messages`, `deployments`, and `usage_events`. API keys are **never** stored in Postgres; Demo Mode mirrors these tables locally in IndexedDB via Dexie.
