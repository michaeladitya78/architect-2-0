# Architect 2.0 — Repository Audit (`M0`)

**Date:** 2026-12-13  
**Branch / Commit audited:** `main` (`612e1ef`)  
**Mode during audit:** Demo Mode (no `.env.local`, no Supabase env vars)

---

## 1. Command Verification Summary

| Command | Exit Code | Result & Exact Output / Errors |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | `0` | `Lockfile is up to date, resolution step is skipped. Already up to date.` |
| `pnpm typecheck` (`tsc --noEmit`) | `0` | Passed with 0 TypeScript errors. |
| `pnpm lint` (`eslint`) | `0` | Passed with 0 ESLint errors or warnings. |
| `pnpm test` (`vitest run`) | `0` | `Test Files 11 passed (11)`, `Tests 22 passed (22)` in `happy-dom`. |
| `pnpm dev --port 3011` + route probe | `0` (probe) | Server started cleanly (`Ready in 2.3s`), `GET /api/health` returned `200`. **Dev stderr warning on `/`**: `Error: Route "/": Could not validate instant because an error prevented the target segment from rendering. [cause]: Error: NEXT_REDIRECT at RootPage (src\app\page.tsx:4:11)`. |

*(Note: `pnpm build` was not re-run inside M0 to keep the audit read-only; it had previously passed across 14 routes on commit `612e1ef`.)*

---

## 2. Route & Feature Audit Table

| Route / Feature | Status | Evidence | Blockers / First Error Text |
| --- | --- | --- | --- |
| `/` (`src/app/page.tsx`) | **partial** | Returns HTTP `307` redirecting to `/home`. | Dev stderr logs: `Error: Route "/": Could not validate instant because an error prevented the target segment from rendering. [cause]: Error: NEXT_REDIRECT` due to `cacheComponents: true` + `redirect("/home")`. |
| `/api/health` (`src/app/api/health/route.ts`) | **works** | HTTP `200`; Zod-validated JSON `{ ok: true, mode: "demo", supabase: "demo" }`; tested in `tests/health.test.ts`. | None. |
| `/login` (`src/app/(marketing)/login/page.tsx`) | **works** | HTTP `200`; split layout, Google/GitHub simulated buttons, magic-link sending/sent/30s-resend/error states, Demo entry. | OAuth/magic link are simulated until Supabase env vars are provided. |
| `/auth/callback` (`src/app/auth/callback/route.ts`) | **works** | Exchanges Supabase code when configured; redirects cleanly in Demo Mode. | None. |
| `/onboarding` (`src/app/(app)/onboarding/page.tsx`) | **works** | HTTP `200`; 3-step lens picker, live Ollama `http://localhost:11434/api/tags` probe, optional WebCrypto vault setup, Demo AI option. | None. |
| `/home` (`src/app/(app)/home/page.tsx`) | **placeholder** | HTTP `200`; simple starter prompt box that redirects to `/p/demo-workspace` with `"Shell Preview"` badge. | Missing F2 auto-grow textarea, scope chips, file attach, Import modal, 6 template gallery cards, and recent projects list. |
| `/projects` (`src/app/(app)/projects/page.tsx`) | **works** | HTTP `200`; backed by `getProjectRepo()` (`IndexedDbRepo` / `SupabaseRepo`); search, status filter, archived toggle, grid/list, create/rename/archive/delete dialogs; tested in `tests/project-repo.test.ts`. | First-load seeded projects (3 or 6 templates) are not auto-seeded into `db.projects` yet (`ensureSeededDemoData()` only seeds preferences, limits, and router log). |
| `/p/[id]` (`src/app/(app)/p/[id]/page.tsx`) | **placeholder** | HTTP `200` on `/p/demo-workspace`; renders `WorkspaceShellPreview` (3 static lens description cards + `"Simulated"` badge). | Missing workspace resizable layout, chat panel, plan cards, build engine/theater, sandboxed preview iframe + bridge, code lens, versions, agent graph UI, GitHub drawer, deploy modal. |
| `/models` (`src/app/(app)/models/page.tsx`) | **works** | HTTP `200`; Local (Ollama/LM Studio/WebGPU probes + pull command), Encrypted Vault (PBKDF2+AES-GCM unlock/add/test/remove), Limits (sliders, 50%/80% bucket gauges, priority reorder, `"Simulate a rate-limit spike"`, Router Log). | Chance-constrained router (`src/lib/router/chance-router.ts`) is implemented & unit-tested, but not yet surfaced in a `"Why this model?"` panel on `/models`. |
| `/lab` (`src/app/(app)/lab/page.tsx`) | **placeholder** | HTTP `200`; renders `EmptyState` (`"Telemetry Pending"`). | Backend Markov math exists in `src/lib/lab/markov.ts` (`tests/markov-lab.test.ts`), but `/lab` UI is not wired to run logs, $Q/N$ matrices, or Cantelli budgets yet. |
| `/settings/general` (`src/app/(app)/settings/general/page.tsx`) | **placeholder** | HTTP `200`; renders `EmptyState`. | None (placeholder page). |
| `/settings/profile`, `/settings/secrets`, `/settings/usage`, `/settings/danger` | **missing** | Probed all 4 routes; all returned HTTP `404`. | Routes not created yet (`404` on request). |
| `/live/[slug]` | **missing** | Probed `/live/demo`; returned HTTP `404`. | Route not created yet (`404` on request). |
| `/dev/kit`, `/dev/models` | **missing** | Probed both; returned HTTP `404`. | Dev test routes not created yet (`404` on request). |
| `src/lib/flags.ts` (Showcase vs Full flag) | **missing** | Not present in `src/lib/`. | Mode switching currently checks `isSupabaseConfigured()` only, not `NEXT_PUBLIC_APP_MODE`. |
| `README.md` | **placeholder** | Default `create-next-app` README text (36 lines). | Needs Architect 2.0 overview, status table, and showcase/full run instructions. |

