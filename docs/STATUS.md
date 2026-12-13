# Architect 2.0 — Showcase Autopilot Status

Updated automatically after each step (`S1`–`S10`).

| Step | Name | Status | Files Changed | Browser Test & Notes |
| --- | --- | --- | --- | --- |
| M0 | Read-only audit | DONE | `docs/AUDIT.md` | Verified `typecheck`/`lint`/`test` and 18 routes |
| M1 | Mode flag & demo identity | DONE | `AGENTS.md`, `src/lib/flags.ts`, `.env.showcase.example`, `next.config.ts`, `roadmap-card.tsx`, settings/live routes, `tests/flags-and-modes.test.tsx` | Verified `/` 307 + zero `NEXT_REDIRECT` errors + `200` on settings/live routes |
| S1 | Storage and seeds | DONE | `src/lib/templates/index.ts`, `src/lib/db/index.ts`, `src/lib/db/repo.ts`, `src/types/project.ts`, `src/components/ui/input.tsx`, `playwright.config.ts`, `scripts/run-e2e.mjs`, `tests/e2e/showcase.spec.ts` | Playwright passed (`1 passed` in 15.4s, zero console/network errors); screenshots saved in `docs/screens/S1-*.png` |
| S2 | Mock model with a story | DONE | `src/types/models.ts`, `src/lib/models/types.ts`, `src/lib/models/adapters/mock.ts`, `src/lib/harness/run-logger.ts`, `src/lib/store/workspace-ui.ts`, `src/components/shell/status-bar.tsx`, `src/components/shell/app-shell.tsx`, `src/components/models/mock-story-runner.tsx`, `tests/adapters.test.ts` | Playwright passed (`2 passed` in 19.1s, deterministic output twice, Stop abort, StatusBar usage, zero console/network errors); screenshot `docs/screens/S2-mock-story-status-bar.png` |
| S3 | Home -> workspace -> plan | DONE | `src/lib/harness/plan-generator.ts`, `src/app/(app)/home/page.tsx`, `src/components/workspace/{chat-panel,plan-panel,project-workspace}.tsx`, `src/app/(app)/p/[id]/page.tsx`, `tests/plan-generator.test.ts` | Playwright passed (`3 passed` in 23.3s, prompt -> questions skip -> editable Not in v1 -> reload persists + offline works); screenshot `docs/screens/S3-workspace-plan.png` |
| S4 | Build theater, preview, inspect | DONE | `src/lib/preview/bridge.ts`, `src/components/workspace/{build-theater,preview-panel,project-workspace}.tsx`, `tests/preview-bridge.test.tsx` | Playwright passed (`4 passed` in 26.4s, 4 stages + self-repair chip + sandboxed iframe + Inspect click-to-chat + injected runtime error w/ Fix it + offline); screenshot `docs/screens/S4-build-preview-inspect.png` |
| S5 | Agent graph | DONE | `src/components/agents/agent-graph-panel.tsx`, `src/lib/templates/index.ts`, `src/components/workspace/project-workspace.tsx`, `tests/e2e/showcase.spec.ts` | `pnpm typecheck; pnpm lint; pnpm test; pnpm e2e` green (`5 passed`). Screenshots: `docs/screens/S5-agents-warning.png`, `docs/screens/S5-agents-bounded.png`. |
| S6 | Models page, limits, failover | DONE | `src/components/models/limits-router-section.tsx`, `tests/e2e/showcase.spec.ts` | `pnpm typecheck; pnpm lint; pnpm test; pnpm e2e` green (`6 passed`). Spike fails over Mock -> Ollama; Why-this-model updates Cantelli/Gaussian (`z = 4.3589` vs `1.6449`). Screenshot: `docs/screens/S6-models-failover.png`. |
| S7 | Lab | DONE | `src/lib/lab/markov.ts`, `src/app/(app)/lab/page.tsx`, `tests/markov-lab.test.ts`, `tests/e2e/showcase.spec.ts` | `pnpm typecheck; pnpm lint; pnpm test` (`32 passed` incl. Star-chain `E[T]=3560`, `SD=3346` test) & `pnpm e2e` (`7 passed`). Screenshot: `docs/screens/S7-lab-matrix.png`. |
| S8 | Roadmap and simulated flows | PENDING | — | — |
| S9 | Guided demo route | PENDING | — | — |
| S10 | Polish, docs, release | PENDING | — | — |
