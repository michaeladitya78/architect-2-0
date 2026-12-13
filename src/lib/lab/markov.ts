import { identity, inv, multiply, subtract } from "mathjs";
import type { RepairState, RepairTransitionRecord } from "@/types/project";

export const TRANSIENT_REPAIR_STATES: readonly RepairState[] = [
  "plan",
  "edit",
  "syntax_err",
  "type_err",
  "runtime_err",
] as const;

export const ABSORBING_REPAIR_STATES: readonly RepairState[] = [
  "verified",
  "capped",
] as const;

export interface MarkovRepairAnalysis {
  transientStates: readonly RepairState[];
  absorbingStates: readonly RepairState[];
  countsQ: number[][];
  countsR: number[][];
  Q: number[][];
  R: number[][];
  N: number[][];
  stateCosts: number[];
  expectedStepsFromState: Record<string, number>;
  expectedTokensFromState: Record<string, number>;
  stdDevTokensFromState: Record<string, number>;
  cantelliBudgetFromState: Record<string, number>;
  cantelliZFactor: number;
  epsilon: number;
  absorptionProbabilities: Record<
    string,
    { verified: number; capped: number }
  >;
  sampleCount: number;
}

export function analyzeRepairChainFromMatrices(params: {
  Q: number[][];
  R: number[][];
  stateCosts: number[];
  countsQ?: number[][];
  countsR?: number[][];
  epsilon?: number;
  sampleCount?: number;
}): MarkovRepairAnalysis {
  const { Q, R, stateCosts } = params;
  const nT = TRANSIENT_REPAIR_STATES.length;
  const nA = ABSORBING_REPAIR_STATES.length;
  const epsilon = Math.min(0.499, Math.max(0.001, params.epsilon ?? 0.05));
  const cantelliZFactor = Math.sqrt((1 - epsilon) / epsilon);

  const I = identity(nT);
  const IminusQ = subtract(I, Q);
  const NMatrix = inv(IminusQ);
  const N = (NMatrix as { toArray: () => number[][] }).toArray();

  const ones = new Array<number>(nT).fill(1);
  const stepsVec = multiply(N, ones) as number[];
  const muVec = multiply(N, stateCosts) as number[];
  // Second moment recursion for deterministic state cost c_i:
  // m2 = N * (2 * c * mu - c^2), Var(T_i) = m2_i - mu_i^2.
  const secondMomentInput = stateCosts.map(
    (cost, i) => 2 * cost * (muVec[i] ?? 0) - cost * cost
  );
  const m2Vec = multiply(N, secondMomentInput) as number[];
  const bMatrix = multiply(N, R) as number[][];

  const expectedStepsFromState: Record<string, number> = {};
  const expectedTokensFromState: Record<string, number> = {};
  const stdDevTokensFromState: Record<string, number> = {};
  const cantelliBudgetFromState: Record<string, number> = {};
  const absorptionProbabilities: Record<
    string,
    { verified: number; capped: number }
  > = {};

  for (let i = 0; i < nT; i++) {
    const state = TRANSIENT_REPAIR_STATES[i]!;
    const mu = muVec[i] ?? 0;
    const variance = Math.max(0, (m2Vec[i] ?? 0) - mu * mu);
    const sd = Math.sqrt(variance);

    expectedStepsFromState[state] = Number((stepsVec[i] ?? 0).toFixed(3));
    expectedTokensFromState[state] = Number(mu.toFixed(2));
    stdDevTokensFromState[state] = Number(sd.toFixed(2));
    cantelliBudgetFromState[state] = Math.ceil(mu + cantelliZFactor * sd);
    absorptionProbabilities[state] = {
      verified: Number((bMatrix[i]?.[0] ?? 0).toFixed(4)),
      capped: Number((bMatrix[i]?.[1] ?? 0).toFixed(4)),
    };
  }

  return {
    transientStates: TRANSIENT_REPAIR_STATES,
    absorbingStates: ABSORBING_REPAIR_STATES,
    countsQ:
      params.countsQ ??
      Array.from({ length: nT }, () => new Array<number>(nT).fill(0)),
    countsR:
      params.countsR ??
      Array.from({ length: nT }, () => new Array<number>(nA).fill(0)),
    Q,
    R,
    N,
    stateCosts,
    expectedStepsFromState,
    expectedTokensFromState,
    stdDevTokensFromState,
    cantelliBudgetFromState,
    cantelliZFactor: Number(cantelliZFactor.toFixed(4)),
    epsilon,
    absorptionProbabilities,
    sampleCount: params.sampleCount ?? 0,
  };
}

/**
 * Estimates an Absorbing Markov Chain over the Part C5 repair-loop states:
 * transient = [plan, edit, syntax_err, type_err, runtime_err]
 * absorbing = [verified, capped]
 * Computes fundamental matrix N = (I - Q)^(-1), expected steps N*1,
 * expected tokens N*c, variance/SD, and Cantelli budget using mathjs.
 */
