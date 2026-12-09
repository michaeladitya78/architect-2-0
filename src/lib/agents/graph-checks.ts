import { Graph, layout } from "@dagrejs/dagre";
import type { AgentGraph } from "@/types/project";

export interface GraphCycleWarning {
  sccNodeIds: string[];
  message: string;
}

export interface AgentGraphAnalysis {
  sccs: string[][];
  cyclicSccs: string[][];
  warnings: GraphCycleWarning[];
  condensationOrder: string[][];
}

/**
 * Computes Strongly Connected Components using Tarjan's algorithm,
 * flags multi-node or self-loop cycles without iteration caps, and returns
 * the topological order of the condensation DAG.
 */
export function analyzeAgentGraph(graph: AgentGraph): AgentGraphAnalysis {
  const nodeIds = graph.nodes.map((n) => n.id);
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const adj = new Map<string, string[]>();

  for (const id of nodeIds) adj.set(id, []);
  for (const edge of graph.edges) {
    if (adj.has(edge.source) && nodeMap.has(edge.target)) {
      adj.get(edge.source)!.push(edge.target);
    }
  }

  let index = 0;
  const indices = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const sccs: string[][] = [];

  const strongConnect = (v: string) => {
    indices.set(v, index);
    lowlink.set(v, index);
    index += 1;
    stack.push(v);
    onStack.add(v);

    for (const w of adj.get(v) ?? []) {
      if (!indices.has(w)) {
        strongConnect(w);
        lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v)!, indices.get(w)!));
      }
    }

    if (lowlink.get(v) === indices.get(v)) {
      const scc: string[] = [];
      let w = "";
      do {
        w = stack.pop()!;
        onStack.delete(w);
        scc.push(w);
      } while (w !== v);
      sccs.push(scc);
    }
  };

  for (const id of nodeIds) {
    if (!indices.has(id)) {
      strongConnect(id);
    }
  }

  // Detect cyclic SCCs (size > 1, or self-loop on single node)
  const cyclicSccs: string[][] = [];
  const warnings: GraphCycleWarning[] = [];

  for (const scc of sccs) {
    const hasSelfLoop =
      scc.length === 1 &&
      (adj.get(scc[0]!) ?? []).includes(scc[0]!);
    if (scc.length > 1 || hasSelfLoop) {
      cyclicSccs.push(scc);
      const uncapped = scc.some((id) => {
        const node = nodeMap.get(id);
        return !node || !Number.isFinite(node.maxIterations) || node.maxIterations <= 0 || node.maxIterations >= 20;
      });
      if (uncapped) {
        const labels = scc
          .map((id) => nodeMap.get(id)?.label ?? id)
          .join(" → ");
        warnings.push({
          sccNodeIds: scc,
          message: `This loop (${labels}) could run forever. Add a cap.`,
        });
      }
    }
  }

  // Condensation DAG topological order (Kahn's algorithm)
  const compOf = new Map<string, number>();
  sccs.forEach((scc, cIdx) => {
    for (const id of scc) compOf.set(id, cIdx);
  });

  const compAdj = Array.from({ length: sccs.length }, () => new Set<number>());
  const inDegree = new Array<number>(sccs.length).fill(0);

  for (const edge of graph.edges) {
    const u = compOf.get(edge.source);
    const v = compOf.get(edge.target);
    if (u !== undefined && v !== undefined && u !== v && !compAdj[u]!.has(v)) {
      compAdj[u]!.add(v);
      inDegree[v] = (inDegree[v] ?? 0) + 1;
    }
  }

  const queue: number[] = [];
  for (let i = 0; i < sccs.length; i++) {
    if (inDegree[i] === 0) queue.push(i);
  }

  const condensationOrder: string[][] = [];
  while (queue.length > 0) {
    const u = queue.shift()!;
    condensationOrder.push(sccs[u]!);
    for (const v of compAdj[u]!) {
      inDegree[v] = (inDegree[v] ?? 0) - 1;
      if (inDegree[v] === 0) queue.push(v);
    }
  }

  return { sccs, cyclicSccs, warnings, condensationOrder };
}

/**
 * Computes layered DAG node positions via @dagrejs/dagre.
 */
export function layoutAgentGraph(
  graph: AgentGraph,
  rankdir: "TB" | "LR" = "TB"
): AgentGraph {
  const g = new Graph();
  g.setGraph({ rankdir, nodesep: 48, ranksep: 72 });
  g.setDefaultEdgeLabel(() => ({}));

  const nodeWidth = 210;
  const nodeHeight = 84;

  for (const node of graph.nodes) {
    g.setNode(node.id, { width: nodeWidth, height: nodeHeight });
  }
  for (const edge of graph.edges) {
    if (g.hasNode(edge.source) && g.hasNode(edge.target)) {
      g.setEdge(edge.source, edge.target);
    }
  }

  layout(g);

  return {
    ...graph,
    nodes: graph.nodes.map((node) => {
      const positioned = g.node(node.id);
      if (!positioned) return node;
      return {
        ...node,
        position: {
          x: Math.round(positioned.x - nodeWidth / 2),
          y: Math.round(positioned.y - nodeHeight / 2),
        },
      };
    }),
  };
}
