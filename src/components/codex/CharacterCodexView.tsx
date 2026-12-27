"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  Link2,
  Plus,
  Quote,
  Search,
  ShieldAlert,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { BEAT_TYPE_META, CHARACTER_COLORS, CHARACTER_ROLE_LABELS } from "@/lib/constants";
import { orderNodesTopologically } from "@/lib/graph";
import type {
  CharacterProfile,
  CharacterRelationship,
  CharacterRole,
  StoryProject,
} from "@/types/story";

interface CharacterCodexViewProps {
  story: StoryProject;
  selectedCharacterId: string | null;
  onSelectCharacter: (characterId: string | null) => void;
  onAddCharacter: () => string;
  onUpdateCharacter: (characterId: string, patch: Partial<CharacterProfile>) => void;
  onDeleteCharacter: (characterId: string) => void;
  onLaunchCheck: (characterId: string, nodeId?: string) => void;
  onJumpToNode: (nodeId: string) => void;
}

export function CharacterCodexView({
  story,
  selectedCharacterId,
  onSelectCharacter,
  onAddCharacter,
  onUpdateCharacter,
  onDeleteCharacter,
  onLaunchCheck,
  onJumpToNode,
}: CharacterCodexViewProps) {
  const [search, setSearch] = useState("");
  const [newTrait, setNewTrait] = useState("");
  const [relTargetId, setRelTargetId] = useState("");
  const [relLabel, setRelLabel] = useState("");
  const [relDynamic, setRelDynamic] = useState("");
  const [mobileShowDetail, setMobileShowDetail] = useState(Boolean(selectedCharacterId));

  useEffect(() => {
    if (selectedCharacterId) {
      setMobileShowDetail(true);
    }
  }, [selectedCharacterId]);

  const filteredCharacters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return story.characters;
    return story.characters.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.archetype.toLowerCase().includes(q) ||
        c.traits.some((t) => t.toLowerCase().includes(q)),
    );
  }, [story.characters, search]);

  const activeCharacter = useMemo(
    () =>
      story.characters.find((c) => c.id === selectedCharacterId) ??
      filteredCharacters[0] ??
      story.characters[0] ??
      null,
    [story.characters, filteredCharacters, selectedCharacterId],
  );

  const orderedNodes = useMemo(
    () => orderNodesTopologically(story.nodes, story.edges),
    [story.nodes, story.edges],
  );

  const characterAppearances = useMemo(() => {
    if (!activeCharacter) return [];
    return orderedNodes.filter((n) => n.characterIds.includes(activeCharacter.id));
  }, [orderedNodes, activeCharacter]);

  const otherCharacters = useMemo(() => {
    if (!activeCharacter) return [];
    return story.characters.filter((c) => c.id !== activeCharacter.id);
  }, [story.characters, activeCharacter]);

  function addTrait(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCharacter) return;
    const trimmed = newTrait.trim();
    if (!trimmed) return;
    if (!activeCharacter.traits.includes(trimmed)) {
      onUpdateCharacter(activeCharacter.id, {
        traits: [...activeCharacter.traits, trimmed],
      });
    }
    setNewTrait("");
  }

  function removeTrait(trait: string) {
    if (!activeCharacter) return;
    onUpdateCharacter(activeCharacter.id, {
      traits: activeCharacter.traits.filter((t) => t !== trait),
    });
  }

  function addRelationship(event: React.FormEvent) {
    event.preventDefault();
    if (!activeCharacter || !relTargetId || !relLabel.trim()) return;
    const entry: CharacterRelationship = {
      id: `rel-${crypto.randomUUID().slice(0, 8)}`,
      targetCharacterId: relTargetId,
      label: relLabel.trim(),
      dynamic: relDynamic.trim(),
    };
    onUpdateCharacter(activeCharacter.id, {
      relationships: [...activeCharacter.relationships, entry],
    });
    setRelTargetId("");
    setRelLabel("");
    setRelDynamic("");
  }

  function removeRelationship(relId: string) {
    if (!activeCharacter) return;
    onUpdateCharacter(activeCharacter.id, {
      relationships: activeCharacter.relationships.filter((r) => r.id !== relId),
    });
  }

  function handleSelectFromList(id: string) {
    onSelectCharacter(id);
    setMobileShowDetail(true);
  }

  function handleCreateCharacter() {
    const id = onAddCharacter();
    onSelectCharacter(id);
    setMobileShowDetail(true);
  }

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Left Character Roster (full-width on mobile when detail is closed; 290px split pane on lg+) */}
      <aside
        className={`${
          mobileShowDetail && activeCharacter ? "hidden lg:flex" : "flex"
        } h-full w-full lg:w-[290px] shrink-0 flex-col border-r border-[#1E2638] bg-[#0D111A]`}
      >
        <div className="border-b border-[#1E2638] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Character Codex ({story.characters.length})
            </h2>
            <button
              type="button"
              onClick={handleCreateCharacter}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5" />
              New
            </button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by name or trait..."
              className="w-full rounded-lg border border-[#232D42] bg-[#121724] pl-8 pr-2.5 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 lg:p-2.5 space-y-2 lg:space-y-1.5">
          {filteredCharacters.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#242E44] p-6 text-center text-xs text-slate-500">
              No characters match. Craft your first character to build the Story Codex.
            </div>
          ) : (
            filteredCharacters.map((char) => {
              const selected = activeCharacter?.id === char.id;
              const beatCount = story.nodes.filter((n) => n.characterIds.includes(char.id)).length;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => handleSelectFromList(char.id)}
                  style={
                    selected
                      ? {
                          borderColor: `${char.color}70`,
                          backgroundColor: `${char.color}14`,
                        }
                      : undefined
                  }
                  className={`w-full rounded-xl border p-3.5 lg:p-3 text-left transition-colors active:scale-[0.99] ${
                    selected
                      ? "text-slate-100"
                      : "border-[#1D2537] bg-[#111623] text-slate-300 hover:border-[#2C3752] hover:bg-[#151C2D]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: char.color }}
                      />
                      <span className="truncate text-sm font-semibold">
                        {char.name || "Unnamed"}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] lg:text-[10px] text-slate-400 shrink-0">
                      {beatCount} {beatCount === 1 ? "beat" : "beats"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs lg:text-[11px] text-slate-400">
                    {char.archetype || CHARACTER_ROLE_LABELS[char.role]}
                  </p>
                  {char.traits.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {char.traits.slice(0, 3).map((t) => (
                        <span
                          key={t}
                          className="rounded bg-[#0A0E17] px-1.5 py-0.5 text-[10px] text-slate-400"
                        >
                          {t}
                        </span>
                      ))}
                      {char.traits.length > 3 && (
                        <span className="text-[10px] text-slate-500">
                          +{char.traits.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Character Sheet Editor */}
      <div
        className={`${
          !mobileShowDetail && activeCharacter ? "hidden lg:block" : "block"
        } flex-1 h-full overflow-y-auto bg-[#090B10]`}
      >
        {!activeCharacter ? (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <div className="max-w-md space-y-3">
              <h3 className="text-lg font-semibold text-slate-100">Craft Your Story Codex</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Define each character&apos;s psychology, pressures, voice, and red lines so every
                plot beat stays true to who they are.
              </p>
              <button
                type="button"
                onClick={handleCreateCharacter}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                <UserPlus className="h-4 w-4" />
                Create First Character
              </button>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-6xl p-4 sm:p-6 space-y-4 sm:space-y-5 pb-8">
            {/* Mobile Back Bar */}
            <div className="flex items-center justify-between lg:hidden">
              <button
                type="button"
                onClick={() => setMobileShowDetail(false)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#242E44] bg-[#121724] px-3 py-2 text-xs font-semibold text-slate-200 active:bg-[#1A2236]"
              >
                <ChevronLeft className="h-4 w-4" />
                All Characters
              </button>
              <button
                type="button"
                onClick={() => onLaunchCheck(activeCharacter.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/20 px-3 py-2 text-xs font-semibold text-indigo-200"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Test Reaction
              </button>
            </div>

            {/* Character Identity Header */}
            <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                  <span
                    className="h-4 w-4 rounded-full shrink-0 ring-4 ring-white/5"
                    style={{ backgroundColor: activeCharacter.color }}
                  />
                  <input
                    type="text"
                    value={activeCharacter.name}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { name: e.target.value })
                    }
                    placeholder="Character name..."
                    className="w-full bg-transparent text-xl font-bold text-slate-100 placeholder:text-slate-600 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Character role"
                    value={activeCharacter.role}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, {
                        role: e.target.value as CharacterRole,
                      })
                    }
                    className="rounded-lg border border-[#27324A] bg-[#161D2F] px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-indigo-400 focus:outline-none"
                  >
                    {(Object.keys(CHARACTER_ROLE_LABELS) as CharacterRole[]).map((role) => (
                      <option key={role} value={role}>
                        {CHARACTER_ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1.5 rounded-lg border border-[#242E44] bg-[#0B0F18] px-2.5 py-1.5">
                    {CHARACTER_COLORS.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={swatch.name}
                        aria-label={`Set accent color ${swatch.name}`}
                        onClick={() => onUpdateCharacter(activeCharacter.id, { color: swatch.hex })}
                        className={`h-4 w-4 rounded-full transition-transform ${
                          activeCharacter.color === swatch.hex
                            ? "scale-125 ring-2 ring-white/80"
                            : "opacity-70 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onLaunchCheck(activeCharacter.id)}
                    className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Test Character Reaction
                  </button>

                  <InlineConfirm
                    label="Delete"
                    confirmLabel="Delete Character"
                    onConfirm={() => {
                      const deletedId = activeCharacter.id;
                      onDeleteCharacter(deletedId);
                      onSelectCharacter(null);
                      setMobileShowDetail(false);
                    }}
                  />
                </div>
              </div>

              <input
                type="text"
                value={activeCharacter.archetype}
                onChange={(e) =>
                  onUpdateCharacter(activeCharacter.id, { archetype: e.target.value })
                }
                placeholder="One-line archetype or hook (e.g. Meticulous cartographer torn between loyalty and truth)..."
                className="w-full rounded-xl border border-[#1E263A] bg-[#0B0F18] px-3.5 py-2.5 text-sm text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            {/* 2-Column Core Psychology & Behavioral Rules */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
              {/* Column 1: Personality & Drives */}
              <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                  Personality & Core Drives
                </h3>

                {/* Trait Chips */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                    Defining Traits
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {activeCharacter.traits.map((trait) => (
                      <span
                        key={trait}
                        className="inline-flex items-center gap-1 rounded-full border border-[#2A354E] bg-[#161E30] px-2.5 py-1 text-xs text-slate-200"
                      >
                        {trait}
                        <button
                          type="button"
                          onClick={() => removeTrait(trait)}
                          aria-label={`Remove trait ${trait}`}
                          className="text-slate-500 hover:text-rose-300"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <form onSubmit={addTrait} className="flex gap-1.5">
                    <input
                      type="text"
                      value={newTrait}
                      onChange={(e) => setNewTrait(e.target.value)}
                      placeholder="Add trait (e.g. Guarded, Sardonic, Loyal)..."
                      className="flex-1 min-w-0 rounded-lg border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#2A354E] bg-[#161D2F] px-3 py-2 text-xs font-medium text-slate-200 hover:border-indigo-400 transition-colors shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </form>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Temperament & Default Demeanor
                  </label>
                  <textarea
                    rows={2}
                    value={activeCharacter.temperament}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { temperament: e.target.value })
                    }
                    placeholder="How do they carry themselves in ordinary moments?"
                    className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-emerald-300/90 mb-1">
                      Core Desire (What They Want)
                    </label>
                    <textarea
                      rows={3}
                      value={activeCharacter.coreDesire}
                      onChange={(e) =>
                        onUpdateCharacter(activeCharacter.id, { coreDesire: e.target.value })
                      }
                      placeholder="What drives their choices?"
                      className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-rose-300/90 mb-1">
                      Deep Fear / Wound
                    </label>
                    <textarea
                      rows={3}
                      value={activeCharacter.deepFear}
                      onChange={(e) =>
                        onUpdateCharacter(activeCharacter.id, { deepFear: e.target.value })
                      }
                      placeholder="What do they avoid at all costs?"
                      className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Moral Compass / Core Belief
                  </label>
                  <input
                    type="text"
                    value={activeCharacter.moralCompass}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { moralCompass: e.target.value })
                    }
                    placeholder="What rule do they justify their actions by?"
                    className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Column 2: Behavioral Codex Guardrails & Voice */}
              <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Codex Guardrails & Voice
                  </h3>
                  <span className="text-[11px] text-slate-500">Used by Character Check</span>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    How They React Under Pressure
                  </label>
                  <textarea
                    rows={3}
                    value={activeCharacter.underPressure}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { underPressure: e.target.value })
                    }
                    placeholder="When cornered, accused, or exhausted, do they freeze, deflect with humor, get hyper-formal, or lash out?"
                    className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-rose-300/90 mb-1">
                    Lines They Won&apos;t Cross / Hard Triggers
                  </label>
                  <textarea
                    rows={2}
                    value={activeCharacter.linesNeverCrossed}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { linesNeverCrossed: e.target.value })
                    }
                    placeholder="Actions that would break their identity unless a major arc shift happens first..."
                    className="w-full resize-none rounded-xl border border-rose-500/25 bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Voice, Cadence & Dialogue Tells
                  </label>
                  <textarea
                    rows={2}
                    value={activeCharacter.voiceNotes}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { voiceNotes: e.target.value })
                    }
                    placeholder="Sentence length, recurring metaphors, speech habits..."
                    className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 mb-1">
                    <Quote className="h-3 w-3 text-slate-500" />
                    Signature Line / Sample Dialogue
                  </label>
                  <input
                    type="text"
                    value={activeCharacter.sampleQuote}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { sampleQuote: e.target.value })
                    }
                    placeholder="A line that sounds unmistakably like them..."
                    className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3.5 py-2 font-serif italic text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* 3-Stage Character Arc Trajectory */}
            <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                Character Arc Trajectory
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    1. Starting State
                  </label>
                  <textarea
                    rows={2}
                    value={activeCharacter.arcStart}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { arcStart: e.target.value })
                    }
                    placeholder="Who are they when the story opens?"
                    className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    2. Midpoint / Turning Point
                  </label>
                  <textarea
                    rows={2}
                    value={activeCharacter.arcMidpoint}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { arcMidpoint: e.target.value })
                    }
                    placeholder="What forces their worldview to crack?"
                    className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    3. Resolution State
                  </label>
                  <textarea
                    rows={2}
                    value={activeCharacter.arcEnd}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { arcEnd: e.target.value })
                    }
                    placeholder="Who have they become (or failed to become) by the end?"
                    className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Bottom 2-Column: Relationships & Live Plot Appearances */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
              {/* Relationships */}
              <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3.5">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  <Link2 className="h-3.5 w-3.5 text-indigo-400" />
                  Relationships ({activeCharacter.relationships.length})
                </h3>

                {activeCharacter.relationships.length > 0 && (
                  <div className="space-y-2">
                    {activeCharacter.relationships.map((rel) => {
                      const target = story.characters.find((c) => c.id === rel.targetCharacterId);
                      return (
                        <div
                          key={rel.id}
                          className="flex items-start justify-between gap-2 rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: target?.color ?? "#94A3B8" }}
                              />
                              <span className="text-xs font-semibold text-slate-100">
                                {target?.name ?? "Unknown Character"}
                              </span>
                              <span className="rounded bg-[#171F30] px-1.5 py-0.5 text-[10px] text-indigo-300">
                                {rel.label}
                              </span>
                            </div>
                            {rel.dynamic && (
                              <p className="text-xs text-slate-400 pl-4">{rel.dynamic}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeRelationship(rel.id)}
                            aria-label="Remove relationship"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {otherCharacters.length > 0 ? (
                  <form
                    onSubmit={addRelationship}
                    className="rounded-xl border border-[#1E263A] bg-[#0C101A] p-3 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        value={relTargetId}
                        onChange={(e) => setRelTargetId(e.target.value)}
                        className="rounded-lg border border-[#242E44] bg-[#131926] px-2.5 py-2 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
                      >
                        <option value="">Link character...</option>
                        {otherCharacters.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={relLabel}
                        onChange={(e) => setRelLabel(e.target.value)}
                        placeholder="Role (e.g. Rival, Mentor)"
                        className="rounded-lg border border-[#242E44] bg-[#131926] px-2.5 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={relDynamic}
                        onChange={(e) => setRelDynamic(e.target.value)}
                        placeholder="Tension or emotional dynamic..."
                        className="flex-1 min-w-0 rounded-lg border border-[#242E44] bg-[#131926] px-2.5 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!relTargetId || !relLabel.trim()}
                        className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors shrink-0"
                      >
                        Link
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="text-xs text-slate-500">
                    Add another character to map relationships.
                  </p>
                )}
              </div>

              {/* Live Plot Flow Appearances */}
              <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Plot Flow Thread ({characterAppearances.length}{" "}
                  {characterAppearances.length === 1 ? "scene" : "scenes"})
                </h3>
                {characterAppearances.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#242E44] p-4 text-xs text-slate-500">
                    Not tagged in any plot nodes yet. Select a node in Plot Flow to add{" "}
                    {activeCharacter.name} to a scene.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {characterAppearances.map((node, index) => {
                      const beat = node.characterBeats[activeCharacter.id];
                      const beatMeta = BEAT_TYPE_META[node.beatType];
                      return (
                        <div
                          key={node.id}
                          className="rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-[10px] text-slate-500">
                                {String(index + 1).padStart(2, "0")}
                              </span>
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${beatMeta.bgClass} ${beatMeta.textClass} ${beatMeta.borderClass}`}
                              >
                                {beatMeta.label}
                              </span>
                              <span className="truncate text-xs font-semibold text-slate-100">
                                {node.title}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onJumpToNode(node.id)}
                              className="inline-flex items-center gap-0.5 text-xs font-medium text-indigo-300 hover:text-indigo-200 shrink-0"
                            >
                              Open
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {beat?.arcShift ? (
                            <p className="text-xs text-slate-300 pl-6">{beat.arcShift}</p>
                          ) : (
                            <p className="text-xs text-slate-500 pl-6 line-clamp-1">
                              {node.summary || "No arc shift note yet."}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Freeform Writer Notes */}
            <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Character Tells, Backstory & Miscellaneous Notes
              </label>
              <textarea
                rows={3}
                value={activeCharacter.notes}
                onChange={(e) => onUpdateCharacter(activeCharacter.id, { notes: e.target.value })}
                placeholder="Physical mannerisms, secrets, props they carry, research details..."
                className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3.5 py-2.5 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
