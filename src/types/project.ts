import { z } from "zod";
import { LensSchema } from "@/types/lens";

export const ProjectScopeSchema = z.enum([
  "agentic_app",
  "agent_backend",
  "import_existing",
]);
export type ProjectScope = z.infer<typeof ProjectScopeSchema>;

export const ProjectStatusSchema = z.enum(["draft", "building", "live"]);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const AgentNodeTypeSchema = z.enum([
  "manager",
  "workflow",
  "knowledge",
  "tool",
  "guardrail",
]);
export type AgentNodeType = z.infer<typeof AgentNodeTypeSchema>;

export const AgentFrameworkSchema = z.enum([
  "native",
  "langgraph",
  "crewai",
  "autogen",
  "custom_python",
]);
export type AgentFramework = z.infer<typeof AgentFrameworkSchema>;

export const AgentNodeSchema = z.object({
  id: z.string(),
  type: AgentNodeTypeSchema,
  label: z.string(),
  role: z.string(),
  instructions: z.string(),
  modelId: z.string(),
  framework: AgentFrameworkSchema.default("native"),
  tools: z.array(z.string()).default([]),
  maxIterations: z.number().int().min(1).max(25).default(5),
  piiRedaction: z.boolean().default(true),
  groundingCheck: z.boolean().default(true),
  injectionShield: z.boolean().default(true),
  position: z.object({ x: z.number(), y: z.number() }),
});
export type AgentNode = z.infer<typeof AgentNodeSchema>;

export const AgentEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  kind: z.enum(["delegates", "fixed_step"]),
  label: z.string().optional(),
});
export type AgentEdge = z.infer<typeof AgentEdgeSchema>;

export const AgentGraphSchema = z.object({
  nodes: z.array(AgentNodeSchema),
  edges: z.array(AgentEdgeSchema),
});
export type AgentGraph = z.infer<typeof AgentGraphSchema>;

export const PlanExclusionSchema = z.object({
  id: z.string(),
  text: z.string(),
  excluded: z.boolean(),
});

export const PlanSpecSchema = z.object({
  summary: z.string(),
  users: z.string(),
  mainFlow: z.array(z.string()),
  agents: z.array(
    z.object({
      name: z.string(),
      role: z.string(),
      kind: z.enum(["manager", "workflow", "support"]),
    })
  ),
  screens: z.array(
    z.object({
      name: z.string(),
      purpose: z.string(),
      blocks: z.array(z.string()),
    })
  ),
  exclusions: z.array(PlanExclusionSchema),
});
export type PlanSpec = z.infer<typeof PlanSpecSchema>;

export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  description: z.string(),
  slug: z.string(),
  scope: ProjectScopeSchema,
  status: ProjectStatusSchema,
  framework: AgentFrameworkSchema,
  templateId: z.string().optional(),
  activeBranch: z.string().default("main"),
  archived: z.boolean().default(false),
  plan: PlanSpecSchema.optional(),
  agentGraph: AgentGraphSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Project = z.infer<typeof ProjectSchema>;

export const ProjectFileSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  path: z.string(),
  content: z.string(),
  language: z.string(),
  editedByUser: z.boolean().default(false),
  updatedAt: z.string(),
});
export type ProjectFile = z.infer<typeof ProjectFileSchema>;

export const ProjectMessageSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  role: z.enum(["user", "assistant", "system"]),
  kind: z.enum(["text", "questions", "plan", "build_event", "error"]),
  content: z.string(),
  payloadJson: z.string().optional(),
  createdAt: z.string(),
});
export type ProjectMessage = z.infer<typeof ProjectMessageSchema>;

export const ProjectVersionSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  label: z.string(),
  commitMessage: z.string(),
  tokenCost: z.number().int().nonnegative(),
  filesJson: z.string(),
  createdAt: z.string(),
});
export type ProjectVersion = z.infer<typeof ProjectVersionSchema>;

export const UserPreferencesSchema = z.object({
  id: z.literal("default"),
  defaultLens: LensSchema,
  onboardingCompleted: z.boolean(),
  seededDemoProjects: z.boolean().default(false),
  activeProvider: z.string(),
  activeModelId: z.string(),
  updatedAt: z.string(),
});
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

export const TelemetryEventSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  runId: z.string(),
  fromState: z.string(),
  toState: z.string(),
  modelId: z.string(),
  provider: z.string(),
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative(),
  errorSignature: z.string().optional(),
  createdAt: z.string(),
});
export type TelemetryEvent = z.infer<typeof TelemetryEventSchema>;

export const RepairStateSchema = z.enum([
  "plan",
  "edit",
  "syntax_err",
  "type_err",
  "runtime_err",
  "verified",
  "capped",
]);
export type RepairState = z.infer<typeof RepairStateSchema>;

export const RepairTransitionSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  runId: z.string(),
  fromState: RepairStateSchema,
  toState: RepairStateSchema,
  tokens: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative(),
  modelId: z.string(),
  createdAt: z.string(),
});
export type RepairTransitionRecord = z.infer<typeof RepairTransitionSchema>;

export const DeploymentRecordSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  target: z.enum(["architect", "free_stack", "self_host"]),
  status: z.enum(["building", "checks", "releasing", "live", "failed"]),
  url: z.string().optional(),
  logs: z.array(z.string()),
  createdAt: z.string(),
});
export type DeploymentRecord = z.infer<typeof DeploymentRecordSchema>;
