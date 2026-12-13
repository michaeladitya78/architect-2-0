# AGENTS.md: Architect 2.0

## What this project is
Architect 2.0 is a vibe-coding platform where a user describes an agentic application in plain language and
gets a plan, a running preview, an agent graph, editable code, GitHub sync and deployment. It serves
non-technical users and developers in ONE product through three "lenses": Simple, Studio, Code.
It is also a research testbed for an M.Tech thesis: every build run logs state transitions and token usage.

## Hard rules (follow always)
1. Work on ONE task at a time. Do not start the next task. Do not refactor unrelated files.
2. Before using any library API you are not 100% sure about, read its docs or the installed types in
   node_modules. Never invent function names, props, or package names. If a package does not exist, say so.
3. Use the latest stable versions installed by the official scaffolders (create-next-app, shadcn init).
   Record installed versions in docs/VERSIONS.md.
4. TypeScript strict mode. No `any` unless commented with the reason. Validate external data with zod.
5. After each task run: `pnpm typecheck && pnpm lint && pnpm test`. Fix failures. If the same failure persists
   after 3 attempts, STOP and report the exact error instead of trying random changes.
6. Never put secrets in code or git. API keys the user enters are encrypted in the browser (IndexedDB) and are
   NEVER sent to our own server or stored in Supabase.
7. The app must work in DEMO MODE with no env vars, no Supabase, no Ollama and no API keys:
   projects live in IndexedDB, and the model adapter falls back to the Mock adapter (realistic simulated streaming).
   Real services light up automatically when configured.
8. Every screen needs: loading state, empty state, error state. Every action that can fail shows a toast with a
   next step. No dead buttons: if a feature is simulated, show a small "Simulated" badge.
9. Accessibility: keyboard reachable, visible focus ring, aria-labels on icon buttons, color contrast AA.
10. At the end of each task output: (a) what you built, (b) files changed, (c) how I verify it in 3 steps,
    (d) anything you were unsure about. Then STOP.

## Stack
Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui + lucide-react + motion + zustand + zod +
Dexie (IndexedDB) + @supabase/ssr + @xyflow/react (agent graph) + @dagrejs/dagre (graph layout) +
@monaco-editor/react + @xterm/xterm + react-resizable-panels + sonner (toasts) + cmdk (command palette) +
jszip (export) + diff (diff view) + mathjs (thesis lab) + vitest (unit) + playwright (1 smoke test).
Package manager: pnpm. Node 20+.

## Folder layout
src/app/(marketing)/login, src/app/(app)/home, projects, p/[id] (workspace), models, settings/*, lab
src/app/api/* (only: health, github/import-proxy if needed; no LLM proxying)
src/components/ui (shadcn), src/components/{shell,home,workspace,agents,deploy,models,common}
src/lib/{db,auth,vault,models,router,harness,preview,github,deploy,lab,utils}
src/lib/models/adapters/{mock,ollama,openai-compat,gemini,anthropic}.ts
src/types/*, docs/*, supabase/schema.sql, tests/*

## Design system (own identity, do not copy other products)
Name: Architect 2.0. Feel: calm, precise, workshop-like. Warm neutral surfaces, one deep teal accent.
Light: bg #FAFAF7, surface #FFFFFF, ink #14161A, muted #5B6270, line #E4E4DE, accent #0E7C66, accent-ink #FFFFFF,
warn #B7791F, danger #C0392B, info #2563EB.
Dark: bg #0E1013, surface #151820, ink #ECEDEF, muted #9AA1AE, line #262B36, accent #2FBF9F, accent-ink #04130F.
Font: Inter (UI), JetBrains Mono (code). Radius 10px (controls 8px). Spacing scale 4px. Shadows: very soft, 1 level.
Motion: 150ms ease-out for hover/press, 250ms for panels; respect prefers-reduced-motion.
Voice: plain, direct, no jargon in Simple lens ("Building your app", not "Synthesizing agent harness").

## Definition of done (per task)
Typecheck, lint, tests pass; feature works in demo mode; states handled; no console errors;
the task's acceptance criteria all verified; AGENTS.md rules respected.

## Showcase mode rules (added Dec 2026)
1. One task at a time. Do not start the next task. Do not delete or rewrite working code.
2. All showcase behaviour goes through `src/lib/flags.ts` (APP_MODE = 'showcase' | 'full'). No scattered `if (demo)` checks.
3. In showcase mode: no network calls to paid APIs, no server-side LLM calls, no secrets required to run. Mock adapter is the default model. The app must work with Wi-Fi off.
4. Anything not finished is behind a flag and renders `<RoadmapCard feature="..." />` (title, one-line promise, "Planned" badge). Never a 404, never a blank panel.
5. Anything simulated carries a small "Simulated" badge.
6. Keep `full` mode working: every change must keep `pnpm typecheck; pnpm lint; pnpm test` green in both modes (add a test that renders key pages in each mode).
7. After each task: report (a) what changed, (b) files, (c) 3-step manual check, (d) doubts. Then stop.
8. If the same error appears 3 times, stop and show the exact error instead of trying random fixes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
