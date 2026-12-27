"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Plus,
  Search,
} from "lucide-react";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { SPARK_CATEGORY_META } from "@/lib/constants";
import type { IdeaSpark, SparkCategory, StoryProject } from "@/types/story";

interface IdeaSparksViewProps {
  story: StoryProject;
  onAddSpark: (spark: Omit<IdeaSpark, "id" | "promotedNodeId" | "createdAt">) => void;
  onUpdateSpark: (sparkId: string, patch: Partial<IdeaSpark>) => void;
  onDeleteSpark: (sparkId: string) => void;
  onPromoteSpark: (spark: IdeaSpark) => void;
  onJumpToNode: (nodeId: string) => void;
}

export function IdeaSparksView({
  story,
  onAddSpark,
  onUpdateSpark,
  onDeleteSpark,
  onPromoteSpark,
  onJumpToNode,
}: IdeaSparksViewProps) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<SparkCategory>("plot");
  const [taggedCharIds, setTaggedCharIds] = useState<string[]>([]);
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [filterCategory, setFilterCategory] = useState<SparkCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [hidePromoted, setHidePromoted] = useState(false);

  function toggleTagChar(id: string) {
    setTaggedCharIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    onAddSpark({
      title: trimmedTitle,
      body: body.trim(),
      category,
      characterIds: taggedCharIds,
    });
    setTitle("");
    setBody("");
    setTaggedCharIds([]);
    setComposerExpanded(false);
  }

  const visibleSparks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return story.sparks.filter((spark) => {
      if (hidePromoted && spark.promotedNodeId) return false;
      if (filterCategory !== "all" && spark.category !== filterCategory) return false;
      if (q && !spark.title.toLowerCase().includes(q) && !spark.body.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [story.sparks, filterCategory, search, hidePromoted]);

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto md:overflow-hidden bg-[#090B10]">
      {/* Capture & Filter Header (scrolls naturally with list on mobile, pinned on desktop) */}
      <div className="border-b border-[#1E2638] bg-[#0D111A] px-3.5 sm:px-6 py-3.5 sm:py-4 space-y-3 sm:space-y-4">
        <form
          onSubmit={handleCreate}
          className="mx-auto max-w-6xl rounded-2xl border border-[#242E44] bg-[#121725] p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="hidden sm:inline-flex items-center gap-2 text-xs font-semibold text-amber-300 shrink-0">
              <Lightbulb className="h-4 w-4" />
              Capture Spark
            </div>
            <input
              type="text"
              value={title}
              onFocus={() => setComposerExpanded(true)}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Jot down a scene hook, line of dialogue, or twist..."
              className="flex-1 min-w-[180px] rounded-xl border border-[#263149] bg-[#0B0F18] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setComposerExpanded((prev) => !prev)}
              aria-label="Toggle spark details"
              className="md:hidden inline-flex items-center gap-1 rounded-xl border border-[#263149] bg-[#0B0F18] px-2.5 py-2 text-xs text-slate-300"
            >
              {composerExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            <button
              type="submit"
              disabled={!title.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors shrink-0"
            >
              <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span>Save</span>
            </button>
          </div>

          <div
            className={`${
              composerExpanded ? "grid" : "hidden md:grid"
            } grid-cols-1 lg:grid-cols-12 gap-3 items-start`}
          >
            <div className="lg:col-span-7">
              <textarea
                rows={2}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Expand the rough thought here (optional)..."
                className="w-full resize-none rounded-xl border border-[#222B3F] bg-[#0B0F18] px-3.5 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div className="lg:col-span-5 space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(SPARK_CATEGORY_META) as SparkCategory[]).map((cat) => {
                  const meta = SPARK_CATEGORY_META[cat];
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? meta.badgeClass
                          : "border-[#242E44] bg-[#0B0F18] text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              {story.characters.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-1">
                    Tag:
                  </span>
                  {story.characters.map((char) => {
                    const active = taggedCharIds.includes(char.id);
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => toggleTagChar(char.id)}
                        style={
                          active
                            ? {
                                borderColor: `${char.color}70`,
                                backgroundColor: `${char.color}1C`,
                              }
                            : undefined
                        }
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? "text-slate-100"
                            : "border-[#232D42] bg-[#0B0F18] text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: char.color }}
                        />
                        {char.name.split(" ")[0]}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </form>

        {/* Filter Row */}
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setFilterCategory("all")}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium shrink-0 transition-colors ${
                filterCategory === "all"
                  ? "bg-indigo-500/20 text-indigo-200 border border-indigo-400/35"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              All ({story.sparks.length})
            </button>
            {(Object.keys(SPARK_CATEGORY_META) as SparkCategory[]).map((cat) => {
              const count = story.sparks.filter((s) => s.category === cat).length;
              const active = filterCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategory(cat)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium shrink-0 transition-colors ${
                    active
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
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={hidePromoted}
                onChange={(e) => setHidePromoted(e.target.checked)}
                className="rounded border-slate-600 bg-[#0B0F18] accent-indigo-500"
              />
              Hide promoted
            </label>
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search sparks..."
                className="w-full sm:w-52 rounded-lg border border-[#242E44] bg-[#121724] pl-8 pr-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Card Grid */}
      <div className="md:flex-1 md:overflow-y-auto px-3.5 sm:px-6 py-4 sm:py-5">
        <div className="mx-auto max-w-6xl">
          {visibleSparks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#242E44] p-10 text-center text-sm text-slate-500">
              No sparks match this filter. Capture loose plot ideas, lines, or twists above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
              {visibleSparks.map((spark) => {
                const catMeta = SPARK_CATEGORY_META[spark.category];
                const taggedChars = spark.characterIds
                  .map((id) => story.characters.find((c) => c.id === id))
                  .filter((c): c is NonNullable<typeof c> => Boolean(c));
                const linkedNodeExists =
                  spark.promotedNodeId && story.nodes.some((n) => n.id === spark.promotedNodeId);

                return (
                  <div
                    key={spark.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#222B3F] bg-[#101522] p-4 space-y-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${catMeta.badgeClass}`}
                        >
                          {catMeta.label}
                        </span>
                        <InlineConfirm
                          compact
                          title="Delete spark"
                          confirmLabel="Delete"
                          onConfirm={() => onDeleteSpark(spark.id)}
                        />
                      </div>

                      <input
                        type="text"
                        value={spark.title}
                        onChange={(e) => onUpdateSpark(spark.id, { title: e.target.value })}
                        className="w-full bg-transparent text-sm font-semibold text-slate-100 focus:outline-none focus:underline"
                      />

                      <textarea
                        rows={4}
                        value={spark.body}
                        onChange={(e) => onUpdateSpark(spark.id, { body: e.target.value })}
                        placeholder="Add rough notes or dialogue..."
                        className="w-full resize-none rounded-xl border border-[#1B2233] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-300 placeholder:text-slate-600 focus:border-indigo-400 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1D2436]">
                      <div className="flex flex-wrap gap-1 min-w-0">
                        {taggedChars.map((char) => (
                          <span
                            key={char.id}
                            className="inline-flex items-center gap-1 rounded-full border border-[#242E44] bg-[#0B0F18] px-2 py-0.5 text-[10px] text-slate-300"
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: char.color }}
                            />
                            {char.name.split(" ")[0]}
                          </span>
                        ))}
                      </div>

                      {linkedNodeExists && spark.promotedNodeId ? (
                        <button
                          type="button"
                          onClick={() => onJumpToNode(spark.promotedNodeId!)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 transition-colors shrink-0"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          In Flow
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPromoteSpark(spark)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition-colors shrink-0"
                        >
                          To Node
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
    </div>
  );
}
