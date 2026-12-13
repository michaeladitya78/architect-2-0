import { z } from "zod";
import { isSupabaseConfigured, createBrowserSupabaseClient } from "@/lib/auth/supabase";
import {
  type ArchitectDatabase,
  createProjectFromTemplate,
  ensureSeededDemoData,
  getDb,
} from "@/lib/db";
import {
  AgentFrameworkSchema,
  AgentGraphSchema,
  PlanSpecSchema,
  ProjectSchema,
  ProjectScopeSchema,
  ProjectStatusSchema,
  type Project,
  type ProjectFile,
  type ProjectMessage,
  type ProjectVersion,
} from "@/types/project";

export const CreateProjectInputSchema = z.object({
  name: z.string().trim().min(1, "Project name is required").max(80),
  description: z.string().trim().max(500).default(""),
  scope: ProjectScopeSchema.default("agentic_app"),
  framework: AgentFrameworkSchema.default("native"),
  templateId: z.string().optional(),
  initialPrompt: z.string().optional(),
});
export type CreateProjectInput = z.input<typeof CreateProjectInputSchema>;

export const UpdateProjectInputSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(500).optional(),
  status: ProjectStatusSchema.optional(),
  activeBranch: z.string().trim().min(1).optional(),
  archived: z.boolean().optional(),
  plan: PlanSpecSchema.optional(),
  agentGraph: AgentGraphSchema.optional(),
});
export type UpdateProjectInput = z.infer<typeof UpdateProjectInputSchema>;

export interface ProjectRepo {
  readonly mode: "indexeddb" | "supabase";
  list(options?: { includeArchived?: boolean }): Promise<Project[]>;
  get(id: string): Promise<Project | null>;
  create(input: CreateProjectInput): Promise<Project>;
  update(id: string, patch: UpdateProjectInput): Promise<Project>;
  delete(id: string): Promise<void>;
  saveVersion(
    projectId: string,
    version: {
      label: string;
      commitMessage: string;
      tokenCost: number;
      files: ProjectFile[];
    }
  ): Promise<ProjectVersion>;
  listVersions(projectId: string): Promise<ProjectVersion[]>;
  addMessage(
    projectId: string,
    message: {
      role: ProjectMessage["role"];
      kind: ProjectMessage["kind"];
      content: string;
      payloadJson?: string;
    }
  ): Promise<ProjectMessage>;
  listMessages(projectId: string): Promise<ProjectMessage[]>;
  listFiles(projectId: string): Promise<ProjectFile[]>;
  saveFiles(projectId: string, files: ProjectFile[]): Promise<void>;
}

export class IndexedDbRepo implements ProjectRepo {
  readonly mode = "indexeddb" as const;
  private readonly db: ArchitectDatabase;
  private readonly seedDefaults: boolean;

  constructor(
    db: ArchitectDatabase = getDb(),
    options: { seedDefaults?: boolean } = {}
  ) {
    this.db = db;
    this.seedDefaults = options.seedDefaults ?? true;
  }

  async list(options?: { includeArchived?: boolean }): Promise<Project[]> {
    await ensureSeededDemoData(this.db, { seedProjects: this.seedDefaults });
    const all = await this.db.projects.orderBy("updatedAt").reverse().toArray();
    if (options?.includeArchived) return all;
    return all.filter((p) => !p.archived);
  }

  async get(id: string): Promise<Project | null> {
    await ensureSeededDemoData(this.db, { seedProjects: this.seedDefaults });
    return (await this.db.projects.get(id)) ?? null;
  }

  async create(input: CreateProjectInput): Promise<Project> {
    const parsed = CreateProjectInputSchema.parse(input);
    if (parsed.templateId) {
      return createProjectFromTemplate(
        {
          templateId: parsed.templateId,
          name: parsed.name,
          scope: parsed.scope,
          initialPrompt: parsed.initialPrompt,
        },
        this.db
      );
    }

    const now = new Date().toISOString();
    const id = `proj-${crypto.randomUUID().slice(0, 8)}`;
    const slug =
      parsed.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
      "-" +
      id.slice(-4);

    const project = ProjectSchema.parse({
      id,
      name: parsed.name,
      description: parsed.description || parsed.initialPrompt || "",
      slug,
      scope: parsed.scope,
      status: "draft",
      framework: parsed.framework,
      activeBranch: "main",
      archived: false,
      createdAt: now,
      updatedAt: now,
    });

    await this.db.transaction(
      "rw",
      [this.db.projects, this.db.messages],
      async () => {
        await this.db.projects.put(project);
        if (parsed.initialPrompt) {
          await this.db.messages.put({
            id: `${id}-msg-1`,
            projectId: id,
            role: "user",
            kind: "text",
            content: parsed.initialPrompt,
            createdAt: now,
          });
        }
      }
    );

    return project;
  }

