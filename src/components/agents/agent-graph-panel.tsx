"use client";

import { useCallback, useMemo, useState } from "react";
import {
  addEdge,
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Database,
  LayoutGrid,
  Plus,
  Shield,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState, SimulatedBadge } from "@/components/common/state-view";
import { RoadmapCard } from "@/components/common/roadmap-card";
import { analyzeAgentGraph, layoutAgentGraph } from "@/lib/agents/graph-checks";
import { cn } from "@/lib/utils";
import type { AgentGraph, AgentNode, AgentNodeType } from "@/types/project";

interface AgentFlowNodeData extends Record<string, unknown> {
  agent: AgentNode;
  hasLoopWarning: boolean;
  selected: boolean;
}

const NODE_META: Record<
  AgentNodeType,
  {
    label: string;
    shapeClass: string;
    accentClass: string;
    icon: typeof Bot;
  }
> = {
  manager: {
    label: "Manager",
    shapeClass: "rounded-xl border-2 border-indigo-500/70 bg-indigo-500/10",
    accentClass: "text-indigo-600 dark:text-indigo-300",
    icon: Bot,
  },
  workflow: {
    label: "Workflow",
    shapeClass: "rounded-2xl border-2 border-emerald-600/70 bg-emerald-500/10",
    accentClass: "text-emerald-700 dark:text-emerald-300",
    icon: LayoutGrid,
  },
  knowledge: {
    label: "Knowledge",
    shapeClass:
      "rounded-t-2xl rounded-b-md border-2 border-amber-600/70 bg-amber-500/10",
    accentClass: "text-amber-700 dark:text-amber-300",
    icon: Database,
  },
  tool: {
    label: "Tool",
    shapeClass: "rounded-sm border-2 border-slate-500/70 bg-slate-500/10",
    accentClass: "text-slate-700 dark:text-slate-300",
    icon: Wrench,
  },
  guardrail: {
    label: "Guardrail",
    shapeClass:
      "rounded-lg border-2 border-dashed border-teal-600/80 bg-teal-500/10",
    accentClass: "text-teal-700 dark:text-teal-300",
    icon: Shield,
  },
};

