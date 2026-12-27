"use client";

import { useCallback, useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type NodeChange,
} from "@xyflow/react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Lightbulb,
  Map as MapIcon,
  Maximize2,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { NodeInspector } from "@/components/flow/NodeInspector";
import {
  PlotBeatNode,
  type PlotBeatNodeData,
  type PlotFlowNode,
} from "@/components/flow/PlotBeatNode";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { EDGE_KIND_META, SPARK_CATEGORY_META } from "@/lib/constants";
import { computeAutoLayout } from "@/lib/graph";
import type {
  CharacterCheckRecord,
  CharacterProfile,
  EdgeKind,
  IdeaSpark,
  PlotEdge,
  PlotNode,
  StoryProject,
} from "@/types/story";

const nodeTypes = {
  plotBeat: PlotBeatNode,
};

interface PlotFlowViewProps {
  story: StoryProject;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onAddNode: (partial?: Partial<PlotNode>) => string;
  onUpdateNode: (nodeId: string, patch: Partial<PlotNode>) => void;
  onMoveNodes: (positions: Record<string, { x: number; y: number }>) => void;
  onDeleteNode: (nodeId: string) => void;
  onAddEdge: (source: string, target: string) => void;
  onUpdateEdge: (edgeId: string, patch: Partial<PlotEdge>) => void;
  onDeleteEdge: (edgeId: string) => void;
  onQuickAddSpark: (title: string) => void;
  onPromoteSpark: (spark: IdeaSpark) => void;
  onLaunchCheck: (characterId: string, nodeId: string) => void;
  onJumpToCharacter: (characterId: string) => void;
}

