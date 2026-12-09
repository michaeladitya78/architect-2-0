import type { ModelProviderId } from "@/types/models";

export type BoundMode = "cantelli" | "gaussian";

export interface RouterTaskSpec {
  id: string;
  name: string;
  /** Mean token demand mu_{k,m} (or base mean scaled per model). */
  meanTokens: number;
  /** Variance sigma^2_{k,m} of token demand. */
  varianceTokens: number;
}

export interface RouterCandidateModel {
  id: string;
  provider: ModelProviderId;
  modelId: string;
  /** Normalized quality score in [0, 1]. */
  quality: number;
  /** Normalized latency penalty in [0, 1] or seconds. */
  latency: number;
  /** Dollar cost per 1k tokens; 0 for free/local/demo models. */
  costPer1kTokens: number;
  /** Available bucket capacity b_m (tokens). */
  bucketRemaining: number;
  enabled: boolean;
}

export interface ChanceRouterOptions {
  alpha?: number;
  beta?: number;
  epsilon?: number;
  boundMode?: BoundMode;
  zeroCostOnly?: boolean;
  maxExactCombinations?: number;
}

export interface ModelSlackSummary {
  modelId: string;
  provider: ModelProviderId;
  bucketRemaining: number;
  worstCaseDemand: number;
  slack: number;
  assignedTaskIds: string[];
}

export interface ChanceRouterResult {
  feasible: boolean;
  strategy: "exact" | "greedy_repair" | "unsolvable";
  zFactor: number;
  objective: number;
  assignments: Record<string, string>;
  slackByModel: ModelSlackSummary[];
  logSummary: string;
}

/**
 * Inverse standard normal CDF (Acklam approximation) for Gaussian chance constraints.
 */
export function inverseNormalCdf(p: number): number {
  if (p <= 0 || p >= 1) {
    throw new Error("Probability p must be strictly between 0 and 1.");
  }
  const a = [
    -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
    1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
    6.680131188771972e1, -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
    3.754408661907416,
  ];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q +
        c[5]!) /
      ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1)
    );
  }
  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return (
      ((((((a[0]! * r + a[1]!) * r + a[2]!) * r + a[3]!) * r + a[4]!) * r +
        a[5]!) *
        q) /
      (((((b[0]! * r + b[1]!) * r + b[2]!) * r + b[3]!) * r + b[4]!) * r + 1)
    );
  }
  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c[0]! * q + c[1]!) * q + c[2]!) * q + c[3]!) * q + c[4]!) * q +
      c[5]!) /
    ((((d[0]! * q + d[1]!) * q + d[2]!) * q + d[3]!) * q + 1)
  );
}

export function computeZFactor(
  epsilon: number,
  boundMode: BoundMode
): number {
  const safeEps = Math.min(0.499, Math.max(0.001, epsilon));
  if (boundMode === "gaussian") {
    return inverseNormalCdf(1 - safeEps);
  }
  return Math.sqrt((1 - safeEps) / safeEps);
}

function evaluateModelLoad(
  assignedTasks: RouterTaskSpec[],
  zFactor: number
): number {
  if (assignedTasks.length === 0) return 0;
  let sumMu = 0;
  let sumVar = 0;
  for (const t of assignedTasks) {
    sumMu += t.meanTokens;
    sumVar += Math.max(0, t.varianceTokens);
  }
  return sumMu + zFactor * Math.sqrt(sumVar);
}

function buildSlackSummary(
  admissible: RouterCandidateModel[],
  tasks: RouterTaskSpec[],
  assignmentIdx: number[],
  zFactor: number
): { feasible: boolean; slackByModel: ModelSlackSummary[] } {
  const slackByModel: ModelSlackSummary[] = [];
  let feasible = true;

  for (let mIdx = 0; mIdx < admissible.length; mIdx++) {
    const model = admissible[mIdx]!;
    const assignedTasks: RouterTaskSpec[] = [];
    for (let k = 0; k < tasks.length; k++) {
      if (assignmentIdx[k] === mIdx) {
        assignedTasks.push(tasks[k]!);
      }
    }
    const worstCaseDemand = evaluateModelLoad(assignedTasks, zFactor);
    const slack = model.bucketRemaining - worstCaseDemand;
    if (slack < 0) feasible = false;
    slackByModel.push({
      modelId: model.id,
      provider: model.provider,
      bucketRemaining: model.bucketRemaining,
      worstCaseDemand: Math.round(worstCaseDemand),
      slack: Math.round(slack),
      assignedTaskIds: assignedTasks.map((t) => t.id),
    });
  }

  return { feasible, slackByModel };
}

/**
 * Solves the Part C5 chance-constrained task-to-model assignment problem:
 * max sum_{k,m} (alpha*quality - beta*latency) * x_{k,m}
 * s.t. sum_m x_{k,m} = 1 and sum_k mu_{k,m} x_{k,m} + z * sqrt(sum_k sigma^2_{k,m} x_{k,m}) <= b_m
 */