function AgentCustomNode({ data }: NodeProps<Node<AgentFlowNodeData>>) {
  const { agent, hasLoopWarning, selected } = data;
  const meta = NODE_META[agent.type];
  const Icon = meta.icon;

  return (
    <div
      className={cn(
        "min-w-44 max-w-52 px-3 py-2 shadow-xs backdrop-blur-xs bg-card",
        meta.shapeClass,
        selected && "ring-2 ring-primary"
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-primary" />

      <div className="flex items-center justify-between gap-1.5">
        <span
          className={cn(
            "inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider",
            meta.accentClass
          )}
        >
          <Icon className="size-3" aria-hidden="true" />
          {meta.label}
        </span>

        {hasLoopWarning ? (
          <Badge
            variant="destructive"
            className="gap-0.5 px-1.5 py-0 text-[9px]"
          >
            <AlertTriangle className="size-2.5" aria-hidden="true" />
            Uncapped loop
          </Badge>
        ) : (
          <Badge variant="outline" className="font-mono text-[9px] px-1 py-0">
            cap {agent.maxIterations}
          </Badge>
        )}
      </div>

      <p className="mt-1 truncate text-xs font-semibold text-foreground">
        {agent.label}
      </p>
      <p className="truncate text-[10px] text-muted-foreground">{agent.role}</p>

      <Handle type="source" position={Position.Bottom} className="!bg-primary" />
    </div>
  );
}

const NODE_TYPES = { agentNode: AgentCustomNode };

export function AgentGraphPanel({
  graph,
  onSaveGraph,
}: {
  graph: AgentGraph | undefined;
  onSaveGraph: (nextGraph: AgentGraph) => Promise<void>;
}) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [newNodeType, setNewNodeType] = useState<AgentNodeType>("workflow");

  const safeGraph: AgentGraph = useMemo(
    () => graph ?? { nodes: [], edges: [] },
    [graph]
  );

  const analysis = useMemo(() => analyzeAgentGraph(safeGraph), [safeGraph]);
  const warnedNodeIds = useMemo(() => {
    const set = new Set<string>();
    for (const warn of analysis.warnings) {
      for (const id of warn.sccNodeIds) set.add(id);
    }
    return set;
  }, [analysis]);

  const flowNodes: Node<AgentFlowNodeData>[] = useMemo(
    () =>
      safeGraph.nodes.map((agent) => ({
        id: agent.id,
        type: "agentNode",
        position: agent.position,
        data: {
          agent,
          hasLoopWarning: warnedNodeIds.has(agent.id),
          selected: selectedNodeId === agent.id,
        },
      })),
    [safeGraph.nodes, selectedNodeId, warnedNodeIds]
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      safeGraph.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label,
        animated: edge.kind === "delegates",
        style:
          edge.kind === "delegates"
            ? { strokeDasharray: "6 4", stroke: "#0E7C66" }
            : { stroke: "#64748B" },
      })),
    [safeGraph.edges]
  );

  const selectedAgent = useMemo(
    () => safeGraph.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [safeGraph.nodes, selectedNodeId]
  );

  const [localNodes, setLocalNodes] = useState<Node<AgentFlowNodeData>[]>([]);
  const [prevGraphRef, setPrevGraphRef] = useState<AgentGraph | undefined>(undefined);

  if (prevGraphRef !== graph || (localNodes.length === 0 && flowNodes.length > 0)) {
    setPrevGraphRef(graph);
    setLocalNodes(flowNodes);
  }

  const onNodesChange: OnNodesChange<Node<AgentFlowNodeData>> = useCallback(
    (changes) => {
      setLocalNodes((curr) => changes.applyTo(curr.length > 0 ? curr : flowNodes));
    },
    [flowNodes]
  );

  const onNodeDragStop = useCallback(
    (_ev: unknown, draggedNode: Node<AgentFlowNodeData>) => {
      const nextNodes = safeGraph.nodes.map((n) =>
        n.id === draggedNode.id ? { ...n, position: draggedNode.position } : n
      );
      void onSaveGraph({ ...safeGraph, nodes: nextNodes });
    },
    [onSaveGraph, safeGraph]
  );

  const onEdgesChange: OnEdgesChange<Edge> = useCallback(
    (changes) => {
      const updatedFlow = changes.applyTo(flowEdges);
      if (updatedFlow.length !== safeGraph.edges.length) {
        const nextEdges = safeGraph.edges.filter((e) =>
          updatedFlow.some((fe) => fe.id === e.id)
        );
        void onSaveGraph({ ...safeGraph, edges: nextEdges });
      }
    },
    [flowEdges, onSaveGraph, safeGraph]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const added = addEdge(connection, flowEdges);
      const latest = added[added.length - 1];
      if (!latest) return;
      const nextGraph: AgentGraph = {
        ...safeGraph,
        edges: [
          ...safeGraph.edges,
          {
            id: latest.id || `e-${crypto.randomUUID().slice(0, 6)}`,
            source: connection.source,
            target: connection.target,
            kind: "delegates",
            label: "next",
          },
        ],
      };
      void onSaveGraph(nextGraph);
    },
    [flowEdges, onSaveGraph, safeGraph]
  );

  const handleAutoLayout = async () => {
    const laidOut = layoutAgentGraph(safeGraph, "TB");
    await onSaveGraph(laidOut);
    toast.success("Applied Dagre layered layout.");
  };

  const handleAddNode = async () => {
    const id = `${newNodeType}-${crypto.randomUUID().slice(0, 5)}`;
    const newNode: AgentNode = {
      id,
      type: newNodeType,
      label: `New ${NODE_META[newNodeType].label}`,
      role: "Describe what this node handles",
      instructions: "Follow project plan guardrails.",
      modelId: "mock-architect-1",
      framework: "native",
      tools: [],
      maxIterations: 4,
      piiRedaction: true,
      groundingCheck: true,
      injectionShield: true,
      position: { x: 180 + safeGraph.nodes.length * 25, y: 120 },
    };
    await onSaveGraph({
      ...safeGraph,
      nodes: [...safeGraph.nodes, newNode],
    });
    setSelectedNodeId(id);
    toast.success(`Added ${newNode.label}`);
  };

  const updateSelectedAgent = async (patch: Partial<AgentNode>) => {
    if (!selectedAgent) return;
    const nextNodes = safeGraph.nodes.map((n) =>
      n.id === selectedAgent.id ? { ...n, ...patch } : n
    );
    await onSaveGraph({ ...safeGraph, nodes: nextNodes });
  };

  const deleteSelectedNode = async () => {
    if (!selectedAgent) return;
    const nextGraph: AgentGraph = {
      nodes: safeGraph.nodes.filter((n) => n.id !== selectedAgent.id),
      edges: safeGraph.edges.filter(
        (e) => e.source !== selectedAgent.id && e.target !== selectedAgent.id
      ),
    };
    setSelectedNodeId(null);
    await onSaveGraph(nextGraph);
    toast.success(`Removed ${selectedAgent.label}`);
  };

  if (safeGraph.nodes.length === 0) {
    return (
      <EmptyState
        title="No agent graph yet"
        description="Generate a plan or add a node to start designing your multi-agent workflow."
        action={
          <Button type="button" size="sm" onClick={() => void handleAddNode()}>
            <Plus className="size-3.5" aria-hidden="true" />
            <span>Add first node</span>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-secondary/40 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="New node type"
            value={newNodeType}
            onChange={(e) => setNewNodeType(e.target.value as AgentNodeType)}
            className="h-7 rounded-md border bg-background px-2 text-xs"
          >
            <option value="manager">Manager</option>
            <option value="workflow">Workflow</option>
            <option value="knowledge">Knowledge</option>
            <option value="tool">Tool</option>
            <option value="guardrail">Guardrail</option>
          </select>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => void handleAddNode()}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>Add node</span>
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => void handleAutoLayout()}
          >
            <LayoutGrid className="size-3.5" aria-hidden="true" />
            <span>Auto layout</span>
          </Button>
        </div>

        <SimulatedBadge label="Tarjan SCC + Dagre" />
      </div>

      {/* Tarjan SCC Cycle Analysis Banner */}
      {analysis.warnings.length > 0 ? (
        <div
          role="alert"
          data-testid="agent-cycle-warning"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warn/50 bg-warn/10 px-3.5 py-2.5 text-xs"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-warn"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              {analysis.warnings.map((w, i) => (
                <p key={i} className="font-medium text-foreground">
                  {w.message}
                </p>
              ))}
              <p className="text-muted-foreground">
                Click a highlighted cycle node below and set its iteration cap
                below 20 to bound execution.
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => {
              const sccIds = analysis.warnings[0]?.sccNodeIds ?? [];
              const uncappedId =
                sccIds.find((id) => {
                  const n = safeGraph.nodes.find((node) => node.id === id);
                  return !n || n.maxIterations >= 20 || n.maxIterations <= 0;
                }) ?? sccIds[0];
              if (uncappedId) setSelectedNodeId(uncappedId);
            }}
          >
            Inspect loop node
          </Button>
        </div>
      ) : (
        <div
          data-testid="agent-cycle-ok"
          className="flex items-center gap-2 rounded-lg border border-primary/30 bg-accent/40 px-3.5 py-2 text-xs text-foreground"
        >
          <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
          <span>
            Graph verified: all {analysis.cyclicSccs.length} cycle(s) have
            bounded iteration caps ({analysis.condensationOrder.length}{" "}
            topological component(s)).
          </span>
        </div>
      )}

      {/* Canvas + Node Drawer */}
      <div className="grid gap-3 lg:grid-cols-12">
        <div
          className={cn(
            "h-[410px] rounded-xl border bg-background",
            selectedAgent ? "lg:col-span-7" : "lg:col-span-12"
          )}
        >
          <ReactFlow
            nodes={localNodes.length > 0 ? localNodes : flowNodes}
            edges={flowEdges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onNodeDragStop={onNodeDragStop}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_ev, node) => setSelectedNodeId(node.id)}
            fitView
          >
            <MiniMap pannable zoomable />
            <Controls />
            <Background gap={16} />
          </ReactFlow>
        </div>

        {selectedAgent ? (
          <div className="workshop-card lg:col-span-5 flex flex-col justify-between p-3.5 space-y-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 border-b pb-2">
                <div>
                  <p className="text-xs font-semibold">{selectedAgent.label}</p>
                  <p className="text-[11px] text-muted-foreground capitalize">
                    {selectedAgent.type} node
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label="Close node drawer"
                  onClick={() => setSelectedNodeId(null)}
                >
                  <X className="size-3.5" aria-hidden="true" />
                </Button>
              </div>

              <Tabs defaultValue="role">
                <TabsList className="w-full">
                  <TabsTrigger value="role" className="text-[11px]">
                    Role
                  </TabsTrigger>
                  <TabsTrigger value="framework" className="text-[11px]">
                    Framework
                  </TabsTrigger>
                  <TabsTrigger value="knowledge" className="text-[11px]">
                    Knowledge
                  </TabsTrigger>
                  <TabsTrigger value="tools" className="text-[11px]">
                    Tools
                  </TabsTrigger>
                  <TabsTrigger value="safety" className="text-[11px]">
                    Safety
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="role" className="space-y-2.5 pt-2 text-xs">
                  <div className="space-y-1">
                    <label
                      htmlFor="agent-label-input"
                      className="text-[11px] font-medium text-muted-foreground"
                    >
                      Name
                    </label>
                    <Input
                      id="agent-label-input"
                      value={selectedAgent.label}
                      onChange={(e) =>
                        void updateSelectedAgent({ label: e.target.value })
                      }
                      className="h-8 text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="agent-role-input"
                      className="text-[11px] font-medium text-muted-foreground"
                    >
                      Role summary
                    </label>
                    <Input
                      id="agent-role-input"
                      value={selectedAgent.role}
                      onChange={(e) =>
                        void updateSelectedAgent({ role: e.target.value })
                      }
                      className="h-8 text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="agent-cap-input"
                      className="text-[11px] font-medium text-muted-foreground"
                    >
                      Iteration cap (max turns in loop)
                    </label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="agent-cap-input"
                        type="number"
                        min={1}
                        max={25}
                        value={selectedAgent.maxIterations}
                        onChange={(e) => {
                          const val = Math.max(
                            1,
                            Math.min(25, Number(e.target.value) || 1)
                          );
                          void updateSelectedAgent({ maxIterations: val });
                        }}
                        className="h-8 w-24 font-mono text-xs"
                      />
                      <Button
                        type="button"
                        size="xs"
                        variant="secondary"
                        onClick={() => {
                          void updateSelectedAgent({ maxIterations: 5 });
                          toast.success("Set iteration cap to 5.");
                        }}
                      >
                        Set cap (5)
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="framework" className="pt-2">
                  <RoadmapCard
                    feature="Framework Codegen"
                    promise={`Multi-framework starter export (${selectedAgent.framework}) is planned for full mode.`}
                    showBackHome={false}
                  />
                </TabsContent>
                <TabsContent value="knowledge" className="pt-2">
                  <RoadmapCard
                    feature="Knowledge Indexer"
                    promise="Document chunking and local vs hosted vector index toggles are planned."
                    showBackHome={false}
                  />
                </TabsContent>
                <TabsContent value="tools" className="pt-2">
                  <RoadmapCard
                    feature="Tool Bindings"
                    promise="REST/OpenAPI import and live OAuth tool connectors are planned."
                    showBackHome={false}
                  />
                </TabsContent>
                <TabsContent value="safety" className="pt-2">
                  <RoadmapCard
                    feature="Guardrail Policies"
                    promise="PII redaction, grounding checks, and prompt-injection shields are planned."
                    showBackHome={false}
                  />
                </TabsContent>
              </Tabs>
            </div>

            <div className="flex justify-end border-t pt-2">
              <Button
                type="button"
                size="xs"
                variant="destructive"
                onClick={() => void deleteSelectedNode()}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>Delete node</span>
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