export function analyzeRepairChain(
  transitions: RepairTransitionRecord[],
  epsilon = 0.05
): MarkovRepairAnalysis {
  const nT = TRANSIENT_REPAIR_STATES.length;
  const nA = ABSORBING_REPAIR_STATES.length;

  const tIndex = new Map<RepairState, number>(
    TRANSIENT_REPAIR_STATES.map((s, idx) => [s, idx])
  );
  const aIndex = new Map<RepairState, number>(
    ABSORBING_REPAIR_STATES.map((s, idx) => [s, idx])
  );

  const qCounts: number[][] = Array.from({ length: nT }, () =>
    new Array<number>(nT).fill(0)
  );
  const rCounts: number[][] = Array.from({ length: nT }, () =>
    new Array<number>(nA).fill(0)
  );
  const tokenSums = new Array<number>(nT).fill(0);
  const outCounts = new Array<number>(nT).fill(0);

  for (const tr of transitions) {
    const i = tIndex.get(tr.fromState);
    if (i === undefined) continue;
    outCounts[i] = (outCounts[i] ?? 0) + 1;
    tokenSums[i] = (tokenSums[i] ?? 0) + tr.tokens;

    const jT = tIndex.get(tr.toState);
    if (jT !== undefined) {
      qCounts[i]![jT] = (qCounts[i]![jT] ?? 0) + 1;
      continue;
    }
    const jA = aIndex.get(tr.toState);
    if (jA !== undefined) {
      rCounts[i]![jA] = (rCounts[i]![jA] ?? 0) + 1;
    }
  }

  // Build row-stochastic Q and R; add clean fallback transition to "verified" for unobserved states
  // so (I - Q) is strictly non-singular even on partial logs.
  const Q: number[][] = Array.from({ length: nT }, () =>
    new Array<number>(nT).fill(0)
  );
  const R: number[][] = Array.from({ length: nT }, () =>
    new Array<number>(nA).fill(0)
  );
  const c: number[] = new Array<number>(nT).fill(0);

  for (let i = 0; i < nT; i++) {
    const total = outCounts[i] ?? 0;
    if (total === 0) {
      if (i === 0) {
        // plan -> edit default prior
        Q[0]![1] = 1;
        c[0] = 350;
      } else {
        // unobserved repair/edit state resolves to verified prior
        R[i]![0] = 1;
        c[i] = 450;
      }
      continue;
    }

    c[i] = (tokenSums[i] ?? 0) / total;
    for (let j = 0; j < nT; j++) {
      Q[i]![j] = (qCounts[i]![j] ?? 0) / total;
    }
    for (let a = 0; a < nA; a++) {
      R[i]![a] = (rCounts[i]![a] ?? 0) / total;
    }

    // Break pure absorbing cycles within Q with minimal absorption floor if needed
    const qRowSum = Q[i]!.reduce((acc, v) => acc + v, 0);
    if (qRowSum >= 0.9999) {
      for (let j = 0; j < nT; j++) Q[i]![j] = Q[i]![j]! * 0.95;
      R[i]![1] = 0.05;
    }
  }

  return analyzeRepairChainFromMatrices({
    Q,
    R,
    stateCosts: c,
    countsQ: qCounts,
    countsR: rCounts,
    epsilon,
    sampleCount: transitions.length,
  });
}

/**
 * Evaluates the closed-loop star-chain repair benchmark (plan -> edit <-> {syntax_err, type_err, runtime_err} -> verified).
 */
export function analyzeStarChainBenchmark(params: {
  pSyntax: number;
  pType: number;
  pRuntime: number;
  costEdit: number;
  costSyntax: number;
  costType: number;
  costRuntime: number;
  epsilon?: number;
}): MarkovRepairAnalysis {
  const {
    pSyntax,
    pType,
    pRuntime,
    costEdit,
    costSyntax,
    costType,
    costRuntime,
    epsilon = 0.05,
  } = params;
  const pVerify = Math.max(0, 1 - (pSyntax + pType + pRuntime));

  // Transient states order: [plan(0), edit(1), syntax_err(2), type_err(3), runtime_err(4)]
  const Q: number[][] = [
    [0, 1, 0, 0, 0],
    [0, 0, pSyntax, pType, pRuntime],
    [0, 1, 0, 0, 0],
    [0, 1, 0, 0, 0],
    [0, 1, 0, 0, 0],
  ];
  const R: number[][] = [
    [0, 0],
    [pVerify, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  const stateCosts = [0, costEdit, costSyntax, costType, costRuntime];

  return analyzeRepairChainFromMatrices({
    Q,
    R,
    stateCosts,
    epsilon,
    sampleCount: 100,
  });
}
