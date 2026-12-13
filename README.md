# Architect 2.0

Architect 2.0 is a plain-language, model-agnostic vibe-coding platform built for both non-technical **Makers** and software/ML **Builders** in one shared workspace. Switch losslessly at any time between three **lenses** — **Simple**, **Studio**, and **Code** — without reloading or splitting projects.

It also serves as a research testbed for M.Tech thesis experiments on absorbing Markov repair chains and chance-constrained model routing under noisy token budgets.

---

## Feature Status (`showcase` vs `full`)

| Feature | Status | Implementation Notes |
| --- | --- | --- |
| Home prompt & template gallery | **Live** | Auto-grow composer, scope chips, 6 templates, 3 pre-seeded projects in IndexedDB |
| Three workspace lenses (Simple / Studio / Code) | **Live** | Instant, lossless switch persisted per user in Zustand + IndexedDB |
| Clarifying questions & 4-card Plan | **Live** | Interactive pills + editable "Not in version 1" hard exclusions |
| Mock AI harness with TS2322 self-repair | **Simulated** | Deterministic streaming, 50%/80% budget alerts, stop-to-save-version |
| Sandboxed Preview & `[data-component]` Inspect | **Live** | Isolated `<iframe sandbox="allow-scripts">` with `postMessage` console & click-to-edit |
| Interactive Agent Graph & Tarjan SCC loop check | **Live** | React Flow + Dagre layout + cycle-cap warning badges |
| Local Model Hub & AES-GCM Encrypted Key Vault | **Live** | Ollama probe (`localhost:11434`), WebCrypto PBKDF2 + AES-GCM browser-only key vault |
| Token Buckets & Chance-Constrained Router | **Live** | Rate-limit spike failover, Cantelli & Gaussian safety bounds, `"Why this model?"` panel |
| Thesis Lab (`/lab`) | **Live** | Estimates `Q`, `N = (I - Q)^(-1)`, `E[T]`, `SD`, Cantelli budget, JSON/CSV exports |
| Versions drawer & line diff | **Live** | Immutable snapshots (`diff` library), non-destructive version restore |
| GitHub sync & 4-step promotion pipeline | **Simulated** | Branch creation, commit list, diff/checks/eval scoring, approval & rollback |
| Deploy modal & `/live/[slug]` playback | **Simulated / Real Zip** | Simulated `/live/[slug]` hosting + **real** `jszip` Docker self-host bundle download |
| Guided 7-step offline tour (`/demo`) | **Live** | Full interactive tour with deterministic seed reset (`Reset demo data`) |
| Team collaboration, billing, Firecracker microVMs | **Roadmap** | Documented via `<RoadmapCard>` placeholders (`docs/ROADMAP.md`) |

---

## Running Locally

### Prerequisites
- Node.js 20+
- `pnpm`

### Showcase Mode (default, offline-ready, zero keys)

```powershell
pnpm install
copy .env.showcase.example .env.local
pnpm dev
```

Open `http://localhost:3000` (automatically redirects to `/home`, or visit `/demo` for the 7-step offline walkthrough). Works completely offline with Wi-Fi off — no paid API calls, no database setup, and no secrets needed.

### Full Mode (Supabase + local Ollama / encrypted BYOK keys)

```powershell
copy .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local
$env:NEXT_PUBLIC_APP_MODE="full"
pnpm dev
```

Apply `supabase/schema.sql` to your Supabase project for Postgres tables with owner-only Row Level Security (RLS).

---

## Environment Variables

| Variable | Mode | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_MODE` | `showcase` \| `full` | Controls showcase safety defaults vs full product behavior |
| `NEXT_PUBLIC_SUPABASE_URL` | `full` (optional) | Supabase project URL; falls back to local IndexedDB when unset |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `full` (optional) | Supabase anonymous key |

---

## Quality Checks

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm e2e
pnpm build
```
