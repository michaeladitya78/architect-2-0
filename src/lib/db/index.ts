import Dexie, { type EntityTable } from "dexie";
import type {
  ModelLimitConfig,
  RouterLogEntry,
  VaultSecretRecord,
} from "@/types/models";
import type {
  DeploymentRecord,
  Project,
  ProjectFile,
  ProjectMessage,
  ProjectScope,
  ProjectVersion,
  RepairTransitionRecord,
  TelemetryEvent,
  UserPreferences,
} from "@/types/project";
import { getTemplateById } from "@/lib/templates";

export class ArchitectDatabase extends Dexie {
  projects!: EntityTable<Project, "id">;
  projectFiles!: EntityTable<ProjectFile, "id">;
  messages!: EntityTable<ProjectMessage, "id">;
  versions!: EntityTable<ProjectVersion, "id">;
  preferences!: EntityTable<UserPreferences, "id">;
  vaultSecrets!: EntityTable<VaultSecretRecord, "id">;
  modelLimits!: EntityTable<ModelLimitConfig, "id">;
  routerLogs!: EntityTable<RouterLogEntry, "id">;
  telemetryEvents!: EntityTable<TelemetryEvent, "id">;
  deployments!: EntityTable<DeploymentRecord, "id">;
  repairTransitions!: EntityTable<RepairTransitionRecord, "id">;

  constructor(name = "architect-2-0-db") {
    super(name);
    this.version(1).stores({
      projects: "id, slug, status, archived, updatedAt",
      projectFiles: "id, projectId, path, [projectId+path]",
      messages: "id, projectId, createdAt",
      versions: "id, projectId, createdAt",
      preferences: "id",
      vaultSecrets: "id, provider, updatedAt",
      modelLimits: "id, provider, priority, enabled",
      routerLogs: "id, timestamp, provider, status",
      telemetryEvents: "id, projectId, runId, createdAt",
      deployments: "id, projectId, target, status, createdAt",
      repairTransitions: "id, projectId, runId, fromState, toState, createdAt",
    });
  }
}

let dbInstance: ArchitectDatabase | null = null;

export function getDb(): ArchitectDatabase {
  if (!dbInstance) {
    dbInstance = new ArchitectDatabase();
  }
  return dbInstance;
}

export function createTestDb(name: string): ArchitectDatabase {
  return new ArchitectDatabase(name);
}

export function defaultModelLimitsSeed(now = new Date().toISOString()): ModelLimitConfig[] {
  return [
    {
      id: "limit-mock",
      provider: "mock",
      modelId: "mock-architect-1",
      displayName: "Demo AI (Built-in Mock)",
      tpmLimit: 120000,
      rpmLimit: 60,
      sessionTokenCap: 100000,
      maxIterations: 10,
      priority: 1,
      enabled: true,
      bucketTokensRemaining: 120000,
      bucketRequestsRemaining: 60,
      lastRefillAt: now,
    },
    {
      id: "limit-ollama",
      provider: "ollama",
      modelId: "qwen2.5-coder:7b",
      displayName: "Local · Ollama (qwen2.5-coder)",
      tpmLimit: 80000,
      rpmLimit: 40,
      sessionTokenCap: 120000,
      maxIterations: 10,
      priority: 2,
      enabled: true,
      bucketTokensRemaining: 80000,
      bucketRequestsRemaining: 40,
      lastRefillAt: now,
    },
    {
      id: "limit-anthropic",
      provider: "anthropic",
      modelId: "claude-sonnet-4-5",
      displayName: "Anthropic · Claude Sonnet",
      tpmLimit: 60000,
      rpmLimit: 30,
      sessionTokenCap: 80000,
      maxIterations: 8,
      priority: 3,
      enabled: true,
      bucketTokensRemaining: 60000,
      bucketRequestsRemaining: 30,
      lastRefillAt: now,
    },
    {
      id: "limit-gemini",
      provider: "gemini",
      modelId: "gemini-2.5-flash",
      displayName: "Google · Gemini 2.5 Flash",
      tpmLimit: 100000,
      rpmLimit: 50,
      sessionTokenCap: 100000,
      maxIterations: 10,
      priority: 4,
      enabled: true,
      bucketTokensRemaining: 100000,
      bucketRequestsRemaining: 50,
      lastRefillAt: now,
    },
    {
      id: "limit-openai",
      provider: "openai-compat",
      modelId: "gpt-4.1-mini",
      displayName: "OpenAI-Compatible · gpt-4.1-mini",
      tpmLimit: 80000,
      rpmLimit: 40,
      sessionTokenCap: 80000,
      maxIterations: 8,
      priority: 5,
      enabled: true,
      bucketTokensRemaining: 80000,
      bucketRequestsRemaining: 40,
      lastRefillAt: now,
    },
  ];
}

export const SEEDED_TEMPLATE_IDS = [
  "customer-dispute-triage",
  "sales-lead-qualifier",
  "hr-policy-assistant",
] as const;

