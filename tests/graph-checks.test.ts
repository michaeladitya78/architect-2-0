import { describe, expect, it } from "vitest";
import { analyzeAgentGraph, layoutAgentGraph } from "@/lib/agents/graph-checks";
import type { AgentGraph } from "@/types/project";

function makeNode(id: string, maxIterations = 3) {
  return {
    id,
    type: "workflow" as const,
    label: id,
    role: "worker",
    instructions: "do work",
    modelId: "mock-architect-1",
    framework: "native" as const,
    tools: [],
    maxIterations,
    piiRedaction: true,
    groundingCheck: true,
    injectionShield: true,
    position: { x: 0, y: 0 },
  };
}

describe("Agent Graph Tarjan SCC & Dagre Layout (Part C5)", () => {
  it("flags multi-node cycles without iteration caps and succeeds when capped", () => {
    const uncappedCycle: AgentGraph = {
      nodes: [makeNode("A", 25), makeNode("B", 25), makeNode("C", 3)],
      edges: [
        { id: "e1", source: "A", target: "B", kind: "delegates" },
        { id: "e2", source: "B", target: "A", kind: "delegates" },
        { id: "e3", source: "B", target: "C", kind: "fixed_step" },
      ],
    };

    const uncappedResult = analyzeAgentGraph(uncappedCycle);
    expect(uncappedResult.cyclicSccs).toHaveLength(1);
    expect(uncappedResult.warnings).toHaveLength(1);
    expect(uncappedResult.warnings[0]?.message).toContain("Add a cap");
    expect(uncappedResult.condensationOrder.length).toBe(2);

    const cappedCycle: AgentGraph = {
      ...uncappedCycle,
      nodes: [makeNode("A", 4), makeNode("B", 4), makeNode("C", 3)],
    };
    const cappedResult = analyzeAgentGraph(cappedCycle);
    expect(cappedResult.cyclicSccs).toHaveLength(1);
    expect(cappedResult.warnings).toHaveLength(0);
  });

  it("computes non-overlapping layered coordinates via dagre", () => {
    const graph: AgentGraph = {
      nodes: [makeNode("start"), makeNode("mid"), makeNode("end")],
      edges: [
        { id: "e1", source: "start", target: "mid", kind: "fixed_step" },
        { id: "e2", source: "mid", target: "end", kind: "fixed_step" },
      ],
    };

    const laidOut = layoutAgentGraph(graph, "TB");
    const yStart = laidOut.nodes.find((n) => n.id === "start")!.position.y;
    const yMid = laidOut.nodes.find((n) => n.id === "mid")!.position.y;
    const yEnd = laidOut.nodes.find((n) => n.id === "end")!.position.y;

    expect(yStart).toBeLessThan(yMid);
    expect(yMid).toBeLessThan(yEnd);
  });
});
