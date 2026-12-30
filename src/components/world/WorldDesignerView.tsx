"use client";

import { useState } from "react";
import {
  ArrowRight,
  Ban,
  BookOpen,
  Clock,
  Globe,
  MapPin,
  Plus,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import {
  createEmptyWorld,
  WORLD_PRESETS,
  WORLD_PRESET_ORDER,
  WORLD_TECH_LABELS,
} from "@/lib/world";
import type {
  StoryProject,
  StoryWorld,
  WorldLocation,
  WorldSettingPreset,
  WorldTechLevel,
} from "@/types/story";

interface WorldDesignerViewProps {
  story: StoryProject;
  onUpdateWorld: (patch: Partial<StoryWorld>) => void;
  onJumpToCodex: () => void;
  onOpenExampleStory?: () => void;
}

const PLANET_SUGGESTIONS = [
  "Earth",
  "Earth (Post-Collapse)",
  "Off-World Colony",
  "Fictional Realm",
  "Orbital Station",
  "Generation Ship",
] as const;

export function WorldDesignerView({
  story,
  onUpdateWorld,
  onJumpToCodex,
  onOpenExampleStory,
}: WorldDesignerViewProps) {
  const world: StoryWorld = story.world ?? createEmptyWorld();
  const preset = WORLD_PRESETS[world.settingPreset] ?? WORLD_PRESETS.custom;

  const [newForbidden, setNewForbidden] = useState("");
  const [locName, setLocName] = useState("");
  const [locVibe, setLocVibe] = useState("");
  const [locSignificance, setLocSignificance] = useState("");

  function handleSelectPreset(nextPresetId: WorldSettingPreset) {
    const nextPreset = WORLD_PRESETS[nextPresetId];
    const prevPreset = WORLD_PRESETS[world.settingPreset];

    // Auto-fill fields that are empty OR still hold the previous preset's default text
    const shouldReplace = (current: string, oldDefault: string) =>
      !current.trim() || current.trim() === oldDefault.trim();

    onUpdateWorld({
      settingPreset: nextPresetId,
      planetOrRealm: shouldReplace(world.planetOrRealm, prevPreset.defaultPlanet)
        ? nextPreset.defaultPlanet
        : world.planetOrRealm,
      timePeriod: shouldReplace(world.timePeriod, prevPreset.defaultEra)
        ? nextPreset.defaultEra
        : world.timePeriod,
      techLevel:
        !world.techLevel || world.techLevel === prevPreset.defaultTech
          ? nextPreset.defaultTech
          : world.techLevel,
      climateAndAtmosphere: shouldReplace(world.climateAndAtmosphere, prevPreset.defaultAtmosphere)
        ? nextPreset.defaultAtmosphere
        : world.climateAndAtmosphere,
      societyAndCulture: shouldReplace(world.societyAndCulture, prevPreset.defaultSociety)
        ? nextPreset.defaultSociety
        : world.societyAndCulture,
    });
  }

  function handleApplyPresetDefaults() {
    onUpdateWorld({
      planetOrRealm: preset.defaultPlanet || world.planetOrRealm,
      timePeriod: preset.defaultEra || world.timePeriod,
      techLevel: preset.defaultTech || world.techLevel,
      climateAndAtmosphere: preset.defaultAtmosphere || world.climateAndAtmosphere,
      societyAndCulture: preset.defaultSociety || world.societyAndCulture,
    });
  }

  function handleAddForbidden(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = newForbidden.trim();
    if (!trimmed) return;
    if (!world.forbiddenElements.some((f) => f.toLowerCase() === trimmed.toLowerCase())) {
      onUpdateWorld({
        forbiddenElements: [...world.forbiddenElements, trimmed],
      });
    }
    setNewForbidden("");
  }

  function handleRemoveForbidden(term: string) {
    onUpdateWorld({
      forbiddenElements: world.forbiddenElements.filter((f) => f !== term),
    });
  }

  function handleAddLocation(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = locName.trim();
    if (!trimmed) return;
    const entry: WorldLocation = {
      id: `loc-${crypto.randomUUID().slice(0, 8)}`,
      name: trimmed,
      vibe: locVibe.trim(),
      significance: locSignificance.trim(),
    };
    onUpdateWorld({
      locations: [...world.locations, entry],
    });
    setLocName("");
    setLocVibe("");
    setLocSignificance("");
  }

  function handleRemoveLocation(id: string) {
    onUpdateWorld({
      locations: world.locations.filter((l) => l.id !== id),
    });
  }

  return (
    <div className="h-full w-full overflow-y-auto bg-[#090B10]">
      <div className="mx-auto max-w-6xl p-4 sm:p-6 space-y-5 pb-10">
        {/* Top Studio Banner */}
        <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-[240px]">
            <div className="flex flex-wrap items-center gap-2">
              <Globe className="h-4 w-4 text-emerald-400" />
              <h2 className="text-base font-bold text-slate-100">World Designer</h2>
              <span
                style={{
                  borderColor: `${preset.accent}55`,
                  backgroundColor: `${preset.accent}1A`,
                  color: preset.accent,
                }}
                className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
              >
                {preset.label}
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
              Define where and when your story lives. Your world automatically curates matching
              wardrobe, props, and lighting in the Character Look Studio—and flags anachronisms or
              clashing attire.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenExampleStory &&
              !story.isExample &&
              world.settingPreset === "custom" &&
              !world.name && (
                <button
                  type="button"
                  onClick={onOpenExampleStory}
                  className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition-colors"
                >
                  Peek at Example World
                </button>
              )}
            <button
              type="button"
              onClick={onJumpToCodex}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Develop Characters in This World
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Step 1: Setting Archetype Picker */}
        <section className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-emerald-500/20 font-mono text-[11px] font-bold text-emerald-300">
                1
              </span>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                World Setting Archetype
              </h3>
            </div>
            {world.settingPreset !== "custom" && (
              <button
                type="button"
                onClick={handleApplyPresetDefaults}
                className="inline-flex items-center gap-1 rounded-lg border border-[#263149] bg-[#131926] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-emerald-400/50 hover:text-emerald-200 transition-colors"
              >
                <Sparkles className="h-3 w-3 text-emerald-400" />
                Reset Fields to {preset.shortLabel} Defaults
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {WORLD_PRESET_ORDER.map((presetId) => {
              const def = WORLD_PRESETS[presetId];
              const active = world.settingPreset === presetId;
              return (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => handleSelectPreset(presetId)}
                  style={
                    active
                      ? {
                          borderColor: `${def.accent}95`,
                          backgroundColor: `${def.accent}1A`,
                        }
                      : undefined
                  }
                  className={`rounded-xl border p-3 text-left transition-all ${
                    active
                      ? "text-white shadow-lg"
                      : "border-[#1F283D] bg-[#0B0F18] text-slate-300 hover:border-[#32405E] hover:bg-[#121826]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold leading-tight">{def.label}</span>
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: def.accent }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] leading-snug text-slate-400 line-clamp-2">
                    {def.tagline}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Where & When + Tech/Magic Level */}
        <section className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-sky-500/20 font-mono text-[11px] font-bold text-sky-300">
              2
            </span>
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <Clock className="h-3.5 w-3.5" />
              Where &amp; When
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                World, Region, or City Name
              </label>
              <input
                type="text"
                value={world.name}
                onChange={(e) => onUpdateWorld({ name: e.target.value })}
                placeholder="e.g. New Cinder, Oakhaven, Sector 9, Veridia..."
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Time Period / Era
              </label>
              <input
                type="text"
                value={world.timePeriod}
                onChange={(e) => onUpdateWorld({ timePeriod: e.target.value })}
                placeholder="e.g. 2094 — 40 years after the Collapse, 1898, Third Age..."
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-slate-400">Planet / Realm</label>
              <input
                type="text"
                value={world.planetOrRealm}
                onChange={(e) => onUpdateWorld({ planetOrRealm: e.target.value })}
                placeholder="e.g. Earth, Kepler-442b, The Sunken Expanse..."
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
              <div className="flex flex-wrap gap-1">
                {PLANET_SUGGESTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onUpdateWorld({ planetOrRealm: opt })}
                    className={`rounded-md border px-2 py-0.5 text-[10px] transition-colors ${
                      world.planetOrRealm === opt
                        ? "border-sky-400/60 bg-sky-500/20 text-sky-200"
                        : "border-[#20293D] bg-[#0B0F18] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Technology &amp; Magic Level
              </label>
              <select
                value={world.techLevel}
                onChange={(e) => onUpdateWorld({ techLevel: e.target.value as WorldTechLevel })}
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
              >
                {(Object.keys(WORLD_TECH_LABELS) as WorldTechLevel[]).map((level) => (
                  <option key={level || "none"} value={level}>
                    {WORLD_TECH_LABELS[level]}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[10px] text-slate-500">
                Used by the Character Look Studio &amp; AI portrait engine to keep outfits and props
                true to your world&apos;s capabilities.
              </p>
            </div>
          </div>
        </section>

        {/* Step 3: Atmosphere, Society, Rules & Forbidden Elements */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
          <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-indigo-500/20 font-mono text-[11px] font-bold text-indigo-300">
                3
              </span>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                Atmosphere &amp; Culture
              </h3>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Climate, Landscape &amp; Visual Atmosphere
              </label>
              <textarea
                rows={3}
                value={world.climateAndAtmosphere}
                onChange={(e) => onUpdateWorld({ climateAndAtmosphere: e.target.value })}
                placeholder="What does the air look, smell, and feel like? Dust storms, rain-slick alleys, salt mist..."
                className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Society, Power &amp; Daily Life
              </label>
              <textarea
                rows={3}
                value={world.societyAndCulture}
                onChange={(e) => onUpdateWorld({ societyAndCulture: e.target.value })}
                placeholder="Who holds power? How do people trade, survive, dress, or treat outsiders?"
                className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <ShieldAlert className="h-3.5 w-3.5" />
                World Rules &amp; Consistency Guardrails
              </h3>
              <span className="text-[10px] text-slate-500">Checked in Look Studio</span>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Hard Rules &amp; Constraints
              </label>
              <textarea
                rows={2}
                value={world.rulesAndConstraints}
                onChange={(e) => onUpdateWorld({ rulesAndConstraints: e.target.value })}
                placeholder="e.g. No working power grid; respirators required outdoors; magic drains body heat..."
                className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-300/90 mb-1.5">
                <Ban className="h-3 w-3" />
                Does Not Exist / Flag If Used on a Character
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {world.forbiddenElements.length === 0 ? (
                  <span className="text-[11px] text-slate-500">
                    Add custom forbidden terms (e.g. &ldquo;business suits&rdquo;,
                    &ldquo;smartphones&rdquo;, &ldquo;firearms&rdquo;) to trigger live conflict
                    warnings.
                  </span>
                ) : (
                  world.forbiddenElements.map((term) => (
                    <span
                      key={term}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-xs text-rose-200"
                    >
                      {term}
                      <button
                        type="button"
                        onClick={() => handleRemoveForbidden(term)}
                        aria-label={`Remove ${term}`}
                        className="text-rose-300/70 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
              <form onSubmit={handleAddForbidden} className="flex gap-1.5">
                <input
                  type="text"
                  value={newForbidden}
                  onChange={(e) => setNewForbidden(e.target.value)}
                  placeholder="Add forbidden item or style..."
                  className="flex-1 min-w-0 rounded-lg border border-[#242E44] bg-[#0B0F18] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newForbidden.trim()}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25 disabled:opacity-40 transition-colors shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Flag
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* Step 4: Curated Character Look Preview + Key Story Locations */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Curated Look Palette Preview */}
          <div className="lg:col-span-6 rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
                <Sparkles className="h-3.5 w-3.5" />
                Curated Character Options for {preset.shortLabel}
              </h3>
              <button
                type="button"
                onClick={onJumpToCodex}
                className="text-[11px] font-medium text-indigo-300 hover:text-indigo-200"
              >
                Use in Look Studio -&gt;
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              These world-authentic options automatically appear as one-click picks inside every
              character&apos;s Look Studio:
            </p>

            <div className="space-y-2.5 text-xs">
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Curated Wardrobe
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {preset.curatedWardrobe.slice(0, 4).map((item) => (
                    <span
                      key={item}
                      className="rounded-lg border border-[#232D42] bg-[#0B0F18] px-2.5 py-1 text-[11px] text-slate-300"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Curated Props &amp; Details
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {preset.curatedProps.slice(0, 4).map((item) => (
                    <span
                      key={item}
                      className="rounded-lg border border-[#232D42] bg-[#0B0F18] px-2.5 py-1 text-[11px] text-slate-300"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Key Locations / Landmarks */}
          <div className="lg:col-span-6 rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-emerald-400" />
              Key Locations &amp; Landmarks ({world.locations.length})
            </h3>

            {world.locations.length > 0 && (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {world.locations.map((loc) => (
                  <div
                    key={loc.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-semibold text-slate-100">{loc.name}</div>
                      {loc.vibe && <p className="text-[11px] text-slate-400">{loc.vibe}</p>}
                      {loc.significance && (
                        <p className="text-[11px] text-indigo-300/90">{loc.significance}</p>
                      )}
                    </div>
                    <InlineConfirm
                      compact
                      title="Delete location"
                      confirmLabel="Delete"
                      onConfirm={() => handleRemoveLocation(loc.id)}
                    />
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleAddLocation}
              className="rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3 space-y-2"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  placeholder="Location name (e.g. The Rust Market)..."
                  className="rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={locVibe}
                  onChange={(e) => setLocVibe(e.target.value)}
                  placeholder="Visual vibe / atmosphere..."
                  className="rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={locSignificance}
                  onChange={(e) => setLocSignificance(e.target.value)}
                  placeholder="Why does this place matter to the plot?"
                  className="flex-1 min-w-0 rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!locName.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 transition-colors shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
