"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { PenLine, ShieldAlert, Sparkles } from "lucide-react";
import { BEAT_TYPE_META, NODE_STATUS_META } from "@/lib/constants";
import { countWords } from "@/lib/graph";
import type { CharacterProfile, PlotNode } from "@/types/story";

export interface PlotBeatNodeData extends Record<string, unknown> {
  plotNode: PlotNode;
  characters: CharacterProfile[];
  spotlightCharacterId: string | null;
  checkIssueCount: number;
  isSelected: boolean;
}

export type PlotFlowNode = Node<PlotBeatNodeData, "plotBeat">;

function PlotBeatNodeComponent({ data }: NodeProps<PlotFlowNode>) {
  const { plotNode, characters, spotlightCharacterId, checkIssueCount, isSelected } = data;
  const beatMeta = BEAT_TYPE_META[plotNode.beatType];
  const statusMeta = NODE_STATUS_META[plotNode.status];

  const taggedCharacters = plotNode.characterIds
    .map((id) => characters.find((c) => c.id === id))
    .filter((c): c is CharacterProfile => Boolean(c));

  const spotlightChar = spotlightCharacterId
    ? (characters.find((c) => c.id === spotlightCharacterId) ?? null)
    : null;
  const inSpotlight = spotlightChar ? plotNode.characterIds.includes(spotlightChar.id) : true;
  const spotlightBeat = spotlightChar ? plotNode.characterBeats[spotlightChar.id] : undefined;

  const words = countWords(plotNode.content);

  const borderStyle =
    spotlightChar && inSpotlight
      ? {
          borderColor: spotlightChar.color,
          boxShadow: `0 0 0 1px ${spotlightChar.color}55, 0 12px 32px -8px ${spotlightChar.color}33`,
        }
      : isSelected
        ? {
            borderColor: "#818CF8",
            boxShadow: "0 0 0 1px rgba(129,140,248,0.45), 0 16px 36px -10px rgba(0,0,0,0.75)",
          }
        : undefined;

  return (
    <div
      style={borderStyle}
      className={`group relative w-[280px] rounded-xl border bg-[#121724] text-left transition-all duration-150 ${
        isSelected ? "border-indigo-400" : "border-[#232C40] hover:border-[#364463]"
      } ${!inSpotlight ? "opacity-25 saturate-50" : "opacity-100"}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-[#090B10] !bg-slate-400 group-hover:!bg-indigo-400 transition-colors"
      />

      {/* Top accent strip */}
      <div
        className="h-1 w-full rounded-t-[11px]"
        style={{
          backgroundColor: spotlightChar && inSpotlight ? spotlightChar.color : beatMeta.accent,
        }}
      />

      <div className="p-3.5 space-y-2.5">
        {/* Meta row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${beatMeta.bgClass} ${beatMeta.textClass} ${beatMeta.borderClass}`}
            >
              {beatMeta.label}
            </span>
            {plotNode.act && (
              <span className="truncate font-mono text-[10px] text-slate-400">{plotNode.act}</span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {checkIssueCount > 0 && (
              <span
                title={`${checkIssueCount} flagged character check${checkIssueCount === 1 ? "" : "s"}`}
                className="inline-flex items-center gap-0.5 text-[10px] font-medium text-amber-300"
              >
                <ShieldAlert className="h-3 w-3" />
                {checkIssueCount}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>
          </div>
        </div>

        {/* Title & summary */}
        <div>
          <h3 className="text-sm font-semibold leading-snug text-slate-100 line-clamp-2">
            {plotNode.title || "Untitled Plot Beat"}
          </h3>
          {plotNode.summary ? (
            <p className="mt-1 text-xs leading-relaxed text-slate-400 line-clamp-2">
              {plotNode.summary}
            </p>
          ) : (
            <p className="mt-1 text-xs italic text-slate-500">
              Click to write story ideas inside...
            </p>
          )}
        </div>

        {/* Spotlight arc shift callout */}
        {spotlightChar && inSpotlight && spotlightBeat?.arcShift && (
          <div
            className="rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug text-slate-200"
            style={{
              borderColor: `${spotlightChar.color}40`,
              backgroundColor: `${spotlightChar.color}12`,
            }}
          >
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider opacity-85">
              <Sparkles className="h-2.5 w-2.5" style={{ color: spotlightChar.color }} />
              <span style={{ color: spotlightChar.color }}>
                {spotlightChar.name.split(" ")[0]} Arc Shift
              </span>
            </div>
            <p className="mt-0.5 line-clamp-2">{spotlightBeat.arcShift}</p>
          </div>
        )}

        {/* Footer: character pills & word count */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#1D2436]">
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            {taggedCharacters.length === 0 ? (
              <span className="text-[10px] text-slate-500">No characters tagged</span>
            ) : (
              taggedCharacters.slice(0, 4).map((char) => (
                <span
                  key={char.id}
                  className="inline-flex items-center gap-1 rounded-full border border-[#263047] bg-[#0D111A] px-2 py-0.5 text-[10px] font-medium text-slate-200"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: char.color }}
                  />
                  <span className="max-w-[72px] truncate">{char.name.split(" ")[0]}</span>
                </span>
              ))
            )}
            {taggedCharacters.length > 4 && (
              <span className="text-[10px] text-slate-400">+{taggedCharacters.length - 4}</span>
            )}
          </div>

          <div className="inline-flex items-center gap-1 shrink-0 font-mono text-[10px] text-slate-400">
            <PenLine className="h-3 w-3 text-slate-500" />
            <span>{words}w</span>
          </div>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-[#090B10] !bg-slate-400 group-hover:!bg-indigo-400 transition-colors"
      />
    </div>
  );
}

export const PlotBeatNode = memo(PlotBeatNodeComponent);
