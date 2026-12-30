"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  GitBranch,
  LayoutGrid,
  Lightbulb,
  List,
  Map as MapIcon,
  Maximize2,
  PanelLeft,
  PenLine,
  Plus,
  ShieldAlert,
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
import {
  BEAT_TYPE_META,
  EDGE_KIND_META,
  NODE_STATUS_META,
  SPARK_CATEGORY_META,
} from "@/lib/constants";
import { computeAutoLayout, countWords, orderNodesTopologically } from "@/lib/graph";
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
  onAddEdge: (source: string, target: string, kind?: EdgeKind, label?: string) => void;
  onUpdateEdge: (edgeId: string, patch: Partial<PlotEdge>) => void;
  onDeleteEdge: (edgeId: string) => void;
  onQuickAddSpark: (title: string) => void;
  onPromoteSpark: (spark: IdeaSpark) => void;
  onLaunchCheck: (characterId: string, nodeId: string) => void;
  onJumpToCharacter: (characterId: string) => void;
  onJumpToBrainstorm?: () => void;
  onCreateFirstCharacter?: () => void;
  onOpenExampleStory?: () => void;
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
  onJumpToBrainstorm,
  onCreateFirstCharacter,
  onOpenExampleStory,
}: PlotFlowViewProps) {
  const { fitView } = useReactFlow();
  const [desktopDockOpen, setDesktopDockOpen] = useState(true);
  const [mobileDockOpen, setMobileDockOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"diagram" | "outline">("diagram");
  const [showMinimap, setShowMinimap] = useState(true);
  const [spotlightCharacterId, setSpotlightCharacterId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [quickSparkText, setQuickSparkText] = useState("");

  // On narrow screens, default minimap off and start in Outline mode for effortless thumb writing
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setShowMinimap(false);
      setViewMode("outline");
    }
  }, []);

  const spotlightChar: CharacterProfile | null = useMemo(
    () => story.characters.find((c) => c.id === spotlightCharacterId) ?? null,
    [story.characters, spotlightCharacterId],
  );

  const orderedNodes = useMemo(
    () => orderNodesTopologically(story.nodes, story.edges),
    [story.nodes, story.edges],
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

  const dockContent = (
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
              className="text-[11px] font-medium text-indigo-300 hover:text-indigo-200"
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
          <div className="space-y-1.5">
            {story.characters.map((char) => {
              const count = story.nodes.filter((n) => n.characterIds.includes(char.id)).length;
              const active = spotlightCharacterId === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    setSpotlightCharacterId(active ? null : char.id);
                    setMobileDockOpen(false);
                  }}
                  style={
                    active
                      ? {
                          borderColor: `${char.color}70`,
                          backgroundColor: `${char.color}18`,
                        }
                      : undefined
                  }
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors ${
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
            className="min-w-0 flex-1 rounded-lg border border-[#242E44] bg-[#121724] px-2.5 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Add quick spark"
            className="rounded-lg border border-indigo-500/35 bg-indigo-500/20 px-2.5 text-indigo-200 hover:bg-indigo-500/30 transition-colors"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>

        {unpromotedSparks.length === 0 ? (
          <p className="text-xs text-slate-500">
            All sparks are on the canvas. Jot down loose thoughts above and promote them into nodes
            anytime.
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
                      onClick={() => {
                        setMobileDockOpen(false);
                        onPromoteSpark(spark);
                      }}
                      title="Create a Plot Node from this Spark"
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/15 transition-colors"
                    >
                      To Node
                      <ArrowRight className="h-3 w-3" />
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
  );

  return (
    <div className="relative flex h-full w-full overflow-hidden">
      {/* Desktop Collapsible Left Dock */}
      {desktopDockOpen ? (
        <aside className="hidden lg:flex h-full w-[268px] shrink-0 flex-col border-r border-[#1E2638] bg-[#0D111A]">
          <div className="flex items-center justify-between border-b border-[#1E2638] px-3.5 py-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              Writer&apos;s Dock
            </span>
            <button
              type="button"
              onClick={() => setDesktopDockOpen(false)}
              aria-label="Collapse dock"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>
          {dockContent}
        </aside>
      ) : (
        <div className="hidden lg:flex h-full flex-col items-center border-r border-[#1E2638] bg-[#0D111A] py-2.5 px-1.5">
          <button
            type="button"
            onClick={() => setDesktopDockOpen(true)}
            aria-label="Expand writer dock"
            title="Expand Writer's Dock"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mobile / Tablet Slide-Over Writer's Dock */}
      {mobileDockOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileDockOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[86vw] max-w-[320px] flex-col border-r border-[#242E44] bg-[#0D111A] shadow-2xl pb-safe">
            <div className="flex items-center justify-between border-b border-[#1E2638] px-4 py-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Arc Spotlight & Sparks
              </span>
              <button
                type="button"
                onClick={() => setMobileDockOpen(false)}
                aria-label="Close dock"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {dockContent}
          </aside>
        </div>
      )}

      {/* Main Plot Workspace: Diagram Canvas OR Mobile-Friendly Beat Outline */}
      <div className="relative flex-1 h-full min-w-0 flex flex-col">
        {/* Top Floating Controls Strip (View Switcher + Mobile Dock Trigger + Spotlight Pill) */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileDockOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-[#263149] bg-[#101624]/95 px-2.5 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur active:bg-[#1B2438]"
            >
              <PanelLeft className="h-3.5 w-3.5 text-indigo-400" />
              <span>Dock</span>
              {unpromotedSparks.length > 0 && (
                <span className="rounded bg-amber-500/20 px-1 font-mono text-[10px] text-amber-300">
                  {unpromotedSparks.length}
                </span>
              )}
            </button>

            <div className="inline-flex items-center rounded-xl border border-[#263149] bg-[#101624]/95 p-0.5 shadow-lg backdrop-blur">
              <button
                type="button"
                onClick={() => setViewMode("diagram")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "diagram"
                    ? "bg-indigo-500/25 text-indigo-100"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <GitBranch className="h-3.5 w-3.5" />
                Diagram
              </button>
              <button
                type="button"
                onClick={() => setViewMode("outline")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === "outline"
                    ? "bg-indigo-500/25 text-indigo-100"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Outline
              </button>
            </div>
          </div>

          {spotlightChar && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-[#2A354E] bg-[#101624]/95 px-3 py-1.5 shadow-xl backdrop-blur">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: spotlightChar.color }}
              />
              <span className="text-xs font-medium text-slate-200">
                <strong className="text-white">{spotlightChar.name.split(" ")[0]}</strong> arc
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
        </div>

        {viewMode === "diagram" ? (
          <>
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
              <Controls
                position="bottom-left"
                showInteractive={false}
                className="!mb-14 sm:!mb-3"
              />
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

            {/* Fresh-Start Empty Plot Canvas Launchpad */}
            {story.nodes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
                <div className="pointer-events-auto max-w-xl rounded-2xl border border-[#242F47] bg-[#0E1320]/95 p-6 text-center shadow-2xl shadow-black/70 backdrop-blur space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-slate-100">
                      Your Plot Flow Canvas Is Ready
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-400">
                      Build your story from scratch in whatever order sparks best — brainstorm and
                      connect ideas first, develop characters, or drop your first plot beat directly
                      here.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
                    {onJumpToBrainstorm && (
                      <button
                        type="button"
                        onClick={onJumpToBrainstorm}
                        className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 hover:border-amber-400/60 hover:bg-amber-500/15 transition-colors space-y-1"
                      >
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                          <Lightbulb className="h-3.5 w-3.5" />
                          1. Brainstorm
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          Throw out ideas &amp; link nodes into plot points.
                        </p>
                      </button>
                    )}
                    {onCreateFirstCharacter && (
                      <button
                        type="button"
                        onClick={onCreateFirstCharacter}
                        className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 hover:border-sky-400/60 hover:bg-sky-500/15 transition-colors space-y-1"
                      >
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-200">
                          <Sparkles className="h-3.5 w-3.5" />
                          2. Character
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          Archetype, Enneagram &amp; AI look studio.
                        </p>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddBlankNode}
                      className="rounded-xl border border-indigo-500/35 bg-indigo-500/15 p-3 hover:border-indigo-400/65 hover:bg-indigo-500/20 transition-colors space-y-1"
                    >
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-200">
                        <Plus className="h-3.5 w-3.5" />
                        3. First Beat
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">
                        Drop your opening plot node onto the canvas.
                      </p>
                    </button>
                  </div>
                  {onOpenExampleStory && !story.isExample && (
                    <div className="pt-2 border-t border-[#1D2537]">
                      <button
                        type="button"
                        onClick={onOpenExampleStory}
                        className="text-xs font-medium text-amber-300/90 hover:text-amber-200 transition-colors"
                      >
                        Want to inspect a populated demo? Open &ldquo;The Glass Meridian&rdquo;
                        -&gt;
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Selected Edge Editor Pill */}
            {selectedEdge && (
              <div className="pointer-events-auto absolute top-14 sm:top-3 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 max-w-[calc(100vw-24px)] rounded-xl border border-indigo-500/40 bg-[#111726]/95 px-3 py-2 shadow-2xl backdrop-blur">
                <select
                  aria-label="Connection type"
                  value={selectedEdge.kind}
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, { kind: e.target.value as EdgeKind })
                  }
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
                  placeholder="Edge label..."
                  className="w-36 sm:w-48 rounded-lg border border-[#273147] bg-[#0B0F18] px-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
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

            {/* Floating Bottom Canvas Toolbar */}
            <div className="pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 max-w-[calc(100vw-16px)] rounded-2xl border border-[#263149] bg-[#101624]/95 px-2 py-1.5 shadow-2xl shadow-black/60 backdrop-blur">
              <button
                type="button"
                onClick={handleAddBlankNode}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Add Plot Node</span>
                <span className="sm:hidden">New Beat</span>
              </button>
              <div className="h-4 w-px bg-[#242E44] mx-0.5 shrink-0" />
              <button
                type="button"
                onClick={handleAutoLayout}
                className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1A2236] hover:text-white transition-colors shrink-0"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Auto-Layout</span>
                <span className="sm:hidden">Layout</span>
              </button>
              <button
                type="button"
                onClick={() => void fitView({ padding: 0.22, duration: 300 })}
                className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1A2236] hover:text-white transition-colors shrink-0"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Fit</span>
              </button>
              <button
                type="button"
                onClick={() => setShowMinimap((prev) => !prev)}
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors shrink-0 ${
                  showMinimap
                    ? "bg-[#1A2236] text-indigo-200"
                    : "text-slate-400 hover:bg-[#1A2236] hover:text-white"
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Map
              </button>
            </div>
          </>
        ) : (
          /* Mobile-First Story Beat Outline Stream */
          <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 pt-16 pb-20">
            <div className="mx-auto max-w-2xl space-y-3">
              {orderedNodes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#242E44] p-8 text-center space-y-3">
                  <p className="text-sm text-slate-400">No plot beats yet.</p>
                  <button
                    type="button"
                    onClick={handleAddBlankNode}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    Add First Beat
                  </button>
                </div>
              ) : (
                orderedNodes.map((node, index) => {
                  const beatMeta = BEAT_TYPE_META[node.beatType];
                  const statusMeta = NODE_STATUS_META[node.status];
                  const taggedChars = node.characterIds
                    .map((id) => story.characters.find((c) => c.id === id))
                    .filter((c): c is CharacterProfile => Boolean(c));
                  const outgoing = story.edges.filter((e) => e.source === node.id);
                  const words = countWords(node.content);
                  const issues = checkIssuesByNode.get(node.id) ?? 0;
                  const inSpotlight = spotlightChar
                    ? node.characterIds.includes(spotlightChar.id)
                    : true;
                  const spotlightBeat = spotlightChar
                    ? node.characterBeats[spotlightChar.id]
                    : undefined;

                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => onSelectNode(node.id)}
                      style={
                        spotlightChar && inSpotlight
                          ? { borderColor: `${spotlightChar.color}80` }
                          : undefined
                      }
                      className={`w-full rounded-2xl border bg-[#111623] p-4 text-left transition-all active:scale-[0.99] ${
                        node.id === selectedNodeId
                          ? "border-indigo-400 ring-1 ring-indigo-400/40"
                          : "border-[#222B3F] hover:border-[#344260]"
                      } ${!inSpotlight ? "opacity-35" : "opacity-100"}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[11px] text-slate-500">
                            {String(index + 1).padStart(2, "0")}
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${beatMeta.bgClass} ${beatMeta.textClass} ${beatMeta.borderClass}`}
                          >
                            {beatMeta.label}
                          </span>
                          {node.act && (
                            <span className="truncate font-mono text-[11px] text-slate-400">
                              {node.act}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {issues > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-amber-300">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              {issues}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                            <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                            {statusMeta.label}
                          </span>
                        </div>
                      </div>

                      <h3 className="text-base font-semibold text-slate-100 leading-snug">
                        {node.title || "Untitled Plot Beat"}
                      </h3>
                      {node.summary && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-300 line-clamp-2">
                          {node.summary}
                        </p>
                      )}
                      {node.content && (
                        <p className="mt-2 font-serif text-xs leading-relaxed text-slate-400 line-clamp-2 border-l-2 border-[#253048] pl-2.5">
                          {node.content}
                        </p>
                      )}

                      {spotlightChar && inSpotlight && spotlightBeat?.arcShift && (
                        <div
                          className="mt-2.5 rounded-xl border px-3 py-2 text-xs text-slate-200"
                          style={{
                            borderColor: `${spotlightChar.color}40`,
                            backgroundColor: `${spotlightChar.color}12`,
                          }}
                        >
                          <span className="font-semibold" style={{ color: spotlightChar.color }}>
                            {spotlightChar.name.split(" ")[0]} shift:{" "}
                          </span>
                          {spotlightBeat.arcShift}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#1D2436]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {taggedChars.map((char) => (
                            <span
                              key={char.id}
                              className="inline-flex items-center gap-1 rounded-full border border-[#263047] bg-[#0B0F18] px-2 py-0.5 text-[11px] text-slate-200"
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: char.color }}
                              />
                              {char.name.split(" ")[0]}
                            </span>
                          ))}
                          {outgoing.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-indigo-300">
                              <ArrowRight className="h-3 w-3" />
                              {outgoing.length} {outgoing.length === 1 ? "path" : "paths"}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                          <PenLine className="h-3 w-3" />
                          {words}w
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Floating + New Beat Button in Outline Mode */}
            <button
              type="button"
              onClick={handleAddBlankNode}
              className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-3 text-xs font-semibold text-white shadow-xl shadow-indigo-950/60 hover:bg-indigo-500 active:scale-95 transition-all"
            >
              <Plus className="h-4 w-4" />
              New Beat
            </button>
          </div>
        )}
      </div>

      {/* Right Slide-in (Desktop) / Full-Screen Sheet (Mobile) Node Writer */}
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
          onAddEdge={onAddEdge}
          onDeleteEdge={onDeleteEdge}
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
