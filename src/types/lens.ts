import { z } from "zod";

export const LensSchema = z.enum(["simple", "studio", "code"]);
export type Lens = z.infer<typeof LensSchema>;

export interface LensOption {
  id: Lens;
  label: string;
  shortHint: string;
  description: string;
  shortcut: string;
}

export const LENS_OPTIONS: readonly LensOption[] = [
  {
    id: "simple",
    label: "Simple",
    shortHint: "Prompt & Preview",
    description: "Plain-language building, progress milestones, and live app preview.",
    shortcut: "Alt+1",
  },
  {
    id: "studio",
    label: "Studio",
    shortHint: "Agents & Graph",
    description: "Visual multi-agent flow graph, tool runs, and build timeline.",
    shortcut: "Alt+2",
  },
  {
    id: "code",
    label: "Code",
    shortHint: "Editor & Terminal",
    description: "Full file tree, Monaco editor, diffs, GitHub sync, and terminal.",
    shortcut: "Alt+3",
  },
] as const;

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
  service: z.literal("architect-2.0"),
  mode: z.enum(["demo", "configured"]),
  supabase: z.enum(["ok", "demo"]),
  capabilities: z.object({
    supabase: z.boolean(),
    githubProxy: z.boolean(),
    byokVault: z.boolean(),
    mockAdapter: z.boolean(),
  }),
  timestamp: z.string(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