  async update(id: string, patch: UpdateProjectInput): Promise<Project> {
    const validPatch = UpdateProjectInputSchema.parse(patch);
    const existing = await this.db.projects.get(id);
    if (!existing) {
      throw new Error(`Project ${id} not found.`);
    }
    const updated = ProjectSchema.parse({
      ...existing,
      ...validPatch,
      updatedAt: new Date().toISOString(),
    });
    await this.db.projects.put(updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    await this.db.transaction(
      "rw",
      [
        this.db.projects,
        this.db.projectFiles,
        this.db.messages,
        this.db.versions,
        this.db.deployments,
      ],
      async () => {
        await this.db.projects.delete(id);
        await this.db.projectFiles.where("projectId").equals(id).delete();
        await this.db.messages.where("projectId").equals(id).delete();
        await this.db.versions.where("projectId").equals(id).delete();
        await this.db.deployments.where("projectId").equals(id).delete();
      }
    );
  }

  async saveVersion(
    projectId: string,
    version: {
      label: string;
      commitMessage: string;
      tokenCost: number;
      files: ProjectFile[];
    }
  ): Promise<ProjectVersion> {
    const record: ProjectVersion = {
      id: `ver-${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      label: version.label,
      commitMessage: version.commitMessage,
      tokenCost: Math.max(0, Math.round(version.tokenCost)),
      filesJson: JSON.stringify(version.files),
      createdAt: new Date().toISOString(),
    };
    await this.db.versions.put(record);
    return record;
  }

  async listVersions(projectId: string): Promise<ProjectVersion[]> {
    return this.db.versions
      .where("projectId")
      .equals(projectId)
      .reverse()
      .sortBy("createdAt");
  }

  async addMessage(
    projectId: string,
    message: {
      role: ProjectMessage["role"];
      kind: ProjectMessage["kind"];
      content: string;
      payloadJson?: string;
    }
  ): Promise<ProjectMessage> {
    const record: ProjectMessage = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      role: message.role,
      kind: message.kind,
      content: message.content,
      payloadJson: message.payloadJson,
      createdAt: new Date().toISOString(),
    };
    await this.db.messages.put(record);
    return record;
  }

  async listMessages(projectId: string): Promise<ProjectMessage[]> {
    return this.db.messages.where("projectId").equals(projectId).sortBy("createdAt");
  }

  async listFiles(projectId: string): Promise<ProjectFile[]> {
    return this.db.projectFiles.where("projectId").equals(projectId).sortBy("path");
  }

  async saveFiles(projectId: string, files: ProjectFile[]): Promise<void> {
    await this.db.transaction("rw", this.db.projectFiles, async () => {
      await this.db.projectFiles.where("projectId").equals(projectId).delete();
      if (files.length > 0) {
        await this.db.projectFiles.bulkPut(files);
      }
    });
  }
}

interface SupabaseProjectRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  template: string | null;
  status: "draft" | "building" | "live";
  github_repo: string | null;
  created_at: string;
  updated_at: string;
}

export class SupabaseRepo implements ProjectRepo {
  readonly mode = "supabase" as const;

  private mapRow(row: SupabaseProjectRow): Project {
    return ProjectSchema.parse({
      id: row.id,
      name: row.name,
      description: row.description,
      slug: row.slug,
      scope: "agentic_app",
      status: row.status,
      framework: "native",
      templateId: row.template ?? undefined,
      activeBranch: "main",
      archived: false,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  async list(): Promise<Project[]> {
    const client = createBrowserSupabaseClient();
    const { data, error } = await client
      .from("projects")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    return ((data ?? []) as SupabaseProjectRow[]).map((r) => this.mapRow(r));
  }

  async get(id: string): Promise<Project | null> {
    const client = createBrowserSupabaseClient();
    const { data, error } = await client
      .from("projects")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? this.mapRow(data as SupabaseProjectRow) : null;
  }

  async create(input: CreateProjectInput): Promise<Project> {
    const parsed = CreateProjectInputSchema.parse(input);
    const client = createBrowserSupabaseClient();
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) {
      throw new Error("Sign in required to create cloud projects.");
    }
    const slug =
      parsed.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
      "-" +
      crypto.randomUUID().slice(0, 4);

    const { data, error } = await client
      .from("projects")
      .insert({
        owner_id: userData.user.id,
        name: parsed.name,
        slug,
        description: parsed.description,
        template: parsed.templateId ?? null,
        status: "draft",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return this.mapRow(data as SupabaseProjectRow);
  }

  async update(id: string, patch: UpdateProjectInput): Promise<Project> {
    const valid = UpdateProjectInputSchema.parse(patch);
    const client = createBrowserSupabaseClient();
    const { data, error } = await client
      .from("projects")
      .update({
        ...(valid.name !== undefined ? { name: valid.name } : {}),
        ...(valid.description !== undefined
          ? { description: valid.description }
          : {}),
        ...(valid.status !== undefined ? { status: valid.status } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return this.mapRow(data as SupabaseProjectRow);
  }

  async delete(id: string): Promise<void> {
    const client = createBrowserSupabaseClient();
    const { error } = await client.from("projects").delete().eq("id", id);
    if (error) throw new Error(error.message);
  }

  async saveVersion(
    projectId: string,
    version: {
      label: string;
      commitMessage: string;
      tokenCost: number;
      files: ProjectFile[];
    }
  ): Promise<ProjectVersion> {
    const client = createBrowserSupabaseClient();
    const { data, error } = await client
      .from("versions")
      .insert({
        project_id: projectId,
        label: version.label,
        files: version.files,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    const row = data as { id: string; project_id: string; label: string; created_at: string };
    return {
      id: row.id,
      projectId: row.project_id,
      label: row.label,
      commitMessage: version.commitMessage,
      tokenCost: version.tokenCost,
      filesJson: JSON.stringify(version.files),
      createdAt: row.created_at,
    };
  }

  async listVersions(projectId: string): Promise<ProjectVersion[]> {
    const client = createBrowserSupabaseClient();
    const { data, error } = await client
      .from("versions")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return ((data ?? []) as Array<{ id: string; project_id: string; label: string; files: ProjectFile[]; created_at: string }>).map(
      (r) => ({
        id: r.id,
        projectId: r.project_id,
        label: r.label,
        commitMessage: r.label,
        tokenCost: 0,
        filesJson: JSON.stringify(r.files ?? []),
        createdAt: r.created_at,
      })
    );
  }

  async addMessage(
    projectId: string,
    message: {
      role: ProjectMessage["role"];
      kind: ProjectMessage["kind"];
      content: string;
      payloadJson?: string;
    }
  ): Promise<ProjectMessage> {
    const client = createBrowserSupabaseClient();
    const { data, error } = await client
      .from("messages")
      .insert({
        project_id: projectId,
        role: message.role,
        content: { kind: message.kind, text: message.content, payloadJson: message.payloadJson },
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    const row = data as { id: string; created_at: string };
    return {
      id: row.id,
      projectId,
      role: message.role,
      kind: message.kind,
      content: message.content,
      payloadJson: message.payloadJson,
      createdAt: row.created_at,
    };
  }

  async listMessages(projectId: string): Promise<ProjectMessage[]> {
    const client = createBrowserSupabaseClient();
    const { data, error } = await client
      .from("messages")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return ((data ?? []) as Array<{
      id: string;
      project_id: string;
      role: ProjectMessage["role"];
      content: { kind?: ProjectMessage["kind"]; text?: string; payloadJson?: string };
      created_at: string;
    }>).map((r) => ({
      id: r.id,
      projectId: r.project_id,
      role: r.role,
      kind: r.content?.kind ?? "text",
      content: r.content?.text ?? "",
      payloadJson: r.content?.payloadJson,
      createdAt: r.created_at,
    }));
  }

  async listFiles(projectId: string): Promise<ProjectFile[]> {
    const versions = await this.listVersions(projectId);
    const latest = versions[0];
    if (!latest) return [];
    return JSON.parse(latest.filesJson) as ProjectFile[];
  }

  async saveFiles(projectId: string, files: ProjectFile[]): Promise<void> {
    await this.saveVersion(projectId, {
      label: `Auto-save ${new Date().toLocaleTimeString()}`,
      commitMessage: "chore: save workspace files",
      tokenCost: 0,
      files,
    });
  }
}

export function getProjectRepo(forceLocal = false): ProjectRepo {
  if (!forceLocal && isSupabaseConfigured()) {
    return new SupabaseRepo();
  }
  return new IndexedDbRepo();
}
