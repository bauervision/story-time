"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type NodeChange,
} from "@xyflow/react";
import {
  ArrowRight,
  CheckCircle2,
  GitBranch,
  LayoutGrid,
  Lightbulb,
  Link2,
  List,
  Maximize2,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  BrainstormIdeaNode,
  type BrainstormFlowNode,
} from "@/components/brainstorm/BrainstormIdeaNode";
import { CharacterAvatar } from "@/components/codex/CharacterAvatar";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { Modal } from "@/components/ui/Modal";
import { BEAT_TYPE_META, BRAINSTORM_EDGE_META, SPARK_CATEGORY_META } from "@/lib/constants";
import type {
  BeatType,
  BrainstormEdge,
  BrainstormEdgeKind,
  IdeaSpark,
  PlotNode,
  SparkCategory,
  StoryProject,
} from "@/types/story";

const nodeTypes = {
  brainstormIdea: BrainstormIdeaNode,
};

export interface FormulatePlotPayload {
  title: string;
  beatType: BeatType;
  act: string;
  summary: string;
  content: string;
  characterIds: string[];
  sourceSparkIds: string[];
}

interface BrainstormViewProps {
  story: StoryProject;
  onAddSpark: (spark: Omit<IdeaSpark, "id" | "promotedNodeId" | "createdAt">) => string;
  onUpdateSpark: (sparkId: string, patch: Partial<IdeaSpark>) => void;
  onMoveSparks: (positions: Record<string, { x: number; y: number }>) => void;
  onDeleteSpark: (sparkId: string) => void;
  onAddBrainstormEdge: (
    source: string,
    target: string,
    kind?: BrainstormEdgeKind,
    label?: string,
  ) => void;
  onUpdateBrainstormEdge: (edgeId: string, patch: Partial<BrainstormEdge>) => void;
  onDeleteBrainstormEdge: (edgeId: string) => void;
  onFormulatePlotPoint: (payload: FormulatePlotPayload) => void;
  onJumpToNode: (nodeId: string) => void;
  onOpenExampleStory?: () => void;
}

function getFallbackPosition(index: number): { x: number; y: number } {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return { x: 80 + col * 320, y: 70 + row * 210 };
}