export function solveChanceConstrainedRouting(
  tasks: RouterTaskSpec[],
  models: RouterCandidateModel[],
  options: ChanceRouterOptions = {}
): ChanceRouterResult {
  const alpha = options.alpha ?? 1.0;
  const beta = options.beta ?? 0.35;
  const epsilon = options.epsilon ?? 0.1;
  const boundMode = options.boundMode ?? "cantelli";
  const zeroCostOnly = options.zeroCostOnly ?? true;
  const maxExact = options.maxExactCombinations ?? 50_000;

  const zFactor = computeZFactor(epsilon, boundMode);
  const admissible = models.filter(
    (m) => m.enabled && (!zeroCostOnly || m.costPer1kTokens === 0)
  );

  if (tasks.length === 0) {
    return {
      feasible: true,
      strategy: "exact",
      zFactor,
      objective: 0,
      assignments: {},
      slackByModel: admissible.map((m) => ({
        modelId: m.id,
        provider: m.provider,
        bucketRemaining: m.bucketRemaining,
        worstCaseDemand: 0,
        slack: m.bucketRemaining,
        assignedTaskIds: [],
      })),
      logSummary: "No tasks queued for routing.",
    };
  }

  if (admissible.length === 0) {
    return {
      feasible: false,
      strategy: "unsolvable",
      zFactor,
      objective: -Infinity,
      assignments: {},
      slackByModel: [],
      logSummary: "No admissible zero-cost models enabled.",
    };
  }

  const utilities = admissible.map((m) => alpha * m.quality - beta * m.latency);
  const totalCombos = Math.pow(admissible.length, tasks.length);

  if (totalCombos <= maxExact) {
    let bestObjective = -Infinity;
    let bestCombo: number[] | null = null;
    const current = new Array<number>(tasks.length).fill(0);

    const search = (k: number, runningObj: number) => {
      if (k === tasks.length) {
        const check = buildSlackSummary(admissible, tasks, current, zFactor);
        if (check.feasible && runningObj > bestObjective) {
          bestObjective = runningObj;
          bestCombo = [...current];
        }
        return;
      }

      for (let mIdx = 0; mIdx < admissible.length; mIdx++) {
        current[k] = mIdx;
        search(k + 1, runningObj + (utilities[mIdx] ?? 0));
      }
    };

    search(0, 0);

    if (bestCombo !== null) {
      const chosen: number[] = bestCombo;
      const summary = buildSlackSummary(admissible, tasks, chosen, zFactor);
      const assignments: Record<string, string> = {};
      for (let k = 0; k < tasks.length; k++) {
        assignments[tasks[k]!.id] = admissible[chosen[k]!]!.id;
      }
      return {
        feasible: true,
        strategy: "exact",
        zFactor,
        objective: Number(bestObjective.toFixed(4)),
        assignments,
        slackByModel: summary.slackByModel,
        logSummary: `Exact solver assigned ${tasks.length} task(s) across ${admissible.length} model(s) (obj=${bestObjective.toFixed(3)}, z=${zFactor.toFixed(2)}).`,
      };
    }
  }

  // Greedy with feasibility repair (fallback when |M|^K > 50,000 or exact failed)
  const modelOrder = admissible
    .map((m, idx) => ({ idx, utility: utilities[idx] ?? 0, model: m }))
    .sort((a, b) => b.utility - a.utility);

  const taskOrder = tasks
    .map((t, idx) => ({ idx, task: t }))
    .sort((a, b) => b.task.meanTokens - a.task.meanTokens);

  const assignmentIdx = new Array<number>(tasks.length).fill(0);
  const buckets: RouterTaskSpec[][] = admissible.map(() => []);

  for (const { idx: k, task } of taskOrder) {
    let placed = false;
    for (const candidate of modelOrder) {
      const nextTasks = [...buckets[candidate.idx]!, task];
      const load = evaluateModelLoad(nextTasks, zFactor);
      if (load <= candidate.model.bucketRemaining) {
        buckets[candidate.idx]!.push(task);
        assignmentIdx[k] = candidate.idx;
        placed = true;
        break;
      }
    }
    if (!placed) {
      // Repair pass: place on model with maximum remaining slack
      let bestSlackIdx = 0;
      let maxSlack = -Infinity;
      for (let mIdx = 0; mIdx < admissible.length; mIdx++) {
        const slack =
          admissible[mIdx]!.bucketRemaining -
          evaluateModelLoad([...buckets[mIdx]!, task], zFactor);
        if (slack > maxSlack) {
          maxSlack = slack;
          bestSlackIdx = mIdx;
        }
      }
      buckets[bestSlackIdx]!.push(task);
      assignmentIdx[k] = bestSlackIdx;
    }
  }

  const summary = buildSlackSummary(admissible, tasks, assignmentIdx, zFactor);
  let objective = 0;
  const assignments: Record<string, string> = {};
  for (let k = 0; k < tasks.length; k++) {
    const mIdx = assignmentIdx[k]!;
    objective += utilities[mIdx] ?? 0;
    assignments[tasks[k]!.id] = admissible[mIdx]!.id;
  }

  return {
    feasible: summary.feasible,
    strategy: summary.feasible ? "greedy_repair" : "unsolvable",
    zFactor,
    objective: Number(objective.toFixed(4)),
    assignments,
    slackByModel: summary.slackByModel,
    logSummary: summary.feasible
      ? `Greedy+repair assigned ${tasks.length} task(s) (obj=${objective.toFixed(3)}, z=${zFactor.toFixed(2)}).`
      : `Infeasible under ${boundMode} bound (z=${zFactor.toFixed(2)}): bucket capacity exceeded.`,
  };
}
