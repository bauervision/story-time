"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { CheckCircle2, Link2 } from "lucide-react";
import { CharacterAvatar } from "@/components/codex/CharacterAvatar";
import { SPARK_CATEGORY_META } from "@/lib/constants";
import type { CharacterProfile, IdeaSpark } from "@/types/story";

export interface BrainstormIdeaNodeData extends Record<string, unknown> {
  spark: IdeaSpark;
  characters: CharacterProfile[];
  connectionCount: number;
  inActiveCluster: boolean;
  dimmed: boolean;
  isSelected: boolean;
  hasPromotedNode: boolean;
}

export type BrainstormFlowNode = Node<BrainstormIdeaNodeData, "brainstormIdea">;

function BrainstormIdeaNodeComponent({ data }: NodeProps<BrainstormFlowNode>) {
  const {
    spark,
    characters,
    connectionCount,
    inActiveCluster,
    dimmed,
    isSelected,
    hasPromotedNode,
  } = data;

  const catMeta = SPARK_CATEGORY_META[spark.category] ?? SPARK_CATEGORY_META.plot;
  const taggedCharacters = spark.characterIds
    .map((id) => characters.find((c) => c.id === id))
    .filter((c): c is CharacterProfile => Boolean(c));

  const borderStyle = isSelected
    ? {
        borderColor: "#818CF8",
        boxShadow: "0 0 0 1px rgba(129,140,248,0.5), 0 14px 32px -10px rgba(0,0,0,0.8)",
      }
    : inActiveCluster
      ? {
          borderColor: `${catMeta.accent}90`,
          boxShadow: `0 0 0 1px ${catMeta.accent}35`,
        }
      : undefined;

  return (
    <div
      style={borderStyle}
      className={`group relative w-[256px] rounded-xl border bg-[#121724] text-left transition-all duration-150 ${
        isSelected ? "border-indigo-400" : "border-[#232C40] hover:border-[#374666]"
      } ${dimmed ? "opacity-30 saturate-50" : "opacity-100"}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-[#090B10] !bg-slate-400 group-hover:!bg-amber-400 transition-colors"
      />

      <div className="h-1 w-full rounded-t-[11px]" style={{ backgroundColor: catMeta.accent }} />

      <div className="p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${catMeta.badgeClass}`}
          >
            {catMeta.label}
          </span>
          <div className="flex items-center gap-1.5">
            {connectionCount > 0 && (
              <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-slate-400">
                <Link2 className="h-2.5 w-2.5 text-indigo-400" />
                {connectionCount}
              </span>
            )}
            {hasPromotedNode && (
              <span
                title="Formulated into a Plot Flow beat"
                className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300"
              >
                <CheckCircle2 className="h-2.5 w-2.5" />
                Plot
              </span>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold leading-snug text-slate-100 line-clamp-2">
            {spark.title || "Untitled Idea"}
          </h3>
          {spark.body ? (
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400 line-clamp-3">
              {spark.body}
            </p>
          ) : (
            <p className="mt-1 text-[11px] italic text-slate-500">Click to expand or connect...</p>
          )}
        </div>

        {taggedCharacters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-[#1D2436]">
            {taggedCharacters.slice(0, 3).map((char) => (
              <span
                key={char.id}
                className="inline-flex items-center gap-1 rounded-full border border-[#263047] bg-[#0B0F18] pl-0.5 pr-2 py-0.5 text-[10px] text-slate-200"
              >
                <CharacterAvatar character={char} size="xs" />
                <span className="max-w-[68px] truncate">{char.name.split(" ")[0]}</span>
              </span>
            ))}
            {taggedCharacters.length > 3 && (
              <span className="text-[10px] text-slate-400">+{taggedCharacters.length - 3}</span>
            )}
          </div>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-[#090B10] !bg-slate-400 group-hover:!bg-amber-400 transition-colors"
      />
    </div>
  );
}

export const BrainstormIdeaNode = memo(BrainstormIdeaNodeComponent);
