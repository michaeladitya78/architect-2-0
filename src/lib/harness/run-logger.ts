import { getDb, type ArchitectDatabase } from "@/lib/db";
import type { HarnessStageCode } from "@/types/models";
import type { RepairState, RepairTransitionRecord } from "@/types/project";

export function mapStageToRepairState(code: HarnessStageCode): RepairState {
  switch (code) {
    case "G":
      return "plan";
    case "S":
      return "edit";
    case "T":
      return "type_err";
    case "R":
      return "edit";
    case "V":
      return "verified";
    case "capped":
      return "capped";
  }
}

export async function logHarnessTransition(
  params: {
    projectId: string;
    runId: string;
    fromCode: HarnessStageCode;
    toCode: HarnessStageCode;
    tokens: number;
    durationMs: number;
    modelId: string;
    provider: string;
    errorSignature?: string;
  },
  db: ArchitectDatabase = getDb()
): Promise<RepairTransitionRecord> {
  const now = new Date().toISOString();
  const record: RepairTransitionRecord = {
    id: `tr-${crypto.randomUUID().slice(0, 8)}`,
    projectId: params.projectId,
    runId: params.runId,
    fromState: mapStageToRepairState(params.fromCode),
    toState: mapStageToRepairState(params.toCode),
    tokens: Math.max(0, Math.round(params.tokens)),
    durationMs: Math.max(0, Math.round(params.durationMs)),
    modelId: params.modelId,
    createdAt: now,
  };

  await db.transaction(
    "rw",
    [db.repairTransitions, db.telemetryEvents],
    async () => {
      await db.repairTransitions.put(record);
      await db.telemetryEvents.put({
        id: `tel-${crypto.randomUUID().slice(0, 8)}`,
        projectId: params.projectId,
        runId: params.runId,
        fromState: params.fromCode,
        toState: params.toCode,
        modelId: params.modelId,
        provider: params.provider,
        promptTokens: Math.round(params.tokens * 0.4),
        completionTokens: Math.round(params.tokens * 0.6),
        durationMs: record.durationMs,
        errorSignature: params.errorSignature,
        createdAt: now,
      });
    }
  );

  return record;
}
