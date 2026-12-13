# Installed Package Versions (Architect 2.0)

Recorded after running official scaffolders (`create-next-app@latest`, `shadcn@latest init`) and Task 1 package installations.

## Runtime & Package Manager
- Node.js: `v22.14.0`
- pnpm: `10.33.0`

## Production Dependencies (`package.json`)
| Package | Version | Purpose |
| --- | --- | --- |
| `next` | `16.5.1` | Next.js App Router framework |
| `react` | `19.3.1` | React UI runtime |
| `react-dom` | `19.3.1` | React DOM renderer |
| `tailwindcss` | `4.3.3` | Utility CSS engine (v4) |
| `shadcn` | `^4.24.1` | shadcn/ui CLI & Tailwind v4 base |
| `@base-ui/react` | `^1.9.0` | Headless accessible UI primitives (via shadcn preset) |
| `class-variance-authority` | `^0.7.1` | Component variant styling |
| `cn` | `^0.5.2` | Classname merge utility |
| `lucide-react` | `^1.89.0` | Icon library |
| `tw-animate-css` | `^1.4.0` | CSS animation utilities |
| `motion` | `^15.0.2` | Framer Motion successor (`motion/react`) |
| `zustand` | `^5.1.0` | Client state store (lenses, shell, active project) |
| `zod` | `^4.6.7` | Runtime schema validation |
| `sonner` | `^2.0.8` | Toast notifications |
| `cmdk` | `^1.1.1` | Command palette (`Ctrl+K` / `Cmd+K`) |
| `next-themes` | `^0.4.6` | Light/Dark theme persistence |
| `dexie` | `^4.4.7` | Client IndexedDB persistence (Demo Mode & Vault) |
| `@supabase/ssr` | `^0.12.7` | Supabase SSR Auth & Postgres client |
| `@supabase/supabase-js` | `^2.120.0` | Supabase JS SDK |
| `@dagrejs/dagre` | `^3.1.4` | Layered directed graph layout for Agent Studio |
| `mathjs` | `^15.3.0` | Matrix inversion for Markov chain thesis lab |
| `react-resizable-panels` | `^4.27.3` | Resizable workspace split panes |
| `@xyflow/react` | `^13.1.0` | Studio lens interactive agent graph |
| `jszip` | `^3.10.2` | Self-host Docker bundle export |
| `diff` | `^9.0.0` | Version diff comparison |
| `@fontsource-variable/inter` | `^5.3.1` | Self-hosted Inter UI variable font |
| `@fontsource-variable/jetbrains-mono` | `^5.3.1` | Self-hosted JetBrains Mono variable font |

## Development & Test Dependencies (`package.json`)
| Package | Version | Purpose |
| --- | --- | --- |
| `typescript` | `^5` (`5.9.3`) | Strict TypeScript compiler |
| `@tailwindcss/turbopack` | `4.3.3` | Tailwind Turbopack loader |
| `@types/node` | `^20` (`20.19.43`) | Node.js type definitions |
| `@types/react` | `^19` (`19.3.3`) | React type definitions |
| `@types/react-dom` | `^19` (`19.3.0`) | React DOM type definitions |
| `eslint` | `^10` (`10.16.0`) | Linter |
| `eslint-config-next` | `16.5.1` | Next.js ESLint rules |
| `vitest` | `^5.1.2` | Unit test runner |
| `@vitejs/plugin-react` | `^6.3.1` | React JSX transform for Vitest |
| `happy-dom` | `^21.0.4` | Browser DOM environment for Vitest |
| `fake-indexeddb` | `^6.2.9` | IndexedDB mock for Dexie unit tests |
| `@playwright/test` | `^1.66.0` | End-to-end Chromium showcase verification |
| `@testing-library/react` | `^16.3.3` | React component testing utilities |
| `@testing-library/jest-dom` | `^8.0.0` | DOM assertion matchers |

## Planned Packages (Subsequent Tasks)
- `dexie` (IndexedDB persistence)
- `@supabase/ssr` (Auth & optional cloud sync)
- `@xyflow/react` & `@dagrejs/dagre` (Studio lens agent graph)
- `@monaco-editor/react`, `@xterm/xterm`, `react-resizable-panels`, `diff`, `jszip` (Code lens IDE)
- `mathjs` (Thesis Lab metrics)
- `@playwright/test` (Smoke E2E test)