---

## 3. Status Mapped Against Original Task List (`T00`–`T39`)

| Task(s) | Area | Status | Evidence & Notes |
| --- | --- | --- | --- |
| **T00** | Bootstrap | **partial** | Next 16.5.1, Tailwind v4, shadcn (`@base-ui/react`), ESLint, Vitest, `AGENTS.md`, `docs/VERSIONS.md` present. Missing full-stack packages (`@xyflow/react`, `@monaco-editor/react`, `@xterm/xterm`, `react-resizable-panels`, `jszip`, `diff`, `@playwright/test`) deferred until needed. |
| **T01** | Design tokens & theme | **partial** | Light/Dark palette, Inter & JetBrains Mono self-hosted fonts, radius, motion, and `ThemeToggle` work in `src/app/globals.css`. `/dev/kit` route is missing (`404`). |
| **T02** | App shell & routes | **partial** | `TopBar`, collapsible `SideNav`, `LensSwitcher`, and `CommandPalette` (`Ctrl+K`) work. Sub-routes `/settings/profile|secrets|usage|danger` and `/live/[slug]` return `404`; no custom `not-found.tsx` yet. |
| **T03** | Supabase wiring & schema | **works** | `src/lib/auth/supabase.ts`, `supabase-server.ts`, `.env.example`, `supabase/schema.sql` (6 tables + RLS + `handle_new_user()` trigger + live read policy), `/api/health` all present. |
| **T04** | Login & route protection | **works** | `/login` (F1 states), `/auth/callback`, `src/proxy.ts` (Next 16 proxy convention), `Demo mode` badge & sign-out in `TopBar`. |
| **T05** | Onboarding wizard | **works** | `/onboarding` 3-step wizard with lens selection, live Ollama probe, optional vault key creation, and skip/demo options. Note: new users are not automatically redirected to `/onboarding` yet. |
| **T06** | Project repository layer | **works** | `ProjectRepo`, `IndexedDbRepo`, `SupabaseRepo`, `getProjectRepo()`, Zod schemas, `/projects` full CRUD UI, and `tests/project-repo.test.ts` (2 tests passing). |
| **T07** | Key vault | **partial** | `src/lib/vault/crypto.ts` (PBKDF2 120k + AES-GCM) & `store.ts` + `tests/vault-crypto.test.ts` (3 tests passing). Auto-lock inactivity timer not implemented yet. |
| **T08** | Canonical types & Mock adapter | **partial** | `src/lib/models/types.ts` + `mock.ts` stream `text` & `usage` chunks (`tests/adapters.test.ts`). Missing `tool_call` / `error(code, retryable)` events, template-specific deterministic build scripts, on-demand 429 flag, and `/dev/models`. |
| **T09** | Ollama adapter & probe | **partial** | `src/lib/models/adapters/ollama.ts` probes `/api/tags` (2s timeout) and calls `/api/chat` (`stream: false`), tested with mocked fetch. Streaming NDJSON and explicit `blocked(CORS)` classification not yet separated. |
| **T10** | Cloud adapters | **partial** | `openai-compat.ts`, `gemini.ts`, `anthropic.ts` exist with direct browser fetch & `testConnection`. Missing streaming SSE parsing, HTTP `429/5xx` retryable mapping, and per-provider unit tests. |
| **T11** | Token bucket & StopHook | **partial** | `src/lib/router/token-bucket.ts` implements refill, `50`/`80`/`100` thresholds, and `simulateRateLimitSpike` (`tests/token-bucket.test.ts`). Dedicated `StopHook` class with fake-timer Vitest tests not yet added. |
| **T12** | Router (C5) | **works** | `src/lib/router/chance-router.ts` implements Cantelli (`sqrt((1-eps)/eps)`) & Gaussian chance-constrained assignment (exact `<= 50k`, else greedy+repair) with `tests/chance-router.test.ts` (3 tests passing). |
| **T13** | Model Hub & status bar | **partial** | `/models` (`LocalModelsSection`, `VaultKeysSection`, `LimitsRouterSection`) works in Demo Mode & with Ollama/vault keys. Workspace bottom `StatusBar` component not built yet. |
| **T14–T16** | Home, Templates, Import | **partial** | All 6 B5 templates exist as typed data in `src/lib/templates/index.ts` (`tests/db-templates.test.ts`), but `/home` is a shell placeholder and the 6-template gallery & 3-tab Import modal are missing. |
| **T17–T19** | Workspace, Chat, Plan | **missing** | `/p/[id]` renders `WorkspaceShellPreview` placeholder; resizable panels, chat UI, question cards, and 4-card Plan tab are missing. |
| **T20–T21** | Build engine & Theater | **missing** | No `src/lib/harness/*` build loop or Build Theater UI exists yet. |
| **T22–T23** | Preview panel & Inspect | **missing** | No sandboxed `iframe` preview, `postMessage` error bridge, or `data-component` inspect mode UI exists yet (though templates emit `data-component` HTML). |
| **T24–T25** | Code lens & Versions | **missing** | No Monaco/file tree/diff/terminal UI or version restore drawer exists yet (though `db.versions` table & repo methods exist). |
| **T26–T28** | Agent graph, analysis, drawer | **partial** | Backend Tarjan SCC cycle check + condensation topological order + `@dagrejs/dagre` layout exist in `src/lib/agents/graph-checks.ts` (`tests/graph-checks.test.ts`), but React Flow canvas and 5-tab agent drawer UI are missing. |
| **T29–T30** | GitHub import & sync | **missing** | No `/api/github/import-proxy`, GitHub REST importer, or Sync/Promote drawer exists yet. |
| **T31–T32** | Deploy, self-host, `/live/[slug]` | **missing** | `deployments` table exists in Dexie & SQL schema, but Deploy modal, `jszip` bundle generator, `/live/[slug]` (`404`), and project settings/DB viewer are missing. |
| **T33** | Settings & Usage | **missing** | `/settings/general` is a placeholder; `/settings/profile`, `/settings/secrets`, `/settings/usage`, `/settings/danger` return `404`. |
| **T34** | Experiment Lab (C5) | **partial** | `src/lib/lab/markov.ts` computes $Q, R, N=(I-Q)^{-1}$, expected steps & tokens via `mathjs` (`tests/markov-lab.test.ts`), but `/lab` UI is a placeholder and lacks the star-chain SD check & Cantelli comparison view. |
| **T35–T39** | Polish, Demo tour, Docs, E2E, Deploy | **partial** | `docs/ARCHITECTURE.md` (Part C1–C7 + Mermaid), `docs/architecture-diagram.svg`, `docs/VERSIONS.md` exist. Missing `docs/QA.md`, `docs/DEMO.md`, `docs/ROADMAP.md`, `docs/DEPLOY.md`, `/demo` route, custom `README.md`, and Playwright E2E smoke test. |