export async function ensureSeededDemoData(
  db: ArchitectDatabase = getDb(),
  options: { seedProjects?: boolean } = {}
): Promise<void> {
  const existingPrefs = await db.preferences.get("default");
  const now = new Date().toISOString();

  if (!existingPrefs) {
    await db.preferences.put({
      id: "default",
      defaultLens: "simple",
      onboardingCompleted: false,
      seededDemoProjects: false,
      activeProvider: "mock",
      activeModelId: "mock-architect-1",
      updatedAt: now,
    });
  }

  const limitCount = await db.modelLimits.count();
  if (limitCount === 0) {
    await db.modelLimits.bulkPut(defaultModelLimitsSeed(now));
  }

  const logCount = await db.routerLogs.count();
  if (logCount === 0) {
    await db.routerLogs.put({
      id: "log-init-1",
      timestamp: now,
      provider: "mock",
      modelId: "mock-architect-1",
      status: "ok",
      latencyMs: 42,
      tokensUsed: 0,
      message: "Demo AI ready — zero-config local router initialized.",
    });
  }

  const shouldSeedProjects = options.seedProjects ?? true;
  const prefsAfter = existingPrefs ?? (await db.preferences.get("default"));
  if (shouldSeedProjects && !prefsAfter?.seededDemoProjects) {
    const projectCount = await db.projects.count();
    if (projectCount === 0) {
      for (let i = 0; i < SEEDED_TEMPLATE_IDS.length; i++) {
        const tplId = SEEDED_TEMPLATE_IDS[i]!;
        await createProjectFromTemplate(
          {
            idOverride: `seed-${tplId}`,
            templateId: tplId,
            scope: "agentic_app",
          },
          db
        );
      }
    }
    await db.preferences.put({
      id: "default",
      defaultLens: prefsAfter?.defaultLens ?? "simple",
      onboardingCompleted: prefsAfter?.onboardingCompleted ?? false,
      seededDemoProjects: true,
      activeProvider: prefsAfter?.activeProvider ?? "mock",
      activeModelId: prefsAfter?.activeModelId ?? "mock-architect-1",
      updatedAt: now,
    });
  }
}

export async function resetDemoData(
  db: ArchitectDatabase = getDb()
): Promise<void> {
  await db.transaction(
    "rw",
    [
      db.projects,
      db.projectFiles,
      db.messages,
      db.versions,
      db.deployments,
      db.repairTransitions,
      db.telemetryEvents,
      db.modelLimits,
      db.routerLogs,
      db.preferences,
    ],
    async () => {
      await db.projects.clear();
      await db.projectFiles.clear();
      await db.messages.clear();
      await db.versions.clear();
      await db.deployments.clear();
      await db.repairTransitions.clear();
      await db.telemetryEvents.clear();
      await db.modelLimits.clear();
      await db.routerLogs.clear();
      const prefs = await db.preferences.get("default");
      await db.preferences.put({
        id: "default",
        defaultLens: prefs?.defaultLens ?? "simple",
        onboardingCompleted: prefs?.onboardingCompleted ?? false,
        seededDemoProjects: false,
        activeProvider: "mock",
        activeModelId: "mock-architect-1",
        updatedAt: new Date().toISOString(),
      });
    }
  );
  await ensureSeededDemoData(db, { seedProjects: true });
}

export async function createProjectFromTemplate(
  params: {
    idOverride?: string;
    templateId: string;
    name?: string;
    scope?: ProjectScope;
    initialPrompt?: string;
  },
  db: ArchitectDatabase = getDb()
): Promise<Project> {
  const template = getTemplateById(params.templateId);
  const now = new Date().toISOString();
  const id = params.idOverride ?? `proj-${crypto.randomUUID().slice(0, 8)}`;
  const projectName = params.name ?? template?.name ?? "Untitled Agentic App";
  const slug =
    projectName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") +
    "-" +
    id.slice(-4);

  const project: Project = {
    id,
    name: projectName,
    description:
      params.initialPrompt ??
      template?.description ??
      "Custom agentic application",
    slug,
    scope: params.scope ?? "agentic_app",
    status: template ? "live" : "draft",
    framework: template?.framework ?? "native",
    templateId: template?.id,
    activeBranch: "main",
    archived: false,
    plan: template?.plan,
    agentGraph: template?.agentGraph,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction(
    "rw",
    [db.projects, db.projectFiles, db.messages, db.versions],
    async () => {
      await db.projects.put(project);

      if (template) {
        const files: ProjectFile[] = template.files.map((file, index) => ({
          id: `${id}-file-${index}`,
          projectId: id,
          path: file.path,
          content: file.content,
          language: file.language,
          editedByUser: false,
          updatedAt: now,
        }));
        await db.projectFiles.bulkPut(files);

        await db.versions.put({
          id: `${id}-v1`,
          projectId: id,
          label: "v1 · Template seed",
          commitMessage: `feat: initialize ${template.name}`,
          tokenCost: 0,
          filesJson: JSON.stringify(files),
          createdAt: now,
        });
      }

      if (params.initialPrompt) {
        await db.messages.put({
          id: `${id}-msg-1`,
          projectId: id,
          role: "user",
          kind: "text",
          content: params.initialPrompt,
          createdAt: now,
        });
      }
    }
  );

  return project;
}
