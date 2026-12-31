"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  Feather,
  Link2,
  Plus,
  Scale,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { CharacterAvatar } from "@/components/codex/CharacterAvatar";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { BEAT_TYPE_META, EDGE_KIND_META, NODE_STATUS_META, VERDICT_META } from "@/lib/constants";
import { ENNEAGRAM_TYPES, formatEnneagramBadge, formatEnneagramName } from "@/lib/enneagram";
import { countWords } from "@/lib/graph";
import type {
  BeatType,
  CharacterCheckRecord,
  CharacterProfile,
  EdgeKind,
  NodeCharacterBeat,
  NodeStatus,
  PlotEdge,
  PlotNode,
} from "@/types/story";

interface NodeInspectorProps {
  node: PlotNode;
  allNodes: PlotNode[];
  edges: PlotEdge[];
  characters: CharacterProfile[];
  nodeChecks: CharacterCheckRecord[];
  onUpdateNode: (nodeId: string, patch: Partial<PlotNode>) => void;
  onDeleteNode: (nodeId: string) => void;
  onAddEdge: (source: string, target: string, kind?: EdgeKind, label?: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onSelectNode: (nodeId: string) => void;
  onClose: () => void;
  onLaunchCheck: (characterId: string, nodeId: string) => void;
  onJumpToCharacter: (characterId: string) => void;
}

type InspectorTab = "write" | "characters" | "checks";

export function NodeInspector({
  node,
  allNodes,
  edges,
  characters,
  nodeChecks,
  onUpdateNode,
  onDeleteNode,
  onAddEdge,
  onDeleteEdge,
  onSelectNode,
  onClose,
  onLaunchCheck,
  onJumpToCharacter,
}: NodeInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>("write");
  const [linkTargetId, setLinkTargetId] = useState("");
  const [linkKind, setLinkKind] = useState<EdgeKind>("sequence");
  const [linkLabel, setLinkLabel] = useState("");

  const incomingEdges = edges
    .filter((e) => e.target === node.id)
    .map((edge) => ({
      edge,
      other: allNodes.find((n) => n.id === edge.source),
    }))
    .filter((item): item is { edge: PlotEdge; other: PlotNode } => Boolean(item.other));

  const outgoingEdges = edges
    .filter((e) => e.source === node.id)
    .map((edge) => ({
      edge,
      other: allNodes.find((n) => n.id === edge.target),
    }))
    .filter((item): item is { edge: PlotEdge; other: PlotNode } => Boolean(item.other));

  const connectableNodes = allNodes.filter(
    (candidate) =>
      candidate.id !== node.id &&
      !edges.some((e) => e.source === node.id && e.target === candidate.id),
  );

  const taggedCharacters = node.characterIds
    .map((id) => characters.find((c) => c.id === id))
    .filter((c): c is CharacterProfile => Boolean(c));

  const wordCount = countWords(node.content);

  function toggleCharacter(characterId: string) {
    const exists = node.characterIds.includes(characterId);
    const nextIds = exists
      ? node.characterIds.filter((id) => id !== characterId)
      : [...node.characterIds, characterId];
    onUpdateNode(node.id, { characterIds: nextIds });
  }

  function updateCharacterBeat(characterId: string, patch: Partial<NodeCharacterBeat>) {
    const existing = node.characterBeats[characterId] ?? {
      characterId,
      stateEntering: "",
      arcShift: "",
      reactionCheckNote: "",
    };
    onUpdateNode(node.id, {
      characterBeats: {
        ...node.characterBeats,
        [characterId]: { ...existing, ...patch },
      },
    });
  }

  function handleConnectNext(event: React.FormEvent) {
    event.preventDefault();
    if (!linkTargetId) return;
    onAddEdge(node.id, linkTargetId, linkKind, linkLabel.trim());
    setLinkTargetId("");
    setLinkLabel("");
  }

  return (
    <aside className="fixed inset-0 z-40 flex h-[100dvh] w-full flex-col bg-[#0E121B] pb-safe lg:static lg:z-auto lg:h-full lg:w-[460px] lg:shrink-0 lg:border-l lg:border-[#1E2638] lg:pb-0">
      {/* Fixed Header */}
      <div className="border-b border-[#1E2638] px-3.5 sm:px-4 py-3 space-y-2.5 bg-[#0C1018]">
        {/* Mobile Back Row */}
        <div className="flex items-center justify-between gap-2 lg:hidden">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-[#242E44] bg-[#141A28] px-2.5 py-1.5 text-xs font-semibold text-slate-200 active:bg-[#1B2336]"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Flow
          </button>
          <span className="font-mono text-xs text-slate-400">
            {wordCount} {wordCount === 1 ? "word" : "words"}
          </span>
          <InlineConfirm
            compact
            title="Delete plot node"
            confirmLabel="Delete"
            onConfirm={() => onDeleteNode(node.id)}
          />
        </div>

        {/* Metadata Controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="grid grid-cols-3 lg:flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
            <select
              aria-label="Beat type"
              value={node.beatType}
              onChange={(e) => onUpdateNode(node.id, { beatType: e.target.value as BeatType })}
              className="rounded-lg border border-[#273147] bg-[#141A29] px-2 py-1.5 text-xs font-medium text-slate-200 focus:border-indigo-400 focus:outline-none min-w-0"
            >
              {(Object.keys(BEAT_TYPE_META) as BeatType[]).map((bt) => (
                <option key={bt} value={bt}>
                  {BEAT_TYPE_META[bt].label}
                </option>
              ))}
            </select>

            <input
              type="text"
              aria-label="Act or chapter label"
              value={node.act}
              onChange={(e) => onUpdateNode(node.id, { act: e.target.value })}
              placeholder="Act I"
              className="lg:w-20 rounded-lg border border-[#273147] bg-[#141A29] px-2 py-1.5 font-mono text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none min-w-0"
            />

            <select
              aria-label="Node drafting status"
              value={node.status}
              onChange={(e) => onUpdateNode(node.id, { status: e.target.value as NodeStatus })}
              className="rounded-lg border border-[#273147] bg-[#141A29] px-2 py-1.5 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none min-w-0"
            >
              {(Object.keys(NODE_STATUS_META) as NodeStatus[]).map((st) => (
                <option key={st} value={st}>
                  {NODE_STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden lg:flex items-center gap-1 shrink-0">
            <InlineConfirm
              compact
              title="Delete plot node"
              confirmLabel="Delete"
              onConfirm={() => onDeleteNode(node.id)}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close node editor"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#141A28] p-1 border border-[#1E2638]">
          <button
            type="button"
            onClick={() => setTab("write")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 lg:py-1.5 text-xs font-medium transition-colors ${
              tab === "write"
                ? "bg-indigo-500/20 text-indigo-200 border border-indigo-400/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Feather className="h-3.5 w-3.5" />
            Write
          </button>
          <button
            type="button"
            onClick={() => setTab("characters")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 lg:py-1.5 text-xs font-medium transition-colors ${
              tab === "characters"
                ? "bg-indigo-500/20 text-indigo-200 border border-indigo-400/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Cast ({taggedCharacters.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("checks")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 lg:py-1.5 text-xs font-medium transition-colors ${
              tab === "checks"
                ? "bg-indigo-500/20 text-indigo-200 border border-indigo-400/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            Checks ({nodeChecks.length})
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {tab === "write" && (
          <>
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                Plot Beat Title
              </label>
              <input
                type="text"
                value={node.title}
                onChange={(e) => onUpdateNode(node.id, { title: e.target.value })}
                placeholder="Give this plot point a vivid title..."
                className="w-full rounded-xl border border-[#242E44] bg-[#131926] px-3.5 py-2.5 text-base md:text-sm font-semibold text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1.5">
                Canvas Summary (shown on beat card)
              </label>
              <textarea
                rows={2}
                value={node.summary}
                onChange={(e) => onUpdateNode(node.id, { summary: e.target.value })}
                placeholder="1-2 sentence beat summary..."
                className="w-full resize-none rounded-xl border border-[#242E44] bg-[#131926] px-3.5 py-2 text-base md:text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-col">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Story Ideas & Scene Draft
                </label>
                <span className="hidden lg:inline font-mono text-[11px] text-slate-400">
                  {wordCount} {wordCount === 1 ? "word" : "words"}
                </span>
              </div>
              <textarea
                rows={14}
                value={node.content}
                onChange={(e) => onUpdateNode(node.id, { content: e.target.value })}
                placeholder="Write out the scene beats, sensory details, dialogue snippets, or 'what happens next' ideas right inside this node..."
                className="w-full min-h-[260px] rounded-xl border border-[#242E44] bg-[#0B0E16] px-4 py-3.5 font-serif text-[16px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            {/* Connected Flow & Mobile-Friendly Tap-to-Connect */}
            <div className="rounded-xl border border-[#1E2638] bg-[#111623] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <Link2 className="h-3.5 w-3.5 text-indigo-400" />
                  Flow Connections
                </p>
                <span className="text-[10px] text-slate-500">Tap to jump or link beats</span>
              </div>

              {incomingEdges.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-500">Leads in from:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {incomingEdges.map(({ edge, other }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => onSelectNode(other.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#263047] bg-[#171E2E] px-2.5 py-1.5 text-xs text-slate-200 hover:border-indigo-400/50 hover:text-indigo-200 transition-colors"
                      >
                        <ArrowLeft className="h-3 w-3 text-slate-400" />
                        <span className="max-w-[180px] truncate">{other.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {outgoingEdges.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] text-slate-500">Flows into:</span>
                  <div className="space-y-1.5">
                    {outgoingEdges.map(({ edge, other }) => (
                      <div
                        key={edge.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#263047] bg-[#171E2E] px-2.5 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectNode(other.id)}
                          className="inline-flex items-center gap-1.5 text-xs text-slate-200 hover:text-indigo-200 min-w-0 text-left"
                        >
                          <span className="truncate font-medium">{other.title}</span>
                          <span className="rounded bg-[#0C1018] px-1.5 py-0.5 text-[10px] text-slate-400 shrink-0">
                            {EDGE_KIND_META[edge.kind].label}
                          </span>
                          <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                        </button>
                        <InlineConfirm
                          compact
                          title="Remove connection"
                          confirmLabel="Unlink"
                          onConfirm={() => onDeleteEdge(edge.id)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {connectableNodes.length > 0 && (
                <form
                  onSubmit={handleConnectNext}
                  className="pt-2 border-t border-[#1D2537] space-y-2"
                >
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
                    Connect to Next Beat
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      aria-label="Select target beat"
                      value={linkTargetId}
                      onChange={(e) => setLinkTargetId(e.target.value)}
                      className="rounded-lg border border-[#242E44] bg-[#0B0F18] px-2.5 py-2 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
                    >
                      <option value="">Choose next plot beat...</option>
                      {connectableNodes.map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>
                          {candidate.title}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Select connection type"
                      value={linkKind}
                      onChange={(e) => setLinkKind(e.target.value as EdgeKind)}
                      className="rounded-lg border border-[#242E44] bg-[#0B0F18] px-2.5 py-2 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
                    >
                      {(Object.keys(EDGE_KIND_META) as EdgeKind[]).map((kind) => (
                        <option key={kind} value={kind}>
                          {EDGE_KIND_META[kind].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder="Optional label (e.g. Sparks confrontation)..."
                      className="flex-1 min-w-0 rounded-lg border border-[#242E44] bg-[#0B0F18] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!linkTargetId}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Link
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}

        {tab === "characters" && (
          <>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
                Characters in This Scene
              </p>
              {characters.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#273147] p-3 text-xs text-slate-400">
                  No characters in the Codex yet. Create characters in the Character Codex tab to
                  tag them here.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {characters.map((char) => {
                    const active = node.characterIds.includes(char.id);
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => toggleCharacter(char.id)}
                        style={
                          active
                            ? {
                                borderColor: `${char.color}70`,
                                backgroundColor: `${char.color}1C`,
                              }
                            : undefined
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? "text-slate-100"
                            : "border-[#242E44] bg-[#121724] text-slate-400 hover:border-slate-500 hover:text-slate-200"
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: char.color }}
                        />
                        {char.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {taggedCharacters.length > 0 && (
              <div className="space-y-3">
                {taggedCharacters.map((char) => {
                  const beat = node.characterBeats[char.id];
                  return (
                    <div
                      key={char.id}
                      className="rounded-xl border border-[#232D42] bg-[#121826] p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onJumpToCharacter(char.id)}
                          className="flex items-center gap-2.5 text-left group min-w-0"
                        >
                          <CharacterAvatar character={char} size="md" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-slate-100 group-hover:text-indigo-300 transition-colors">
                                {char.name}
                              </span>
                              {formatEnneagramName(char.enneagram) && (
                                <span
                                  title={formatEnneagramBadge(char.enneagram) ?? undefined}
                                  className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200 shrink-0"
                                >
                                  {formatEnneagramName(char.enneagram)}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 line-clamp-1">
                              {char.archetype || char.role}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onLaunchCheck(char.id, node.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/25 transition-colors shrink-0"
                        >
                          <Sparkles className="h-3 w-3" />
                          Test
                        </button>
                      </div>

                      {/* Codex Guardrail Snapshot right beside the scene */}
                      <div className="rounded-lg border border-[#1D2537] bg-[#0B0F18] p-2.5 space-y-1.5 text-xs md:text-[11px]">
                        <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          <BookOpen className="h-3 w-3 text-indigo-400" />
                          Codex Guardrails
                        </div>
                        {char.enneagram?.type && (
                          <p className="text-slate-300">
                            <span className="text-indigo-300/90">Blind spot: </span>
                            {ENNEAGRAM_TYPES[char.enneagram.type].blindSpot}
                          </p>
                        )}
                        {char.traits.length > 0 && (
                          <p className="text-slate-300">
                            <span className="text-slate-500">Traits: </span>
                            {char.traits.join(" · ")}
                          </p>
                        )}
                        {char.underPressure && (
                          <p className="text-slate-300">
                            <span className="text-slate-500">Under pressure: </span>
                            {char.underPressure}
                          </p>
                        )}
                        {char.linesNeverCrossed && (
                          <p className="text-rose-200/90">
                            <span className="text-rose-400/80">Won&apos;t cross: </span>
                            {char.linesNeverCrossed}
                          </p>
                        )}
                      </div>

                      {/* Scene-specific arc tracking */}
                      <div className="space-y-2.5">
                        <div>
                          <label className="block text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                            State Entering Scene
                          </label>
                          <input
                            type="text"
                            value={beat?.stateEntering ?? ""}
                            onChange={(e) =>
                              updateCharacterBeat(char.id, { stateEntering: e.target.value })
                            }
                            placeholder="Emotional state or hidden goal walking in..."
                            className="w-full rounded-lg border border-[#242E44] bg-[#0D121D] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                            Arc Shift in This Beat
                          </label>
                          <input
                            type="text"
                            value={beat?.arcShift ?? ""}
                            onChange={(e) =>
                              updateCharacterBeat(char.id, { arcShift: e.target.value })
                            }
                            placeholder="What changes for them by the end of this node?"
                            className="w-full rounded-lg border border-[#242E44] bg-[#0D121D] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === "checks" && (
          <div className="space-y-3">
            <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-indigo-200">
                Would your characters actually react this way here?
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Launch a Codex Consistency Check with this node&apos;s prose and upstream plot
                history automatically loaded.
              </p>
              {taggedCharacters.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {taggedCharacters.map((char) => (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => onLaunchCheck(char.id, node.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/35 bg-[#121827] px-3 py-2 text-xs font-medium text-slate-100 hover:border-indigo-300 transition-colors"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: char.color }}
                      />
                      Check {char.name.split(" ")[0]}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Tag at least one character in the Cast tab to run a scene-linked check.
                </p>
              )}
            </div>

            {nodeChecks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#263047] p-5 text-center text-xs text-slate-400">
                No saved character checks for this beat yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {nodeChecks.map((check) => {
                  const char = characters.find((c) => c.id === check.characterId);
                  const verdictMeta = VERDICT_META[check.verdict];
                  return (
                    <div
                      key={check.id}
                      className="rounded-xl border border-[#222B3F] bg-[#121724] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: char?.color ?? "#94A3B8" }}
                          />
                          {char?.name ?? "Character"}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${verdictMeta.badgeClass}`}
                        >
                          {verdictMeta.label}
                        </span>
                      </div>
                      <p className="text-xs italic text-slate-300">
                        &ldquo;{check.scenario}&rdquo;
                      </p>
                      <p className="text-xs text-slate-400 leading-relaxed">{check.summary}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
