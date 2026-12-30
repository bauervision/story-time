"use client";

import { Brain, Compass, EyeOff, Flame, Sparkles, TrendingUp, Zap } from "lucide-react";
import {
  ENNEAGRAM_INSTINCT_META,
  ENNEAGRAM_NUMBERS,
  ENNEAGRAM_TYPES,
  formatEnneagramBadge,
} from "@/lib/enneagram";
import type {
  CharacterEnneagram,
  CharacterProfile,
  EnneagramInstinct,
  EnneagramNumber,
} from "@/types/story";

interface EnneagramPanelProps {
  character: CharacterProfile;
  onUpdateCharacter: (characterId: string, patch: Partial<CharacterProfile>) => void;
}

export function EnneagramPanel({ character, onUpdateCharacter }: EnneagramPanelProps) {
  const enneagram: CharacterEnneagram = character.enneagram ?? {
    type: null,
    wing: null,
    instinct: "",
    customNotes: "",
  };

  const selectedDef = enneagram.type ? ENNEAGRAM_TYPES[enneagram.type] : null;
  const badge = formatEnneagramBadge(enneagram);

  function updateEnneagram(patch: Partial<CharacterEnneagram>) {
    onUpdateCharacter(character.id, {
      enneagram: {
        ...enneagram,
        ...patch,
      },
    });
  }

  function handleSelectType(num: EnneagramNumber) {
    if (enneagram.type === num) {
      updateEnneagram({ type: null, wing: null });
      return;
    }
    const def = ENNEAGRAM_TYPES[num];
    const validWing = def.wings.some((w) => w.wing === enneagram.wing) ? enneagram.wing : null;
    updateEnneagram({ type: num, wing: validWing });
  }

  function handleSeedCodexFromEnneagram() {
    if (!selectedDef) return;
    const mergedTraits = Array.from(new Set([...character.traits, ...selectedDef.suggestedTraits]));
    onUpdateCharacter(character.id, {
      traits: mergedTraits,
      coreDesire: character.coreDesire.trim() ? character.coreDesire : selectedDef.coreMotivation,
      deepFear: character.deepFear.trim() ? character.deepFear : selectedDef.coreFear,
      underPressure: character.underPressure.trim()
        ? character.underPressure
        : `Under stress (moves toward Type ${selectedDef.underStress.target}): ${selectedDef.underStress.note}`,
    });
  }

  return (
    <section
      id="codex-enneagram"
      className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-indigo-500/20 font-mono text-[11px] font-bold text-indigo-300">
              2
            </span>
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
              <Brain className="h-3.5 w-3.5" />
              Personality — The Enneagram
            </h3>
            {badge && (
              <span
                style={
                  selectedDef
                    ? {
                        borderColor: `${selectedDef.accent}60`,
                        backgroundColor: `${selectedDef.accent}1A`,
                        color: selectedDef.accent,
                      }
                    : undefined
                }
                className="rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold"
              >
                {badge}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Map core motivations, fears, and blind spots across the nine interconnected types.
          </p>
        </div>

        {selectedDef && (
          <button
            type="button"
            onClick={handleSeedCodexFromEnneagram}
            title="Fills empty Core Desire, Deep Fear, Under Pressure fields and appends suggested traits"
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Seed Codex Drives
          </button>
        )}
      </div>

      {/* 9-Type Selector Grid */}
      <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
        {ENNEAGRAM_NUMBERS.map((num) => {
          const def = ENNEAGRAM_TYPES[num];
          const active = enneagram.type === num;
          return (
            <button
              key={num}
              type="button"
              onClick={() => handleSelectType(num)}
              style={
                active
                  ? {
                      borderColor: `${def.accent}95`,
                      backgroundColor: `${def.accent}1F`,
                    }
                  : undefined
              }
              className={`group flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-all ${
                active
                  ? "text-white shadow-lg"
                  : "border-[#1F283D] bg-[#0B0F18] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
              }`}
            >
              <span
                style={{ color: active ? def.accent : undefined }}
                className="font-mono text-base font-bold leading-none"
              >
                {num}
              </span>
              <span className="mt-1 truncate max-w-full text-[10px] font-medium leading-tight">
                {def.name.replace("The ", "")}
              </span>
            </button>
          );
        })}
      </div>

      {!selectedDef ? (
        <div className="rounded-xl border border-dashed border-[#242E44] bg-[#0B0F18]/60 px-4 py-3 text-xs text-slate-400">
          Select an Enneagram type (1–9) above to unlock their core motivation, deep fear, blind
          spot, wing, and stress/growth arrows.
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Active Type Summary + Wing + Instinct Controls */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 rounded-xl border border-[#1F293E] bg-[#0B0F18] p-3.5">
            <div className="xl:col-span-5 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  style={{ color: selectedDef.accent }}
                  className="text-sm font-bold tracking-tight"
                >
                  Type {selectedDef.number}: {selectedDef.name}
                </span>
                <span className="rounded-md border border-[#242E44] bg-[#131926] px-2 py-0.5 text-[10px] font-medium text-slate-300">
                  {selectedDef.centerLabel}
                </span>
              </div>
              <p className="text-xs text-slate-400">{selectedDef.subtitle}</p>
            </div>

            {/* Wing Picker */}
            <div className="xl:col-span-4 space-y-1.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Wing Influence
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {selectedDef.wings.map((w) => {
                  const active = enneagram.wing === w.wing;
                  return (
                    <button
                      key={w.wing}
                      type="button"
                      onClick={() => updateEnneagram({ wing: active ? null : w.wing })}
                      className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                        active
                          ? "border-indigo-400/60 bg-indigo-500/20 text-indigo-100"
                          : "border-[#222B3F] bg-[#111623] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
                      }`}
                    >
                      <div className="font-mono text-[11px] font-semibold">{w.label}</div>
                      <div className="text-[10px] text-slate-400 line-clamp-1">{w.flavor}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Instinctual Subtype */}
            <div className="xl:col-span-3 space-y-1.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Instinctual Subtype
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(["sp", "so", "sx"] as Array<Exclude<EnneagramInstinct, "">>).map((inst) => {
                  const meta = ENNEAGRAM_INSTINCT_META[inst];
                  const active = enneagram.instinct === inst;
                  return (
                    <button
                      key={inst}
                      type="button"
                      title={`${meta.label}: ${meta.summary}`}
                      onClick={() => updateEnneagram({ instinct: active ? "" : inst })}
                      className={`rounded-lg border px-2 py-2 text-center transition-colors ${
                        active
                          ? "border-indigo-400/60 bg-indigo-500/20 text-indigo-100"
                          : "border-[#222B3F] bg-[#111623] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
                      }`}
                    >
                      <div className="font-mono text-[11px] font-bold">{meta.code}</div>
                      <div className="text-[9px] text-slate-400 truncate">
                        {inst === "sp" ? "Self-Pres" : inst === "so" ? "Social" : "1-to-1"}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3-Column Psychology Core: Motivation, Fear, Blind Spot */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/15 p-3 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                <Flame className="h-3.5 w-3.5" />
                Core Motivation
              </div>
              <p className="text-xs leading-relaxed text-slate-200">{selectedDef.coreMotivation}</p>
            </div>
            <div className="rounded-xl border border-rose-500/20 bg-rose-950/15 p-3 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-300">
                <Compass className="h-3.5 w-3.5" />
                Core Fear
              </div>
              <p className="text-xs leading-relaxed text-slate-200">{selectedDef.coreFear}</p>
            </div>
            <div className="rounded-xl border border-amber-500/20 bg-amber-950/15 p-3 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                <EyeOff className="h-3.5 w-3.5" />
                Blind Spot
              </div>
              <p className="text-xs leading-relaxed text-slate-200">{selectedDef.blindSpot}</p>
            </div>
          </div>

          {/* Growth & Stress Arrows + Custom Story Nuance */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Growth Arrow -&gt; Type {selectedDef.inGrowth.target}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  {selectedDef.inGrowth.note}
                </p>
              </div>
              <div className="rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-300">
                  <Zap className="h-3.5 w-3.5" />
                  Stress Arrow -&gt; Type {selectedDef.underStress.target}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  {selectedDef.underStress.note}
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Story-Specific Personality Nuance / Blind Spot Trigger
              </label>
              <textarea
                rows={2}
                value={enneagram.customNotes}
                onChange={(e) => updateEnneagram({ customNotes: e.target.value })}
                placeholder={`How does Type ${selectedDef.number}'s blind spot show up in ${character.name || "this character"}'s choices?`}
                className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