function getConnectedClusterIds(startId: string, edges: BrainstormEdge[]): string[] {
  const adj = new Map<string, string[]>();
  for (const edge of edges) {
    if (!adj.has(edge.source)) adj.set(edge.source, []);
    if (!adj.has(edge.target)) adj.set(edge.target, []);
    adj.get(edge.source)!.push(edge.target);
    adj.get(edge.target)!.push(edge.source);
  }
  const visited = new Set<string>([startId]);
  const queue = [startId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const next of adj.get(cur) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return Array.from(visited);
}

function computeBrainstormAutoLayout(
  sparks: IdeaSpark[],
  edges: BrainstormEdge[],
): Record<string, { x: number; y: number }> {
  const remaining = new Set(sparks.map((s) => s.id));
  const components: string[][] = [];

  for (const spark of sparks) {
    if (!remaining.has(spark.id)) continue;
    const cluster = getConnectedClusterIds(spark.id, edges).filter((id) => remaining.has(id));
    cluster.forEach((id) => remaining.delete(id));
    components.push(cluster);
  }

  // Sort larger connected clusters first
  components.sort((a, b) => b.length - a.length);

  const positions: Record<string, { x: number; y: number }> = {};
  let cursorY = 60;

  for (const cluster of components) {
    if (cluster.length === 1) {
      break;
    }
    const cols = Math.min(3, cluster.length);
    cluster.forEach((id, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      positions[id] = { x: 80 + col * 320, y: cursorY + row * 210 };
    });
    const rows = Math.ceil(cluster.length / cols);
    cursorY += rows * 210 + 70;
  }

  const soloIds = components.filter((c) => c.length === 1).map((c) => c[0]!);
  soloIds.forEach((id, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    positions[id] = { x: 80 + col * 320, y: cursorY + row * 210 };
  });

  return positions;
}

function BrainstormInner({
  story,
  onAddSpark,
  onUpdateSpark,
  onMoveSparks,
  onDeleteSpark,
  onAddBrainstormEdge,
  onUpdateBrainstormEdge,
  onDeleteBrainstormEdge,
  onFormulatePlotPoint,
  onJumpToNode,
  onOpenExampleStory,
}: BrainstormViewProps) {
  const { fitView } = useReactFlow();
  const [viewMode, setViewMode] = useState<"canvas" | "cards">("canvas");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickCategory, setQuickCategory] = useState<SparkCategory>("plot");
  const [filterCategory, setFilterCategory] = useState<SparkCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [hidePromoted, setHidePromoted] = useState(false);

  const [selectedSparkId, setSelectedSparkId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  // Tap-to-connect controls inside Inspector
  const [connectTargetId, setConnectTargetId] = useState("");
  const [connectKind, setConnectKind] = useState<BrainstormEdgeKind>("leads_to");
  const [connectLabel, setConnectLabel] = useState("");

  // Formulate Plot Point modal state
  const [formulateOpen, setFormulateOpen] = useState(false);
  const [formulateSparkIds, setFormulateSparkIds] = useState<string[]>([]);
  const [plotTitle, setPlotTitle] = useState("");
  const [plotBeatType, setPlotBeatType] = useState<BeatType>("scene");
  const [plotAct, setPlotAct] = useState("Act I");
  const [plotSummary, setPlotSummary] = useState("");
  const [plotContent, setPlotContent] = useState("");
  const [plotCharIds, setPlotCharIds] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setViewMode("cards");
    }
  }, []);

  const brainstormEdges = useMemo(() => story.brainstormEdges ?? [], [story.brainstormEdges]);

  const existingNodeIds = useMemo(() => new Set(story.nodes.map((n) => n.id)), [story.nodes]);

  const visibleSparks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return story.sparks.filter((spark) => {
      if (hidePromoted && spark.promotedNodeId && existingNodeIds.has(spark.promotedNodeId)) {
        return false;
      }
      if (filterCategory !== "all" && spark.category !== filterCategory) return false;
      if (q && !spark.title.toLowerCase().includes(q) && !spark.body.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [story.sparks, filterCategory, search, hidePromoted, existingNodeIds]);

  const visibleSparkIdSet = useMemo(() => new Set(visibleSparks.map((s) => s.id)), [visibleSparks]);

  const selectedSpark = useMemo(
    () => story.sparks.find((s) => s.id === selectedSparkId) ?? null,
    [story.sparks, selectedSparkId],
  );

  const selectedEdge = useMemo(
    () => brainstormEdges.find((e) => e.id === selectedEdgeId) ?? null,
    [brainstormEdges, selectedEdgeId],
  );

  const activeClusterIds = useMemo(() => {
    if (!selectedSparkId) return new Set<string>();
    return new Set(getConnectedClusterIds(selectedSparkId, brainstormEdges));
  }, [selectedSparkId, brainstormEdges]);

  const connectionCountBySpark = useMemo(() => {
    const counts = new Map<string, number>();
    for (const edge of brainstormEdges) {
      counts.set(edge.source, (counts.get(edge.source) ?? 0) + 1);
      counts.set(edge.target, (counts.get(edge.target) ?? 0) + 1);
    }
    return counts;
  }, [brainstormEdges]);

  const rfNodes: BrainstormFlowNode[] = useMemo(
    () =>
      visibleSparks.map((spark, index) => {
        const inCluster = activeClusterIds.has(spark.id);
        const dimmed = Boolean(selectedSparkId && activeClusterIds.size > 1 && !inCluster);
        return {
          id: spark.id,
          type: "brainstormIdea",
          position: spark.position ?? getFallbackPosition(index),
          selected: spark.id === selectedSparkId,
          data: {
            spark,
            characters: story.characters,
            connectionCount: connectionCountBySpark.get(spark.id) ?? 0,
            inActiveCluster: inCluster && activeClusterIds.size > 1,
            dimmed,
            isSelected: spark.id === selectedSparkId,
            hasPromotedNode: Boolean(
              spark.promotedNodeId && existingNodeIds.has(spark.promotedNodeId),
            ),
          },
        };
      }),
    [
      visibleSparks,
      story.characters,
      selectedSparkId,
      activeClusterIds,
      connectionCountBySpark,
      existingNodeIds,
    ],
  );

  const rfEdges: Edge[] = useMemo(() => {
    return brainstormEdges
      .filter((e) => visibleSparkIdSet.has(e.source) && visibleSparkIdSet.has(e.target))
      .map((edge) => {
        const meta = BRAINSTORM_EDGE_META[edge.kind] ?? BRAINSTORM_EDGE_META.leads_to;
        const inCluster =
          selectedSparkId !== null &&
          activeClusterIds.has(edge.source) &&
          activeClusterIds.has(edge.target);
        const dimmed = Boolean(selectedSparkId && activeClusterIds.size > 1 && !inCluster);
        const strokeColor = edge.id === selectedEdgeId ? "#818CF8" : meta.stroke;

        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          label: edge.label || meta.label,
          animated: inCluster || edge.kind === "what_if",
          selected: edge.id === selectedEdgeId,
          style: {
            stroke: strokeColor,
            strokeWidth: edge.id === selectedEdgeId ? 2.8 : inCluster ? 2.5 : 1.75,
            strokeDasharray: meta.dashed ? "6 4" : undefined,
            opacity: dimmed ? 0.16 : 0.92,
          },
          labelBgPadding: [6, 3],
          labelBgBorderRadius: 6,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: strokeColor,
            width: 17,
            height: 17,
          },
        };
      });
  }, [brainstormEdges, visibleSparkIdSet, selectedSparkId, activeClusterIds, selectedEdgeId]);

  const handleNodesChange = useCallback(
    (changes: NodeChange<BrainstormFlowNode>[]) => {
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
        onMoveSparks(moved);
      }
    },
    [onMoveSparks],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (connection.source && connection.target && connection.source !== connection.target) {
        onAddBrainstormEdge(connection.source, connection.target, "leads_to", "");
      }
    },
    [onAddBrainstormEdge],
  );

  const handleAutoLayout = useCallback(() => {
    const positions = computeBrainstormAutoLayout(story.sparks, brainstormEdges);
    onMoveSparks(positions);
    window.setTimeout(() => {
      void fitView({ padding: 0.2, duration: 320 });
    }, 40);
  }, [story.sparks, brainstormEdges, onMoveSparks, fitView]);

  function handleQuickCreate(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed) return;

    const count = story.sparks.length;
    const position = getFallbackPosition(count);
    const id = onAddSpark({
      title: trimmed,
      body: "",
      category: quickCategory,
      characterIds: [],
      position,
    });
    setQuickTitle("");
    setSelectedEdgeId(null);
    setSelectedSparkId(id);
  }

  function buildFormulateDraft(sparkIds: string[]) {
    const chosen = story.sparks.filter((s) => sparkIds.includes(s.id));
    if (chosen.length === 0) return;

    const primary = chosen[0]!;
    const hasTwist = chosen.some((s) => s.category === "twist");
    const mergedCharIds = Array.from(new Set(chosen.flatMap((s) => s.characterIds)));

    const relevantEdges = brainstormEdges.filter(
      (e) => sparkIds.includes(e.source) && sparkIds.includes(e.target),
    );

    const summaryText =
      chosen.length === 1
        ? (primary.body || primary.title).slice(0, 180)
        : chosen
            .map((s) => s.title)
            .slice(0, 3)
            .join(" -> ");

    const draftLines: string[] = [
      `Formulated from ${chosen.length} brainstorm ${chosen.length === 1 ? "idea" : "ideas"}:`,
      "",
      ...chosen.map(
        (s) =>
          `- [${SPARK_CATEGORY_META[s.category].label}] ${s.title}${s.body ? `: ${s.body}` : ""}`,
      ),
    ];

    if (relevantEdges.length > 0) {
      draftLines.push("", "Idea Connections:");
      for (const edge of relevantEdges) {
        const src = chosen.find((s) => s.id === edge.source);
        const dst = chosen.find((s) => s.id === edge.target);
        if (src && dst) {
          const edgeDesc = edge.label || BRAINSTORM_EDGE_META[edge.kind].label;
          draftLines.push(`- ${src.title} (${edgeDesc}) -> ${dst.title}`);
        }
      }
    }

    setPlotTitle(
      chosen.length === 1 ? primary.title : `${primary.title} (+${chosen.length - 1} ideas)`,
    );
    setPlotBeatType(hasTwist ? "twist" : "scene");
    setPlotAct("Act II");
    setPlotSummary(summaryText);
    setPlotContent(draftLines.join("\n"));
    setPlotCharIds(mergedCharIds);
  }

  function openFormulateModal(seedIds: string[]) {
    setFormulateSparkIds(seedIds);
    buildFormulateDraft(seedIds);
    setFormulateOpen(true);
  }

  function toggleFormulateSpark(sparkId: string) {
    setFormulateSparkIds((prev) => {
      const next = prev.includes(sparkId)
        ? prev.filter((id) => id !== sparkId)
        : [...prev, sparkId];
      if (next.length > 0) {
        buildFormulateDraft(next);
      }
      return next;
    });
  }

  function handleConfirmFormulate(event: React.FormEvent) {
    event.preventDefault();
    if (!plotTitle.trim() || formulateSparkIds.length === 0) return;
    onFormulatePlotPoint({
      title: plotTitle.trim(),
      beatType: plotBeatType,
      act: plotAct.trim() || "Act II",
      summary: plotSummary.trim(),
      content: plotContent.trim(),
      characterIds: plotCharIds,
      sourceSparkIds: formulateSparkIds,
    });
    setFormulateOpen(false);
    setSelectedSparkId(null);
  }

  function handleInspectorConnect(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedSpark || !connectTargetId) return;
    onAddBrainstormEdge(selectedSpark.id, connectTargetId, connectKind, connectLabel.trim());
    setConnectTargetId("");
    setConnectLabel("");
  }

  function toggleSparkCharacter(spark: IdeaSpark, characterId: string) {
    const exists = spark.characterIds.includes(characterId);
    const next = exists
      ? spark.characterIds.filter((id) => id !== characterId)
      : [...spark.characterIds, characterId];
    onUpdateSpark(spark.id, { characterIds: next });
  }

  const inspectorConnectedSparks = useMemo(() => {
    if (!selectedSpark) return [];
    const cluster = getConnectedClusterIds(selectedSpark.id, brainstormEdges);
    return story.sparks.filter((s) => cluster.includes(s.id));
  }, [selectedSpark, brainstormEdges, story.sparks]);

  const inspectorOutgoing = useMemo(() => {
    if (!selectedSpark) return [];
    return brainstormEdges
      .filter((e) => e.source === selectedSpark.id || e.target === selectedSpark.id)
      .map((edge) => {
        const otherId = edge.source === selectedSpark.id ? edge.target : edge.source;
        const other = story.sparks.find((s) => s.id === otherId);
        return other ? { edge, other, isOutgoing: edge.source === selectedSpark.id } : null;
      })
      .filter((item): item is { edge: BrainstormEdge; other: IdeaSpark; isOutgoing: boolean } =>
        Boolean(item),
      );
  }, [selectedSpark, brainstormEdges, story.sparks]);

  const connectableSparks = useMemo(() => {
    if (!selectedSpark) return [];
    return story.sparks.filter(
      (s) =>
        s.id !== selectedSpark.id &&
        !brainstormEdges.some(
          (e) =>
            (e.source === selectedSpark.id && e.target === s.id) ||
            (e.source === s.id && e.target === selectedSpark.id),
        ),
    );
  }, [selectedSpark, story.sparks, brainstormEdges]);

  const linkedPlotNode: PlotNode | null = useMemo(() => {
    if (!selectedSpark?.promotedNodeId) return null;
    return story.nodes.find((n) => n.id === selectedSpark.promotedNodeId) ?? null;
  }, [selectedSpark, story.nodes]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#090B10]">
      {/* Top Quick-Throw Idea Capture & Filter Bar */}
      <div className="shrink-0 border-b border-[#1E2638] bg-[#0D111A] px-3.5 sm:px-5 py-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={handleQuickCreate}
            className="flex flex-1 min-w-[240px] items-center gap-2"
          >
            <div className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 shrink-0">
              <Lightbulb className="h-4 w-4" />
              Throw Idea
            </div>
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Jot down an idea, scene hook, twist, or question — press Enter to drop onto board..."
              className="flex-1 min-w-[160px] rounded-xl border border-[#263149] bg-[#0B0F18] px-3.5 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
            <select
              aria-label="Idea category"
              value={quickCategory}
              onChange={(e) => setQuickCategory(e.target.value as SparkCategory)}
              className="rounded-xl border border-[#263149] bg-[#121725] px-2.5 py-2 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none shrink-0"
            >
              {(Object.keys(SPARK_CATEGORY_META) as SparkCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {SPARK_CATEGORY_META[cat].label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!quickTitle.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Idea
            </button>
          </form>

          {/* Canvas vs Cards View Switcher */}
          <div className="inline-flex items-center rounded-xl border border-[#263149] bg-[#111624] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("canvas")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "canvas"
                  ? "bg-indigo-500/25 text-indigo-100"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              Idea Canvas
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === "cards"
                  ? "bg-indigo-500/25 text-indigo-100"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Cards
            </button>
          </div>
        </div>

        {/* Compact Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setFilterCategory("all")}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium shrink-0 transition-colors ${
                filterCategory === "all"
                  ? "bg-indigo-500/20 text-indigo-200 border border-indigo-400/35"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              All ({story.sparks.length})
            </button>
            {(Object.keys(SPARK_CATEGORY_META) as SparkCategory[]).map((cat) => {
              const count = story.sparks.filter((s) => s.category === cat).length;
              if (count === 0 && filterCategory !== cat) return null;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategory(cat)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-medium shrink-0 transition-colors ${
                    filterCategory === cat
                      ? "bg-indigo-500/20 text-indigo-200 border border-indigo-400/35"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {SPARK_CATEGORY_META[cat].label} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden lg:inline text-[11px] text-slate-500">
              {brainstormEdges.length} {brainstormEdges.length === 1 ? "connection" : "connections"}{" "}
              — drag handles to link ideas
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={hidePromoted}
                onChange={(e) => setHidePromoted(e.target.checked)}
                className="rounded border-slate-600 bg-[#0B0F18] accent-indigo-500"
              />
              Hide formulated
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ideas..."
                className="w-40 sm:w-48 rounded-lg border border-[#242E44] bg-[#121724] pl-8 pr-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Body: Canvas/Cards + Optional Right Idea Inspector */}
      <div className="relative flex flex-1 min-h-0 w-full overflow-hidden">
        {viewMode === "canvas" ? (
          <div className="relative flex-1 h-full min-w-0">
            <ReactFlow
              nodes={rfNodes}
              edges={rfEdges}
              nodeTypes={nodeTypes}
              onNodesChange={handleNodesChange}
              onConnect={handleConnect}
              onNodeClick={(_event, node) => {
                setSelectedEdgeId(null);
                setSelectedSparkId(node.id);
              }}
              onEdgeClick={(_event, edge) => {
                setSelectedSparkId(null);
                setSelectedEdgeId(edge.id);
              }}
              onPaneClick={() => {
                setSelectedEdgeId(null);
                setSelectedSparkId(null);
              }}
              fitView
              fitViewOptions={{ padding: 0.24 }}
              minZoom={0.25}
              maxZoom={1.75}
              defaultEdgeOptions={{ type: "smoothstep" }}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#1E273B" />
              <Controls position="bottom-left" showInteractive={false} />
            </ReactFlow>

            {/* Fresh-Start Empty Canvas Guidance */}
            {story.sparks.length === 0 && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
                <div className="pointer-events-auto max-w-lg rounded-2xl border border-[#242F47] bg-[#0E1320]/95 p-6 text-center shadow-2xl shadow-black/70 backdrop-blur space-y-4">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10">
                    <Lightbulb className="h-5 w-5 text-amber-300" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold text-slate-100">
                      Fresh Brainstorming Canvas
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-400">
                      Type any loose thought, scene image, twist, or &ldquo;what if?&rdquo; in the{" "}
                      <strong className="text-slate-200">Throw Idea</strong> bar above and press
                      Enter. Drop as many ideas as you like, drag handles between nodes to connect
                      them, then click{" "}
                      <strong className="text-indigo-300">Formulate Plot Point</strong> to turn
                      connected ideas into beats on your Plot Flow.
                    </p>
                  </div>
                  {onOpenExampleStory && !story.isExample && (
                    <div className="pt-2 border-t border-[#1D2537]">
                      <button
                        type="button"
                        onClick={onOpenExampleStory}
                        className="text-xs font-medium text-amber-300/90 hover:text-amber-200 transition-colors"
                      >
                        Want to see a populated example? Open &ldquo;The Glass Meridian&rdquo; -&gt;
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Selected Edge Editor Pill */}
            {selectedEdge && (
              <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 max-w-[calc(100vw-24px)] rounded-xl border border-indigo-500/40 bg-[#111726]/95 px-3 py-2 shadow-2xl backdrop-blur">
                <select
                  aria-label="Brainstorm link type"
                  value={selectedEdge.kind}
                  onChange={(e) =>
                    onUpdateBrainstormEdge(selectedEdge.id, {
                      kind: e.target.value as BrainstormEdgeKind,
                    })
                  }
                  className="rounded-lg border border-[#273147] bg-[#0B0F18] px-2 py-1 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
                >
                  {(Object.keys(BRAINSTORM_EDGE_META) as BrainstormEdgeKind[]).map((kind) => (
                    <option key={kind} value={kind}>
                      {BRAINSTORM_EDGE_META[kind].label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={selectedEdge.label}
                  onChange={(e) =>
                    onUpdateBrainstormEdge(selectedEdge.id, { label: e.target.value })
                  }
                  placeholder="How do these connect?"
                  className="w-40 sm:w-52 rounded-lg border border-[#273147] bg-[#0B0F18] px-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
                <InlineConfirm
                  compact
                  title="Delete connection"
                  confirmLabel="Remove"
                  onConfirm={() => {
                    onDeleteBrainstormEdge(selectedEdge.id);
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
            <div className="pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 rounded-2xl border border-[#263149] bg-[#101624]/95 px-2 py-1.5 shadow-2xl shadow-black/60 backdrop-blur">
              <button
                type="button"
                onClick={handleAutoLayout}
                className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1A2236] hover:text-white transition-colors"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cluster Layout
              </button>
              <button
                type="button"
                onClick={() => void fitView({ padding: 0.24, duration: 300 })}
                className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#1A2236] hover:text-white transition-colors"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Fit
              </button>
              {selectedSpark && (
                <>
                  <div className="h-4 w-px bg-[#242E44] mx-0.5" />
                  <button
                    type="button"
                    onClick={() => openFormulateModal(inspectorConnectedSparks.map((s) => s.id))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Formulate Plot Point ({inspectorConnectedSparks.length})
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          /* Cards Grid View */
          <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-5">
            <div className="mx-auto max-w-6xl">
              {visibleSparks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#242E44] p-10 text-center text-sm text-slate-500">
                  No brainstorming ideas match. Throw out a raw thought above to start building your
                  web of ideas.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {visibleSparks.map((spark) => {
                    const catMeta = SPARK_CATEGORY_META[spark.category] ?? SPARK_CATEGORY_META.plot;
                    const linkedNodeExists = Boolean(
                      spark.promotedNodeId && existingNodeIds.has(spark.promotedNodeId),
                    );
                    const connCount = connectionCountBySpark.get(spark.id) ?? 0;
                    const clusterIds = getConnectedClusterIds(spark.id, brainstormEdges);

                    return (
                      <div
                        key={spark.id}
                        className={`flex flex-col justify-between rounded-2xl border bg-[#101522] p-4 space-y-3 transition-colors ${
                          selectedSparkId === spark.id
                            ? "border-indigo-400"
                            : "border-[#222B3F] hover:border-[#32405E]"
                        }`}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${catMeta.badgeClass}`}
                              >
                                {catMeta.label}
                              </span>
                              {connCount > 0 && (
                                <span className="inline-flex items-center gap-1 rounded bg-[#141B2B] px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                                  <Link2 className="h-3 w-3" />
                                  {connCount}
                                </span>
                              )}
                            </div>
                            <InlineConfirm
                              compact
                              title="Delete idea"
                              confirmLabel="Delete"
                              onConfirm={() => {
                                onDeleteSpark(spark.id);
                                if (selectedSparkId === spark.id) setSelectedSparkId(null);
                              }}
                            />
                          </div>

                          <input
                            type="text"
                            value={spark.title}
                            onChange={(e) => onUpdateSpark(spark.id, { title: e.target.value })}
                            className="w-full bg-transparent text-sm font-semibold text-slate-100 focus:outline-none focus:underline"
                          />

                          <textarea
                            rows={3}
                            value={spark.body}
                            onChange={(e) => onUpdateSpark(spark.id, { body: e.target.value })}
                            placeholder="Expand rough thoughts, imagery, or plot angles..."
                            className="w-full resize-none rounded-xl border border-[#1B2233] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-300 placeholder:text-slate-600 focus:border-indigo-400 focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1D2436]">
                          <button
                            type="button"
                            onClick={() => setSelectedSparkId(spark.id)}
                            className="text-xs font-medium text-slate-400 hover:text-indigo-300 transition-colors"
                          >
                            Connect / Tag
                          </button>

                          {linkedNodeExists && spark.promotedNodeId ? (
                            <button
                              type="button"
                              onClick={() => onJumpToNode(spark.promotedNodeId!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              In Plot Flow
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openFormulateModal(clusterIds)}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition-colors"
                            >
                              Formulate{clusterIds.length > 1 ? ` (${clusterIds.length})` : ""}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Right Idea Inspector Drawer */}
        {selectedSpark && (
          <aside className="fixed inset-0 z-40 flex h-[100dvh] w-full flex-col bg-[#0E121B] pb-safe lg:static lg:z-auto lg:h-full lg:w-[400px] lg:shrink-0 lg:border-l lg:border-[#1E2638] lg:pb-0">
            <div className="flex items-center justify-between gap-2 border-b border-[#1E2638] bg-[#0C1018] px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <Lightbulb className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="truncate text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Brainstorm Idea
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <InlineConfirm
                  compact
                  title="Delete idea"
                  confirmLabel="Delete"
                  onConfirm={() => {
                    onDeleteSpark(selectedSpark.id);
                    setSelectedSparkId(null);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setSelectedSparkId(null)}
                  aria-label="Close idea inspector"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Idea Title
                </label>
                <input
                  type="text"
                  value={selectedSpark.title}
                  onChange={(e) => onUpdateSpark(selectedSpark.id, { title: e.target.value })}
                  className="w-full rounded-xl border border-[#242E44] bg-[#131926] px-3 py-2 text-sm font-semibold text-slate-100 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Category
                </label>
                <div className="flex flex-wrap gap-1">
                  {(Object.keys(SPARK_CATEGORY_META) as SparkCategory[]).map((cat) => {
                    const meta = SPARK_CATEGORY_META[cat];
                    const active = selectedSpark.category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => onUpdateSpark(selectedSpark.id, { category: cat })}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? meta.badgeClass
                            : "border-[#232D42] bg-[#0B0F18] text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Brainstorm Notes
                </label>
                <textarea
                  rows={5}
                  value={selectedSpark.body}
                  onChange={(e) => onUpdateSpark(selectedSpark.id, { body: e.target.value })}
                  placeholder="Explore the raw idea freely — half-formed images, questions, twists, lines..."
                  className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2.5 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              {/* Character Tagging */}
              {story.characters.length > 0 && (
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Characters Involved
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {story.characters.map((char) => {
                      const active = selectedSpark.characterIds.includes(char.id);
                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() => toggleSparkCharacter(selectedSpark, char.id)}
                          style={
                            active
                              ? {
                                  borderColor: `${char.color}70`,
                                  backgroundColor: `${char.color}1C`,
                                }
                              : undefined
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full border pl-1 pr-2.5 py-1 text-xs font-medium transition-colors ${
                            active
                              ? "text-slate-100"
                              : "border-[#232D42] bg-[#0B0F18] text-slate-400 hover:text-slate-200"
                          }`}
                        >
                          <CharacterAvatar character={char} size="xs" />
                          {char.name.split(" ")[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Idea Connections */}
              <div className="rounded-xl border border-[#1E2638] bg-[#111623] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    <Link2 className="h-3.5 w-3.5 text-indigo-400" />
                    Connected Ideas ({inspectorOutgoing.length})
                  </span>
                </div>

                {inspectorOutgoing.length > 0 && (
                  <div className="space-y-1.5">
                    {inspectorOutgoing.map(({ edge, other, isOutgoing }) => (
                      <div
                        key={edge.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#242E44] bg-[#0B0F18] px-2.5 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedSparkId(other.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-xs font-medium text-slate-200 hover:text-indigo-300">
                            {isOutgoing ? "->" : "<-"} {other.title}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {edge.label || BRAINSTORM_EDGE_META[edge.kind].label}
                          </div>
                        </button>
                        <InlineConfirm
                          compact
                          title="Unlink idea"
                          confirmLabel="Unlink"
                          onConfirm={() => onDeleteBrainstormEdge(edge.id)}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {connectableSparks.length > 0 && (
                  <form
                    onSubmit={handleInspectorConnect}
                    className="space-y-2 pt-2 border-t border-[#1D2537]"
                  >
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={connectTargetId}
                        onChange={(e) => setConnectTargetId(e.target.value)}
                        className="rounded-lg border border-[#242E44] bg-[#0B0F18] px-2 py-1.5 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
                      >
                        <option value="">Link to idea...</option>
                        {connectableSparks.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                      <select
                        value={connectKind}
                        onChange={(e) => setConnectKind(e.target.value as BrainstormEdgeKind)}
                        className="rounded-lg border border-[#242E44] bg-[#0B0F18] px-2 py-1.5 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
                      >
                        {(Object.keys(BRAINSTORM_EDGE_META) as BrainstormEdgeKind[]).map((k) => (
                          <option key={k} value={k}>
                            {BRAINSTORM_EDGE_META[k].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={connectLabel}
                        onChange={(e) => setConnectLabel(e.target.value)}
                        placeholder="Optional link note..."
                        className="flex-1 min-w-0 rounded-lg border border-[#242E44] bg-[#0B0F18] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!connectTargetId}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 shrink-0"
                      >
                        Link
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Formulate into Plot Point CTA */}
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-indigo-200">
                  Ready to Turn This Into Story Structure?
                </div>
                {linkedPlotNode && (
                  <button
                    type="button"
                    onClick={() => onJumpToNode(linkedPlotNode.id)}
                    className="flex w-full items-center justify-between rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                  >
                    <span className="truncate">Linked Beat: {linkedPlotNode.title}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                )}
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => openFormulateModal(inspectorConnectedSparks.map((s) => s.id))}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {inspectorConnectedSparks.length > 1
                      ? `Formulate Plot Point from Cluster (${inspectorConnectedSparks.length} ideas)`
                      : "Formulate Plot Point from This Idea"}
                  </button>
                  {inspectorConnectedSparks.length > 1 && (
                    <button
                      type="button"
                      onClick={() => openFormulateModal([selectedSpark.id])}
                      className="rounded-lg border border-[#2A354E] bg-[#131926] px-3 py-1.5 text-[11px] font-medium text-slate-300 hover:border-indigo-400/50 hover:text-white transition-colors"
                    >
                      Or promote only this single idea
                    </button>
                  )}
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Shared Modal: Formulate Connected Ideas into a Plot Flow Beat (2-column, no awkward scrolling) */}
      <Modal
        open={formulateOpen}
        onClose={() => setFormulateOpen(false)}
        title="Formulate Plot Point"
        subtitle="Combine your connected brainstorming ideas into a structured beat on the Plot Flow canvas."
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setFormulateOpen(false)}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="formulate-plot-form"
              disabled={!plotTitle.trim() || formulateSparkIds.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors"
            >
              Create Plot Beat in Flow
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </>
        }
      >
        <form
          id="formulate-plot-form"
          onSubmit={handleConfirmFormulate}
          className="grid grid-cols-1 md:grid-cols-12 gap-5"
        >
          {/* Left: Contributing Ideas Picker */}
          <div className="md:col-span-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Included Ideas ({formulateSparkIds.length})
              </span>
              <span className="text-[10px] text-slate-500">Toggle to include/exclude</span>
            </div>
            <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
              {story.sparks.map((spark) => {
                const checked = formulateSparkIds.includes(spark.id);
                const catMeta = SPARK_CATEGORY_META[spark.category] ?? SPARK_CATEGORY_META.plot;
                return (
                  <label
                    key={spark.id}
                    className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                      checked
                        ? "border-indigo-400/55 bg-indigo-500/12"
                        : "border-[#1F283D] bg-[#0B0F18] hover:border-[#2E3B56]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFormulateSpark(spark.id)}
                      className="mt-0.5 rounded border-slate-600 bg-[#0B0F18] accent-indigo-500"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${catMeta.badgeClass}`}
                        >
                          {catMeta.label}
                        </span>
                        <span className="truncate text-xs font-semibold text-slate-100">
                          {spark.title}
                        </span>
                      </div>
                      {spark.body && (
                        <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">{spark.body}</p>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Right: Target Plot Beat Fields */}
          <div className="md:col-span-7 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Plot Beat Title
                </label>
                <input
                  type="text"
                  required
                  value={plotTitle}
                  onChange={(e) => setPlotTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs font-semibold text-slate-100 focus:border-indigo-400 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Beat Type
                </label>
                <select
                  value={plotBeatType}
                  onChange={(e) => setPlotBeatType(e.target.value as BeatType)}
                  className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-2.5 py-2 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
                >
                  {(Object.keys(BEAT_TYPE_META) as BeatType[]).map((bt) => (
                    <option key={bt} value={bt}>
                      {BEAT_TYPE_META[bt].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Act</label>
                <input
                  type="text"
                  value={plotAct}
                  onChange={(e) => setPlotAct(e.target.value)}
                  className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-2.5 py-2 font-mono text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Beat Summary
              </label>
              <input
                type="text"
                value={plotSummary}
                onChange={(e) => setPlotSummary(e.target.value)}
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Synthesized Scene Draft Seed
              </label>
              <textarea
                rows={7}
                value={plotContent}
                onChange={(e) => setPlotContent(e.target.value)}
                className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2.5 font-serif text-xs leading-relaxed text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            {story.characters.length > 0 && (
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Cast in This Beat
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {story.characters.map((char) => {
                    const active = plotCharIds.includes(char.id);
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() =>
                          setPlotCharIds((prev) =>
                            prev.includes(char.id)
                              ? prev.filter((id) => id !== char.id)
                              : [...prev, char.id],
                          )
                        }
                        style={
                          active
                            ? {
                                borderColor: `${char.color}70`,
                                backgroundColor: `${char.color}1C`,
                              }
                            : undefined
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full border pl-1 pr-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          active
                            ? "text-slate-100"
                            : "border-[#232D42] bg-[#0B0F18] text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <CharacterAvatar character={char} size="xs" />
                        {char.name.split(" ")[0]}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function BrainstormView(props: BrainstormViewProps) {
  return (
    <ReactFlowProvider>
      <BrainstormInner {...props} />
    </ReactFlowProvider>
  );
}
