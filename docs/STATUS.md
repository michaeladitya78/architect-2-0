# Architect 2.0 — Showcase Autopilot Status

Updated automatically after each step (`S1`–`S10`).

| Step | Name | Status | Files Changed | Browser Test & Notes |
| --- | --- | --- | --- | --- |
| M0 | Read-only audit | DONE | `docs/AUDIT.md` | Verified `typecheck`/`lint`/`test` and 18 routes |
| M1 | Mode flag & demo identity | DONE | `AGENTS.md`, `src/lib/flags.ts`, `.env.showcase.example`, `next.config.ts`, `roadmap-card.tsx`, settings/live routes, `tests/flags-and-modes.test.tsx` | Verified `/` 307 + zero `NEXT_REDIRECT` errors + `200` on settings/live routes |
| S1 | Storage and seeds | DONE | `src/lib/templates/index.ts`, `src/lib/db/index.ts`, `src/lib/db/repo.ts`, `src/types/project.ts`, `src/components/ui/input.tsx`, `playwright.config.ts`, `scripts/run-e2e.mjs`, `tests/e2e/showcase.spec.ts` | Playwright passed (`1 passed` in 15.4s, zero console/network errors); screenshots saved in `docs/screens/S1-*.png` |
| S2 | Mock model with a story | PENDING | — | — |
| S3 | Home -> workspace -> plan | PENDING | — | — |
| S4 | Build theater, preview, inspect | PENDING | — | — |
| S5 | Agent graph | PENDING | — | — |
| S6 | Models page, limits, failover | PENDING | — | — |
| S7 | Lab | PENDING | — | — |
| S8 | Roadmap and simulated flows | PENDING | — | — |
| S9 | Guided demo route | PENDING | — | — |
| S10 | Polish, docs, release | PENDING | — | — |