function PlotFlowInner({
  story,
  selectedNodeId,
  onSelectNode,
  onAddNode,
  onUpdateNode,
  onMoveNodes,
  onDeleteNode,
  onAddEdge,
  onUpdateEdge,
  onDeleteEdge,
  onQuickAddSpark,
  onPromoteSpark,
  onLaunchCheck,
  onJumpToCharacter,
}: PlotFlowViewProps) {
  const { fitView } = useReactFlow();
  const [dockOpen, setDockOpen] = useState(true);
  const [showMinimap, setShowMinimap] = useState(true);
  const [spotlightCharacterId, setSpotlightCharacterId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [quickSparkText, setQuickSparkText] = useState("");

  const spotlightChar: CharacterProfile | null = useMemo(
    () => story.characters.find((c) => c.id === spotlightCharacterId) ?? null,
    [story.characters, spotlightCharacterId],
  );

  const checkIssuesByNode = useMemo(() => {
    const counts = new Map<string, number>();
    for (const check of story.checks) {
      if (check.nodeId && check.verdict !== "aligned") {
        counts.set(check.nodeId, (counts.get(check.nodeId) ?? 0) + 1);
      }
    }
    return counts;
  }, [story.checks]);

  const rfNodes: PlotFlowNode[] = useMemo(
    () =>
      story.nodes.map((plotNode) => ({
        id: plotNode.id,
        type: "plotBeat",
        position: plotNode.position,
        selected: plotNode.id === selectedNodeId,
        data: {
          plotNode,
          characters: story.characters,
          spotlightCharacterId,
          checkIssueCount: checkIssuesByNode.get(plotNode.id) ?? 0,
          isSelected: plotNode.id === selectedNodeId,
        },
      })),
    [story.nodes, story.characters, selectedNodeId, spotlightCharacterId, checkIssuesByNode],
  );

  const rfEdges: Edge[] = useMemo(() => {
    const nodeCharMap = new Map(story.nodes.map((n) => [n.id, n.characterIds]));

    return story.edges.map((edge) => {
      const meta = EDGE_KIND_META[edge.kind];
      const sourceHasChar =
        spotlightChar && (nodeCharMap.get(edge.source)?.includes(spotlightChar.id) ?? false);
      const targetHasChar =
        spotlightChar && (nodeCharMap.get(edge.target)?.includes(spotlightChar.id) ?? false);
      const highlightForArc = Boolean(spotlightChar && sourceHasChar && targetHasChar);
      const dimmedForArc = Boolean(spotlightChar && !highlightForArc);

      const strokeColor = highlightForArc
        ? spotlightChar!.color
        : edge.id === selectedEdgeId
          ? "#818CF8"
          : meta.stroke;

      return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label || undefined,
        animated: highlightForArc || edge.kind === "branch",
        selected: edge.id === selectedEdgeId,
        style: {
          stroke: strokeColor,
          strokeWidth: highlightForArc ? 3 : edge.id === selectedEdgeId ? 2.5 : 1.75,
          strokeDasharray: meta.dashed ? "6 4" : undefined,
          opacity: dimmedForArc ? 0.18 : 0.92,
        },
        labelBgPadding: [6, 3],
        labelBgBorderRadius: 6,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: strokeColor,
          width: 18,
          height: 18,
        },
      };
    });
  }, [story.edges, story.nodes, spotlightChar, selectedEdgeId]);

  const handleNodesChange = useCallback(
    (changes: NodeChange<PlotFlowNode>[]) => {
      const moved: Record<string, { x: number; y: number }> = {};
      for (const change of changes) {
        if (change.type === "position" && change.position) {
          moved[change.id] = {
            x: Math.round(change.position.x),
            y: Math.round(change.position.y),
          };
        }
      }
      if (Object.keys(moved).length > 0) {
        onMoveNodes(moved);
      }
    },
    [onMoveNodes],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (connection.source && connection.target && connection.source !== connection.target) {
        onAddEdge(connection.source, connection.target);
      }
    },
    [onAddEdge],
  );

  const handleAutoLayout = useCallback(() => {
    const positions = computeAutoLayout(story.nodes, story.edges);
    onMoveNodes(positions);
    window.setTimeout(() => {
      void fitView({ padding: 0.2, duration: 350 });
    }, 40);
  }, [story.nodes, story.edges, onMoveNodes, fitView]);

  const handleAddBlankNode = useCallback(() => {
    const maxX = story.nodes.reduce((acc, n) => Math.max(acc, n.position.x), 80);
    const avgY =
      story.nodes.length > 0
        ? Math.round(story.nodes.reduce((acc, n) => acc + n.position.y, 0) / story.nodes.length)
        : 180;
    const newId = onAddNode({
      position: { x: story.nodes.length === 0 ? 120 : maxX + 340, y: avgY },
    });
    setSelectedEdgeId(null);
    onSelectNode(newId);
  }, [story.nodes, onAddNode, onSelectNode]);

  const selectedNode = useMemo(
    () => story.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [story.nodes, selectedNodeId],
  );

  const selectedEdge = useMemo(
    () => story.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [story.edges, selectedEdgeId],
  );

  const nodeChecks: CharacterCheckRecord[] = useMemo(
    () => (selectedNode ? story.checks.filter((c) => c.nodeId === selectedNode.id) : []),
    [story.checks, selectedNode],
  );

  const unpromotedSparks = useMemo(
    () => story.sparks.filter((s) => !s.promotedNodeId),
    [story.sparks],
  );

  function submitQuickSpark(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = quickSparkText.trim();
    if (!trimmed) return;
    onQuickAddSpark(trimmed);
    setQuickSparkText("");
  }

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Collapsible Left Dock: Arc Spotlight + Sparks Inbox */}
      {dockOpen ? (
        <aside className="flex h-full w-[268px] shrink-0 flex-col border-r border-[#1E2638] bg-[#0D111A]">
          <div className="flex items-center justify-between border-b border-[#1E2638] px-3.5 py-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Writer&apos;s Dock
            </span>
            <button
              type="button"
              onClick={() => setDockOpen(false)}
              aria-label="Collapse dock"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#1A2132]">
            {/* Character Arc Spotlight */}
            <section className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <Sparkles className="h-3 w-3 text-indigo-400" />
                  Arc Spotlight
                </span>
                {spotlightCharacterId && (
                  <button
                    type="button"
                    onClick={() => setSpotlightCharacterId(null)}
                    className="text-[10px] font-medium text-indigo-300 hover:text-indigo-200"
                  >
                    Clear
                  </button>
                )}
              </div>

              {story.characters.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Add characters in the Codex to spotlight their arc threads across the flow.
                </p>
              ) : (
                <div className="space-y-1">
                  {story.characters.map((char) => {
                    const count = story.nodes.filter((n) =>
                      n.characterIds.includes(char.id),
                    ).length;
                    const active = spotlightCharacterId === char.id;
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => setSpotlightCharacterId(active ? null : char.id)}
                        style={
                          active
                            ? {
                                borderColor: `${char.color}70`,
                                backgroundColor: `${char.color}18`,
                              }
                            : undefined
                        }
                        className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? "text-slate-100"
                            : "border-transparent bg-[#121724] text-slate-300 hover:border-[#253048] hover:bg-[#161C2C]"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: char.color }}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium">{char.name}</div>
                            <div className="truncate text-[10px] text-slate-400 capitalize">
                              {char.role}
                            </div>
                          </div>
                        </div>
                        <span className="rounded-md bg-[#0A0D14] px-1.5 py-0.5 font-mono text-[10px] text-slate-400 shrink-0">
                          {count} {count === 1 ? "beat" : "beats"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Quick Idea Sparks Drawer */}
            <section className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <Lightbulb className="h-3 w-3 text-amber-400" />
                  Idea Sparks ({unpromotedSparks.length})
                </span>
              </div>

              <form onSubmit={submitQuickSpark} className="flex gap-1.5">
                <input
                  type="text"
                  value={quickSparkText}
                  onChange={(e) => setQuickSparkText(e.target.value)}
                  placeholder="Capture quick idea..."
                  className="min-w-0 flex-1 rounded-lg border border-[#242E44] bg-[#121724] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Add quick spark"
                  className="rounded-lg border border-indigo-500/35 bg-indigo-500/20 px-2 text-indigo-200 hover:bg-indigo-500/30 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </form>

              {unpromotedSparks.length === 0 ? (
                <p className="text-xs text-slate-500">
                  All sparks are on the canvas. Jot down loose thoughts above and promote them into
                  nodes anytime.
                </p>
              ) : (
                <div className="space-y-2">
                  {unpromotedSparks.map((spark) => {
                    const catMeta = SPARK_CATEGORY_META[spark.category];
                    return (
                      <div
                        key={spark.id}
                        className="rounded-xl border border-[#20293D] bg-[#121724] p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${catMeta.badgeClass}`}
                          >
                            {catMeta.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => onPromoteSpark(spark)}
                            title="Create a Plot Node from this Spark"
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-indigo-300 hover:bg-indigo-500/15 transition-colors"
                          >
                            To Node
                            <ArrowRight className="h-2.5 w-2.5" />
                          </button>
                        </div>
                        <div className="text-xs font-medium text-slate-200 leading-snug">
                          {spark.title}
                        </div>
                        {spark.body && (
                          <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                            {spark.body}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </aside>
      ) : (
        <div className="flex h-full flex-col items-center border-r border-[#1E2638] bg-[#0D111A] py-2.5 px-1.5">
          <button
            type="button"
            onClick={() => setDockOpen(true)}
            aria-label="Expand writer dock"
            title="Expand Writer's Dock"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Interactive Plot Flow Canvas */}
      <div className="relative flex-1 h-full min-w-0">
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={nodeTypes}
          onNodesChange={handleNodesChange}
          onConnect={handleConnect}
          onNodeClick={(_event, node) => {
            setSelectedEdgeId(null);
            onSelectNode(node.id);
          }}
          onEdgeClick={(_event, edge) => {
            onSelectNode(null);
            setSelectedEdgeId(edge.id);
          }}
          onPaneClick={() => {
            setSelectedEdgeId(null);
            onSelectNode(null);
          }}
          fitView
          fitViewOptions={{ padding: 0.22 }}
          minZoom={0.25}
          maxZoom={1.75}
          defaultEdgeOptions={{
            type: "smoothstep",
          }}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#1E273B" />
          <Controls position="bottom-left" showInteractive={false} />
          {showMinimap && (
            <MiniMap
              position="top-right"
              nodeColor={(n) => {
                const plotNode = (n.data as PlotBeatNodeData | undefined)?.plotNode;
                if (!plotNode) return "#334155";
                if (spotlightChar && plotNode.characterIds.includes(spotlightChar.id)) {
                  return spotlightChar.color;
                }
                return "#475569";
              }}
              maskColor="rgba(9, 11, 16, 0.72)"
            />
          )}
        </ReactFlow>

        {/* Active Spotlight Pill */}
        {spotlightChar && (
          <div className="pointer-events-auto absolute top-3 left-3 z-10 flex items-center gap-2 rounded-full border border-[#2A354E] bg-[#101624]/95 px-3 py-1.5 shadow-xl backdrop-blur">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: spotlightChar.color }}
            />
            <span className="text-xs font-medium text-slate-200">
              Spotlighting <strong className="text-white">{spotlightChar.name}&apos;s</strong> arc
            </span>
            <button
              type="button"
              onClick={() => setSpotlightCharacterId(null)}
              className="rounded-full p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Clear arc spotlight"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Selected Edge Editor Pill */}
        {selectedEdge && (
          <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-[#111726]/95 px-3 py-2 shadow-2xl backdrop-blur">
            <select
              aria-label="Connection type"
              value={selectedEdge.kind}
              onChange={(e) => onUpdateEdge(selectedEdge.id, { kind: e.target.value as EdgeKind })}
              className="rounded-lg border border-[#273147] bg-[#0B0F18] px-2 py-1 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
            >
              {(Object.keys(EDGE_KIND_META) as EdgeKind[]).map((kind) => (
                <option key={kind} value={kind}>
                  {EDGE_KIND_META[kind].label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={selectedEdge.label}
              onChange={(e) => onUpdateEdge(selectedEdge.id, { label: e.target.value })}
              placeholder="Edge label (e.g. Triggers twist)..."
              className="w-48 rounded-lg border border-[#273147] bg-[#0B0F18] px-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
            <InlineConfirm
              compact
              title="Delete connection"
              confirmLabel="Remove"
              onConfirm={() => {
                onDeleteEdge(selectedEdge.id);
                setSelectedEdgeId(null);
              }}
            />
            <button
              type="button"
              onClick={() => setSelectedEdgeId(null)}
              aria-label="Close edge editor"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Floating Bottom Toolbar */}
        <div className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 rounded-2xl border border-[#263149] bg-[#101624]/95 px-2.5 py-1.5 shadow-2xl shadow-black/60 backdrop-blur">
          <button
            type="button"
            onClick={handleAddBlankNode}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Plot Node
          </button>
          <div className="h-4 w-px bg-[#242E44] mx-0.5" />
          <button
            type="button"
            onClick={handleAutoLayout}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1A2236] hover:text-white transition-colors"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Auto-Layout
          </button>
          <button
            type="button"
            onClick={() => void fitView({ padding: 0.22, duration: 300 })}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1A2236] hover:text-white transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            Fit
          </button>
          <button
            type="button"
            onClick={() => setShowMinimap((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors ${
              showMinimap
                ? "bg-[#1A2236] text-indigo-200"
                : "text-slate-400 hover:bg-[#1A2236] hover:text-white"
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Map
          </button>
        </div>
      </div>

      {/* Right Slide-in Node Writer & Character Inspector */}
      {selectedNode && (
        <NodeInspector
          node={selectedNode}
          allNodes={story.nodes}
          edges={story.edges}
          characters={story.characters}
          nodeChecks={nodeChecks}
          onUpdateNode={onUpdateNode}
          onDeleteNode={(id) => {
            onDeleteNode(id);
            onSelectNode(null);
          }}
          onSelectNode={(id) => onSelectNode(id)}
          onClose={() => onSelectNode(null)}
          onLaunchCheck={onLaunchCheck}
          onJumpToCharacter={onJumpToCharacter}
        />
      )}
    </div>
  );
}

export function PlotFlowView(props: PlotFlowViewProps) {
  return (
    <ReactFlowProvider>
      <PlotFlowInner {...props} />
    </ReactFlowProvider>
  );
}
