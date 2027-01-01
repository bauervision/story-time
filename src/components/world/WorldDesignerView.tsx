"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Ban,
  BookOpen,
  Check,
  Clock,
  Cloud,
  Globe,
  ImagePlus,
  Loader2,
  MapPin,
  Palette,
  Pin,
  Plus,
  Save,
  ShieldAlert,
  Shirt,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import type { ApiUsageEvent } from "@/lib/api-usage";
import { recordClientUsageEvent } from "@/lib/api-usage-client";
import { LOOK_ART_STYLE_META } from "@/lib/enneagram";
import { compressStyleReferenceDataUrl } from "@/lib/image-store";
import { MAX_ACCOUNT_STYLE_REFS } from "@/lib/storage";
import {
  createEmptyWorld,
  WORLD_PRESETS,
  WORLD_PRESET_ORDER,
  WORLD_TECH_LABELS,
} from "@/lib/world";
import type {
  AccountStyleReference,
  LookArtStyle,
  StoryProject,
  StoryWorld,
  WorldLocation,
  WorldSettingPreset,
  WorldTechLevel,
} from "@/types/story";

interface WorldDesignerViewProps {
  story: StoryProject;
  accountStyleRefs: AccountStyleReference[];
  isSignedIn: boolean;
  onUpdateWorld: (patch: Partial<StoryWorld>) => void;
  onSaveAccountStyleRef: (entry: AccountStyleReference) => void;
  onDeleteAccountStyleRef: (refId: string) => void;
  onApplyVisualStyleToAllCharacters?: (style: LookArtStyle) => void;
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
  accountStyleRefs,
  isSignedIn,
  onUpdateWorld,
  onSaveAccountStyleRef,
  onDeleteAccountStyleRef,
  onApplyVisualStyleToAllCharacters,
  onJumpToCodex,
  onOpenExampleStory,
}: WorldDesignerViewProps) {
  const world: StoryWorld = story.world ?? createEmptyWorld();
  const preset = WORLD_PRESETS[world.settingPreset] ?? WORLD_PRESETS.custom;
  const activeStyle: LookArtStyle = world.visualStyle ?? preset.recommendedArtStyle;
  const activeStyleMeta =
    LOOK_ART_STYLE_META[activeStyle] ?? LOOK_ART_STYLE_META.cinematic_portrait;

  const [stepOneTab, setStepOneTab] = useState<"archetype" | "style" | "fashion">("archetype");
  const [appliedAllNotice, setAppliedAllNotice] = useState(false);
  const [styleUploadError, setStyleUploadError] = useState<string | null>(null);
  const [uploadingStyleRef, setUploadingStyleRef] = useState(false);
  const [analyzingStyleRef, setAnalyzingStyleRef] = useState(false);
  const [recalibratingCastAnchor, setRecalibratingCastAnchor] = useState(false);
  const [styleTraits, setStyleTraits] = useState<string[]>([]);
  const [draftStyleName, setDraftStyleName] = useState(world.styleReferenceName ?? "");
  const [draftStyleNotes, setDraftStyleNotes] = useState(world.styleReferenceNotes ?? "");
  const [styleSavedNotice, setStyleSavedNotice] = useState(false);
  const styleUploadInputRef = useRef<HTMLInputElement>(null);

  // World Fashion & Wardrobe Direction state
  const [fashionUploadError, setFashionUploadError] = useState<string | null>(null);
  const [uploadingFashionRef, setUploadingFashionRef] = useState(false);
  const [analyzingFashionRef, setAnalyzingFashionRef] = useState(false);
  const [fashionTraits, setFashionTraits] = useState<string[]>([]);
  const [draftFashionName, setDraftFashionName] = useState(world.fashionReferenceName ?? "");
  const [draftFashionNotes, setDraftFashionNotes] = useState(world.fashionReferenceNotes ?? "");
  const [fashionSavedNotice, setFashionSavedNotice] = useState(false);
  const [newFashionWardrobe, setNewFashionWardrobe] = useState("");
  const [newFashionProp, setNewFashionProp] = useState("");
  const fashionUploadInputRef = useRef<HTMLInputElement>(null);

  const [newForbidden, setNewForbidden] = useState("");

  // Sync draft inputs whenever the active story or selected style/fashion reference changes
  useEffect(() => {
    setDraftStyleName(world.styleReferenceName ?? "");
    setDraftStyleNotes(world.styleReferenceNotes ?? "");
    setStyleTraits([]);
    setStyleSavedNotice(false);
  }, [story.id, world.styleReferenceId, world.styleReferenceName, world.styleReferenceNotes]);

  useEffect(() => {
    setDraftFashionName(world.fashionReferenceName ?? "");
    setDraftFashionNotes(world.fashionReferenceNotes ?? "");
    setFashionTraits([]);
    setFashionSavedNotice(false);
  }, [story.id, world.fashionReferenceName, world.fashionReferenceNotes]);

  const hasUnsavedStyleEdits =
    Boolean(world.styleReferenceDataUrl) &&
    (draftStyleName.trim() !== (world.styleReferenceName ?? "").trim() ||
      draftStyleNotes.trim() !== (world.styleReferenceNotes ?? "").trim());
  const hasFashionDirection = Boolean(
    world.fashionReferenceDataUrl || world.fashionReferenceNotes?.trim(),
  );
  const hasUnsavedFashionEdits =
    draftFashionName.trim() !== (world.fashionReferenceName ?? "").trim() ||
    draftFashionNotes.trim() !== (world.fashionReferenceNotes ?? "").trim();
  const [locName, setLocName] = useState("");
  const [locVibe, setLocVibe] = useState("");
  const [locSignificance, setLocSignificance] = useState("");

  const charactersWithDifferentStyle = story.characters.filter(
    (c) => (c.lookSpec?.artStyle ?? "cinematic_portrait") !== activeStyle,
  ).length;

  function handleSelectPreset(nextPresetId: WorldSettingPreset) {
    const nextPreset = WORLD_PRESETS[nextPresetId];
    const prevPreset = WORLD_PRESETS[world.settingPreset];

    // Auto-fill fields that are empty OR still hold the previous preset's default text
    const shouldReplace = (current: string, oldDefault: string) =>
      !current.trim() || current.trim() === oldDefault.trim();

    const shouldReplaceStyle =
      !world.visualStyle || world.visualStyle === prevPreset.recommendedArtStyle;

    onUpdateWorld({
      settingPreset: nextPresetId,
      visualStyle: shouldReplaceStyle ? nextPreset.recommendedArtStyle : world.visualStyle,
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

    // Automatically flow to Tab 2 (Visual Style) so the user can pick or confirm their world's visual style
    setStepOneTab("style");
    setAppliedAllNotice(false);
  }

  function handleSelectVisualStyle(style: LookArtStyle) {
    onUpdateWorld({ visualStyle: style });
    setAppliedAllNotice(false);
  }

  async function runAiStyleAnalysis(imageDataUrl: string, fallbackName: string, refId: string) {
    setAnalyzingStyleRef(true);
    setStyleUploadError(null);
    try {
      const response = await fetch("/api/world-style-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageDataUrl,
          storyTitle: story.title,
        }),
      });
      const rawText = await response.text();
      let payload: {
        analysis?: {
          suggestedName: string;
          styleDescription: string;
          keyTraits: string[];
        };
        error?: string;
        usageEvent?: ApiUsageEvent;
      } = {};
      try {
        payload = rawText ? (JSON.parse(rawText) as typeof payload) : {};
      } catch {
        setStyleUploadError(
          `Style analyzer returned HTTP ${response.status}. You can still type a style description manually and click Save Style.`,
        );
        return;
      }

      if (payload.usageEvent) {
        recordClientUsageEvent(payload.usageEvent);
      }

      if (!response.ok || !payload.analysis) {
        setStyleUploadError(
          payload.error ??
            "Could not auto-analyze style image. Write a style description manually and click Save Style.",
        );
        return;
      }

      const nextName = payload.analysis.suggestedName.trim() || fallbackName;
      const nextNotes = payload.analysis.styleDescription.trim();
      setStyleTraits(payload.analysis.keyTraits ?? []);
      setDraftStyleName(nextName);
      setDraftStyleNotes(nextNotes);

      // Persist immediately to the active world & account library so it's ready right away
      const existing = accountStyleRefs.find((r) => r.id === refId);
      const updatedEntry: AccountStyleReference = {
        id: refId,
        name: nextName,
        notes: nextNotes,
        imageDataUrl,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };
      onSaveAccountStyleRef(updatedEntry);
      onUpdateWorld({
        styleReferenceId: refId,
        styleReferenceName: nextName,
        styleReferenceNotes: nextNotes,
        styleReferenceDataUrl: imageDataUrl,
      });
      setStyleSavedNotice(true);
    } catch {
      setStyleUploadError(
        "Could not reach /api/world-style-analyze. You can still describe the style manually and click Save Style.",
      );
    } finally {
      setAnalyzingStyleRef(false);
    }
  }

  async function handleUploadStyleReferenceFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setStyleUploadError("Please select a PNG, JPEG, or WebP image.");
      return;
    }
    setStyleUploadError(null);
    setStyleSavedNotice(false);
    setStyleTraits([]);
    setUploadingStyleRef(true);
    try {
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read image file."));
        reader.readAsDataURL(file);
      });
      const compressed = await compressStyleReferenceDataUrl(rawDataUrl);
      const cleanName =
        file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[-_]+/g, " ")
          .trim()
          .slice(0, 48) || "Custom Style Reference";
      const entry: AccountStyleReference = {
        id: `sref-${crypto.randomUUID().slice(0, 8)}`,
        name: cleanName,
        notes: "",
        imageDataUrl: compressed,
        createdAt: new Date().toISOString(),
      };
      onSaveAccountStyleRef(entry);
      onUpdateWorld({
        styleReferenceId: entry.id,
        styleReferenceName: entry.name,
        styleReferenceNotes: "",
        styleReferenceDataUrl: entry.imageDataUrl,
      });
      setDraftStyleName(entry.name);
      setDraftStyleNotes("");
      setUploadingStyleRef(false);

      // Automatically analyze the uploaded artwork with Gemini Vision to extract editable Style DNA
      await runAiStyleAnalysis(compressed, cleanName, entry.id);
    } catch {
      setStyleUploadError("Could not process image file. Try a smaller PNG or JPEG.");
      setUploadingStyleRef(false);
    }
  }

  function handleApplySavedStyleRef(entry: AccountStyleReference) {
    setStyleUploadError(null);
    setStyleTraits([]);
    setDraftStyleName(entry.name);
    setDraftStyleNotes(entry.notes);
    setStyleSavedNotice(true);
    onUpdateWorld({
      styleReferenceId: entry.id,
      styleReferenceName: entry.name,
      styleReferenceNotes: entry.notes,
      styleReferenceDataUrl: entry.imageDataUrl,
    });
  }

  function handleDetachWorldStyleRef() {
    setStyleTraits([]);
    setStyleSavedNotice(false);
    onUpdateWorld({
      styleReferenceId: null,
      styleReferenceName: "",
      styleReferenceNotes: "",
      styleReferenceDataUrl: null,
    });
  }

  function handleSaveCustomStyleChanges(event?: React.FormEvent) {
    event?.preventDefault();
    if (!world.styleReferenceDataUrl) return;
    const nextName = draftStyleName.trim() || "Custom Style";
    const nextNotes = draftStyleNotes.trim();
    const refId = world.styleReferenceId || `sref-${crypto.randomUUID().slice(0, 8)}`;
    const existing = accountStyleRefs.find((r) => r.id === refId);
    onSaveAccountStyleRef({
      id: refId,
      name: nextName,
      notes: nextNotes,
      imageDataUrl: world.styleReferenceDataUrl,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    });
    onUpdateWorld({
      styleReferenceId: refId,
      styleReferenceName: nextName,
      styleReferenceNotes: nextNotes,
      styleReferenceDataUrl: world.styleReferenceDataUrl,
    });
    setStyleSavedNotice(true);
  }

  async function runAiFashionAnalysis(imageDataUrl: string, fallbackName: string) {
    setAnalyzingFashionRef(true);
    setFashionUploadError(null);
    try {
      const response = await fetch("/api/world-style-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageDataUrl,
          storyTitle: story.title,
          mode: "world_fashion",
        }),
      });
      const rawText = await response.text();
      let payload: {
        analysis?: {
          suggestedName: string;
          styleDescription: string;
          keyTraits: string[];
          curatedWardrobe?: string[];
          curatedProps?: string[];
        };
        error?: string;
        usageEvent?: ApiUsageEvent;
      } = {};
      try {
        payload = rawText ? (JSON.parse(rawText) as typeof payload) : {};
      } catch {
        setFashionUploadError(
          `Fashion analyzer returned HTTP ${response.status}. You can still describe the wardrobe ethos manually and click Save Fashion.`,
        );
        return;
      }

      if (payload.usageEvent) {
        recordClientUsageEvent(payload.usageEvent);
      }

      if (!response.ok || !payload.analysis) {
        setFashionUploadError(
          payload.error ??
            "Could not auto-analyze fashion image. Write a fashion description manually and click Save Fashion.",
        );
        return;
      }

      const nextName = payload.analysis.suggestedName.trim() || fallbackName;
      const nextNotes = payload.analysis.styleDescription.trim();
      const nextWardrobe = (payload.analysis.curatedWardrobe ?? [])
        .map((w) => w.trim())
        .filter(Boolean)
        .slice(0, 8);
      const nextProps = (payload.analysis.curatedProps ?? [])
        .map((p) => p.trim())
        .filter(Boolean)
        .slice(0, 8);

      setFashionTraits(payload.analysis.keyTraits ?? []);
      setDraftFashionName(nextName);
      setDraftFashionNotes(nextNotes);
      onUpdateWorld({
        fashionReferenceName: nextName,
        fashionReferenceNotes: nextNotes,
        fashionReferenceDataUrl: imageDataUrl,
        fashionCuratedWardrobe: nextWardrobe,
        fashionCuratedProps: nextProps,
      });
      setFashionSavedNotice(true);
    } catch {
      setFashionUploadError(
        "Could not reach /api/world-style-analyze. You can still write a fashion description manually and click Save Fashion.",
      );
    } finally {
      setAnalyzingFashionRef(false);
    }
  }

  async function handleUploadFashionReferenceFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setFashionUploadError("Please select a PNG, JPEG, or WebP image.");
      return;
    }
    setFashionUploadError(null);
    setFashionSavedNotice(false);
    setFashionTraits([]);
    setUploadingFashionRef(true);
    try {
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read image file."));
        reader.readAsDataURL(file);
      });
      const compressed = await compressStyleReferenceDataUrl(rawDataUrl);
      const cleanName =
        file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[-_]+/g, " ")
          .trim()
          .slice(0, 48) || "World Fashion Direction";
      onUpdateWorld({
        fashionReferenceName: cleanName,
        fashionReferenceDataUrl: compressed,
      });
      setDraftFashionName(cleanName);
      setUploadingFashionRef(false);
      await runAiFashionAnalysis(compressed, cleanName);
    } catch {
      setFashionUploadError("Could not process image file. Try a smaller PNG or JPEG.");
      setUploadingFashionRef(false);
    }
  }

  function handleSaveFashionChanges(event?: React.FormEvent) {
    event?.preventDefault();
    const cleanName = draftFashionName.trim() || (draftFashionNotes.trim() ? "World Couture" : "");
    const cleanNotes = draftFashionNotes.trim();
    onUpdateWorld({
      fashionReferenceName: cleanName,
      fashionReferenceNotes: cleanNotes,
    });
    setFashionSavedNotice(true);
  }

  function handleClearFashionDirection() {
    setFashionTraits([]);
    setDraftFashionName("");
    setDraftFashionNotes("");
    setFashionSavedNotice(false);
    setFashionUploadError(null);
    onUpdateWorld({
      fashionReferenceName: "",
      fashionReferenceNotes: "",
      fashionReferenceDataUrl: null,
      fashionCuratedWardrobe: [],
      fashionCuratedProps: [],
    });
  }

  function handleAddFashionWardrobeChip(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = newFashionWardrobe.trim();
    if (!cleaned) return;
    const existing = world.fashionCuratedWardrobe ?? [];
    if (!existing.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
      onUpdateWorld({ fashionCuratedWardrobe: [...existing, cleaned] });
    }
    setNewFashionWardrobe("");
  }

  function handleRemoveFashionWardrobeChip(target: string) {
    onUpdateWorld({
      fashionCuratedWardrobe: (world.fashionCuratedWardrobe ?? []).filter((w) => w !== target),
    });
  }

  function handleAddFashionPropChip(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = newFashionProp.trim();
    if (!cleaned) return;
    const existing = world.fashionCuratedProps ?? [];
    if (!existing.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
      onUpdateWorld({ fashionCuratedProps: [...existing, cleaned] });
    }
    setNewFashionProp("");
  }

  function handleRemoveFashionPropChip(target: string) {
    onUpdateWorld({
      fashionCuratedProps: (world.fashionCuratedProps ?? []).filter((p) => p !== target),
    });
  }

  async function handleRecalibrateCastAnchor() {
    if (!world.castStyleAnchorDataUrl || recalibratingCastAnchor) return;
    setRecalibratingCastAnchor(true);
    try {
      const response = await fetch("/api/world-style-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageDataUrl: world.castStyleAnchorDataUrl,
          storyTitle: story.title,
          mode: "cast_anchor",
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        analysis?: { styleDescription?: string };
        usageEvent?: ApiUsageEvent;
      };
      if (data.usageEvent) {
        recordClientUsageEvent(data.usageEvent);
      }
      if (response.ok && data.analysis?.styleDescription?.trim()) {
        onUpdateWorld({
          castStyleAnchorNotes: data.analysis.styleDescription.trim(),
        });
      }
    } finally {
      setRecalibratingCastAnchor(false);
    }
  }

  function handleApplyPresetDefaults() {
    onUpdateWorld({
      visualStyle: preset.recommendedArtStyle,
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
              <span
                style={{
                  borderColor: `${activeStyleMeta.accent}55`,
                  backgroundColor: `${activeStyleMeta.accent}18`,
                  color: activeStyleMeta.accent,
                }}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
              >
                <Palette className="h-3 w-3" />
                {activeStyleMeta.shortLabel}
              </span>
              {world.styleReferenceDataUrl && (
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/45 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200">
                  <ImagePlus className="h-3 w-3 text-indigo-300" />
                  {world.styleReferenceBlend === "blend"
                    ? `Blend: ${activeStyleMeta.shortLabel} + ${world.styleReferenceName || "Custom"}`
                    : `Ref: ${world.styleReferenceName || "Custom Style"}`}
                </span>
              )}
              {world.castStyleAnchorDataUrl && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  <Pin className="h-3 w-3 text-amber-300" />
                  Cast Anchor: {world.castStyleAnchorName || "Pinned"}
                </span>
              )}
              {hasFashionDirection && (
                <button
                  type="button"
                  onClick={() => setStepOneTab("fashion")}
                  className="inline-flex items-center gap-1 rounded-full border border-fuchsia-400/45 bg-fuchsia-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 transition-colors"
                >
                  <Shirt className="h-3 w-3 text-fuchsia-300" />
                  Fashion: {world.fashionReferenceName || "Custom Couture"}
                </button>
              )}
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

        {/* Step 1: Tabbed Setting Archetype -> Visual Style Picker */}
        <section className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              role="tablist"
              aria-label="World archetype and visual style"
              className="inline-flex items-center gap-1 rounded-xl border border-[#1E2638] bg-[#0B0F18] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={stepOneTab === "archetype"}
                onClick={() => setStepOneTab("archetype")}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  stepOneTab === "archetype"
                    ? "border border-emerald-400/45 bg-emerald-500/20 text-emerald-100"
                    : "border border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-500/25 font-mono text-[10px] font-bold text-emerald-300">
                  1
                </span>
                Setting Archetype
                <span className="hidden sm:inline rounded bg-[#090D16] px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                  {preset.shortLabel}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={stepOneTab === "style"}
                onClick={() => setStepOneTab("style")}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  stepOneTab === "style"
                    ? "border border-sky-400/45 bg-sky-500/20 text-sky-100"
                    : "border border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Palette className="h-3.5 w-3.5 text-sky-300" />
                Visual Style
                <span className="hidden sm:inline rounded bg-[#090D16] px-1.5 py-0.5 text-[10px] font-medium text-sky-200">
                  {activeStyleMeta.shortLabel}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={stepOneTab === "fashion"}
                onClick={() => setStepOneTab("fashion")}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  stepOneTab === "fashion"
                    ? "border border-fuchsia-400/45 bg-fuchsia-500/20 text-fuchsia-100"
                    : "border border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Shirt className="h-3.5 w-3.5 text-fuchsia-300" />
                Fashion &amp; Wardrobe
                {hasFashionDirection && (
                  <span className="hidden sm:inline rounded bg-[#090D16] px-1.5 py-0.5 text-[10px] font-medium text-fuchsia-200 max-w-[120px] truncate">
                    {world.fashionReferenceName || "Active"}
                  </span>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {stepOneTab === "style" &&
                onApplyVisualStyleToAllCharacters &&
                charactersWithDifferentStyle > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onApplyVisualStyleToAllCharacters(activeStyle);
                      setAppliedAllNotice(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors"
                  >
                    <Palette className="h-3 w-3" />
                    Apply {activeStyleMeta.shortLabel} to {charactersWithDifferentStyle} Existing{" "}
                    {charactersWithDifferentStyle === 1 ? "Character" : "Characters"}
                  </button>
                )}
              {appliedAllNotice && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  Synced to cast
                </span>
              )}
              {stepOneTab === "archetype" && world.settingPreset !== "custom" && (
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
          </div>

          {stepOneTab === "archetype" ? (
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
          ) : stepOneTab === "style" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    {world.styleReferenceDataUrl ? (
                      world.styleReferenceBlend === "blend" ? (
                        <>
                          <strong className="text-sky-200">Blending {activeStyleMeta.label}</strong>{" "}
                          +{" "}
                          <strong className="text-indigo-200">
                            &ldquo;{world.styleReferenceName || "Custom"}&rdquo;
                          </strong>{" "}
                          — click any preset below to change the base blend.
                        </>
                      ) : (
                        <>
                          <strong className="text-indigo-200">
                            Custom Style Reference (&ldquo;{world.styleReferenceName || "Custom"}
                            &rdquo;)
                          </strong>{" "}
                          overrides presets below (presets are ignored unless you switch to Blend).
                        </>
                      )
                    ) : (
                      <>
                        Choose a preset style for{" "}
                        <strong className="text-slate-100">{preset.label}</strong>, or upload your
                        own reference artwork below.
                      </>
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {world.styleReferenceDataUrl && (
                    <div
                      role="group"
                      aria-label="Custom style reference blend mode"
                      className="inline-flex items-center rounded-lg border border-[#242F47] bg-[#0B0F18] p-0.5 text-[10px] font-semibold"
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateWorld({ styleReferenceBlend: "override" })}
                        className={`rounded-md px-2 py-0.5 transition-colors ${
                          (world.styleReferenceBlend ?? "override") === "override"
                            ? "bg-indigo-500/30 text-indigo-100"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        Override Preset
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateWorld({ styleReferenceBlend: "blend" })}
                        className={`rounded-md px-2 py-0.5 transition-colors ${
                          world.styleReferenceBlend === "blend"
                            ? "bg-sky-500/30 text-sky-100"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        Blend with {activeStyleMeta.shortLabel}
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setStepOneTab("archetype")}
                    className="text-[11px] font-medium text-emerald-300 hover:text-emerald-200 transition-colors"
                  >
                    &lt;- Change Setting Archetype
                  </button>
                </div>
              </div>

              <div
                className={`grid grid-cols-2 sm:grid-cols-4 gap-2 transition-opacity ${
                  world.styleReferenceDataUrl && world.styleReferenceBlend !== "blend"
                    ? "opacity-45 hover:opacity-85"
                    : ""
                }`}
              >
                {(Object.keys(LOOK_ART_STYLE_META) as LookArtStyle[]).map((styleId) => {
                  const meta = LOOK_ART_STYLE_META[styleId];
                  const active = activeStyle === styleId;
                  const isRecommended = preset.recommendedArtStyle === styleId;
                  return (
                    <button
                      key={styleId}
                      type="button"
                      onClick={() => handleSelectVisualStyle(styleId)}
                      style={
                        active
                          ? {
                              borderColor: `${meta.accent}95`,
                              backgroundColor: `${meta.accent}1A`,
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
                        <span className="text-xs font-semibold leading-tight">{meta.label}</span>
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: meta.accent }}
                        />
                      </div>
                      <p className="mt-1 text-[10px] leading-snug text-slate-400 line-clamp-2">
                        {meta.tagline}
                      </p>
                      {isRecommended && (
                        <span className="mt-2 inline-block rounded bg-emerald-500/15 border border-emerald-400/35 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-emerald-300">
                          Fits {preset.shortLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Custom Style Reference Image Uploader + Per-Account Library */}
              <div className="rounded-xl border border-[#222C42] bg-[#0B0F18] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                        <ImagePlus className="h-3.5 w-3.5 text-indigo-400" />
                        Custom Style Reference Image
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#263149] bg-[#121827] px-2 py-0.5 text-[10px] text-slate-400">
                        <Cloud className="h-2.5 w-2.5 text-sky-400" />
                        {isSignedIn
                          ? "Synced to your Google account"
                          : "Saved to account library (syncs on Google Sign-In)"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Upload any artwork or film still — Gemini matches its rendering medium,
                      brushwork, shading, and color palette for characters in this world (without
                      copying the person in the image).
                    </p>
                  </div>

                  <div>
                    <input
                      ref={styleUploadInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void handleUploadStyleReferenceFile(file);
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingStyleRef}
                      onClick={() => styleUploadInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/45 bg-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/30 disabled:opacity-50 transition-colors"
                    >
                      <Upload className="h-3.5 w-3.5 text-indigo-300" />
                      {uploadingStyleRef ? "Compressing..." : "Upload Style Image"}
                    </button>
                  </div>
                </div>

                {styleUploadError && (
                  <p className="rounded-lg border border-rose-500/35 bg-rose-950/35 px-3 py-1.5 text-xs text-rose-200">
                    {styleUploadError}
                  </p>
                )}

                {/* Active World Style Reference Card with AI Style DNA Analysis + Explicit Save */}
                {world.styleReferenceDataUrl && (
                  <form
                    onSubmit={handleSaveCustomStyleChanges}
                    className="flex flex-col sm:flex-row items-start gap-3.5 rounded-xl border border-indigo-400/40 bg-indigo-500/10 p-3.5"
                  >
                    <div className="shrink-0 space-y-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={world.styleReferenceDataUrl}
                        alt={world.styleReferenceName || "World style reference"}
                        className="h-28 w-28 rounded-xl border border-indigo-400/45 object-cover bg-[#070A11]"
                      />
                      <button
                        type="button"
                        disabled={analyzingStyleRef}
                        onClick={() =>
                          void runAiStyleAnalysis(
                            world.styleReferenceDataUrl!,
                            draftStyleName || world.styleReferenceName || "Custom Style",
                            world.styleReferenceId || `sref-${crypto.randomUUID().slice(0, 8)}`,
                          )
                        }
                        className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-50 transition-colors"
                      >
                        {analyzingStyleRef ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Analyzing...
                          </>
                        ) : (
                          <>
                            <Wand2 className="h-3 w-3" />
                            {draftStyleNotes.trim() ? "Re-Analyze AI" : "Analyze Style"}
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex-1 min-w-0 w-full space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          aria-label="Custom style name"
                          value={draftStyleName}
                          onChange={(e) => {
                            setDraftStyleName(e.target.value);
                            setStyleSavedNotice(false);
                          }}
                          placeholder="Style name (e.g. East-Asian Gouache & Ink)..."
                          className="flex-1 min-w-[160px] rounded-lg border border-[#28344E] bg-[#0D121F] px-2.5 py-1.5 text-xs font-semibold text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleDetachWorldStyleRef}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#2A354E] bg-[#131928] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-rose-400/50 hover:text-rose-200 transition-colors"
                        >
                          <X className="h-3 w-3" />
                          Clear From World
                        </button>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[10px] font-semibold uppercase tracking-wider text-indigo-200/90">
                            AI Visual Style Breakdown (Editable — Sent to Character Renderer)
                          </label>
                          {analyzingStyleRef && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-sky-300">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Reading brushwork, palette &amp; medium...
                            </span>
                          )}
                        </div>
                        <textarea
                          rows={3}
                          value={draftStyleNotes}
                          onChange={(e) => {
                            setDraftStyleNotes(e.target.value);
                            setStyleSavedNotice(false);
                          }}
                          placeholder={
                            analyzingStyleRef
                              ? "Gemini is analyzing the artistic style of your reference image..."
                              : "Click 'Analyze Style' to let Gemini describe the brushwork, linework, shading, and palette—or write/tweak your own style rules here."
                          }
                          className="w-full resize-none rounded-lg border border-[#28344E] bg-[#0D121F] px-2.5 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                        />
                      </div>

                      {styleTraits.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {styleTraits.map((trait) => (
                            <span
                              key={trait}
                              className="rounded-md border border-indigo-400/30 bg-[#0D121F] px-2 py-0.5 text-[10px] text-indigo-200"
                            >
                              {trait}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px]">
                          {hasUnsavedStyleEdits ? (
                            <span className="text-amber-300 font-medium">
                              Unsaved style tweaks — click Save Style to apply to renders
                            </span>
                          ) : styleSavedNotice ? (
                            <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                              <Check className="h-3.5 w-3.5" />
                              Saved &amp; active on this world
                            </span>
                          ) : !draftStyleNotes.trim() ? (
                            <span className="text-amber-200/85">
                              Tip: Click <strong>Analyze Style</strong> so Gemini locks onto the
                              exact brushwork &amp; medium.
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-300/90">
                              <Check className="h-3.5 w-3.5" />
                              {world.styleReferenceBlend === "blend"
                                ? `Active style DNA — blending with ${activeStyleMeta.shortLabel} on fresh renders`
                                : "Active style DNA — overrides presets on fresh renders"}
                            </span>
                          )}
                        </span>

                        <button
                          type="submit"
                          disabled={analyzingStyleRef}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            hasUnsavedStyleEdits
                              ? "bg-indigo-600 text-white hover:bg-indigo-500 shadow-md shadow-indigo-950/50"
                              : "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                          }`}
                        >
                          <Save className="h-3.5 w-3.5" />
                          {hasUnsavedStyleEdits ? "Save Style" : "Saved"}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* Active Cast Style Anchor Card (pinned from Character Stage) */}
                {world.castStyleAnchorDataUrl && (
                  <div className="flex flex-col sm:flex-row items-start gap-3.5 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={world.castStyleAnchorDataUrl}
                      alt={world.castStyleAnchorName || "Cast Style Anchor"}
                      className="h-24 w-20 rounded-xl border border-amber-400/45 object-cover object-top bg-[#070A11] shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1.5 w-full">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-100">
                          <Pin className="h-3.5 w-3.5 text-amber-300" />
                          Active Cast Style Anchor: {world.castStyleAnchorName || "Pinned Render"}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={recalibratingCastAnchor}
                            onClick={() => void handleRecalibrateCastAnchor()}
                            title="Re-analyze this anchor's exact 3D/material shader & studio lighting DNA for cross-age cast consistency"
                            className="inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-100 hover:bg-amber-500/30 disabled:opacity-50 transition-colors"
                          >
                            {recalibratingCastAnchor ? (
                              <>
                                <Loader2 className="h-3 w-3 animate-spin" />
                                Calibrating...
                              </>
                            ) : (
                              <>
                                <Wand2 className="h-3 w-3" />
                                Re-Calibrate DNA
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateWorld({
                                castStyleAnchorCharacterId: null,
                                castStyleAnchorVersionId: null,
                                castStyleAnchorName: "",
                                castStyleAnchorNotes: "",
                                castStyleAnchorDataUrl: null,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-black/25 px-2 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-black/45 transition-colors"
                          >
                            <X className="h-3 w-3" />
                            Unpin
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-amber-100/80">
                        New characters lock onto this render&apos;s exact rendering medium, facial
                        stylization, brushwork, and neutral studio lighting so your entire cast
                        looks unified.
                      </p>
                      <textarea
                        rows={2}
                        value={world.castStyleAnchorNotes ?? ""}
                        onChange={(e) => onUpdateWorld({ castStyleAnchorNotes: e.target.value })}
                        placeholder="Calibrated rendering pipeline DNA (auto-filled when pinned, editable anytime)..."
                        className="w-full resize-none rounded-lg border border-amber-400/30 bg-[#0B0F18] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Per-Account Saved Style Reference Library */}
                {accountStyleRefs.length > 0 && (
                  <div className="space-y-1.5 pt-1 border-t border-[#1A2234]">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="font-semibold uppercase tracking-wider">
                        Your Account Style Library ({accountStyleRefs.length}/
                        {MAX_ACCOUNT_STYLE_REFS})
                      </span>
                      <span>Click any saved style to apply to this world</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {accountStyleRefs.map((ref) => {
                        const active = world.styleReferenceId === ref.id;
                        return (
                          <div
                            key={ref.id}
                            className={`flex items-center gap-2 rounded-xl border p-1.5 pr-2 transition-colors ${
                              active
                                ? "border-indigo-400/60 bg-indigo-500/20"
                                : "border-[#222B3F] bg-[#101522] hover:border-[#344363]"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleApplySavedStyleRef(ref)}
                              className="flex items-center gap-2 text-left min-w-0"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={ref.imageDataUrl}
                                alt={ref.name}
                                className="h-9 w-9 rounded-lg object-cover border border-[#2A354E] bg-[#070A11] shrink-0"
                              />
                              <div className="min-w-0 max-w-[120px]">
                                <div className="truncate text-[11px] font-semibold text-slate-100">
                                  {ref.name}
                                </div>
                                <div className="truncate text-[9px] text-slate-400">
                                  {active ? "Active on world" : ref.notes || "Saved style"}
                                </div>
                              </div>
                            </button>
                            <InlineConfirm
                              compact
                              title={`Delete "${ref.name}" from account library`}
                              confirmLabel="Delete"
                              onConfirm={() => onDeleteAccountStyleRef(ref.id)}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Fashion & Wardrobe Direction Uploader + DNA Editor */}
              <div className="rounded-xl border border-[#222C42] bg-[#0B0F18] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                        <Shirt className="h-3.5 w-3.5 text-fuchsia-400" />
                        World Fashion &amp; Costume Direction
                      </span>
                      <span className="rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-medium text-fuchsia-200">
                        Wardrobe Only · Keeps Your Art Style Locked
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Upload a runway photo, historical costume, or streetwear look. Gemini extracts{" "}
                      <strong className="text-slate-200">only</strong> the clothing silhouettes,
                      fabrics, tailoring, hardware, and status vibe — ignoring photography/lighting
                      so your whole cast dresses in this world inside your chosen Visual Style or
                      Cast Anchor.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      ref={fashionUploadInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void handleUploadFashionReferenceFile(file);
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingFashionRef || analyzingFashionRef}
                      onClick={() => fashionUploadInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-400/45 bg-fuchsia-500/20 px-3 py-1.5 text-xs font-semibold text-fuchsia-100 hover:bg-fuchsia-500/30 disabled:opacity-50 transition-colors"
                    >
                      <Upload className="h-3.5 w-3.5 text-fuchsia-300" />
                      {uploadingFashionRef
                        ? "Compressing..."
                        : world.fashionReferenceDataUrl
                          ? "Replace Photo"
                          : "Upload Fashion Photo"}
                    </button>
                  </div>
                </div>

                {fashionUploadError && (
                  <p className="rounded-lg border border-rose-500/35 bg-rose-950/35 px-3 py-1.5 text-xs text-rose-200">
                    {fashionUploadError}
                  </p>
                )}

                <form
                  onSubmit={handleSaveFashionChanges}
                  className="flex flex-col sm:flex-row items-start gap-3.5 rounded-xl border border-fuchsia-400/35 bg-fuchsia-500/8 p-3.5"
                >
                  {world.fashionReferenceDataUrl && (
                    <div className="shrink-0 space-y-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={world.fashionReferenceDataUrl}
                        alt={world.fashionReferenceName || "World fashion reference"}
                        className="h-32 w-24 rounded-xl border border-fuchsia-400/45 object-cover object-top bg-[#070A11]"
                      />
                      <button
                        type="button"
                        disabled={analyzingFashionRef}
                        onClick={() =>
                          void runAiFashionAnalysis(
                            world.fashionReferenceDataUrl!,
                            draftFashionName || world.fashionReferenceName || "World Couture",
                          )
                        }
                        className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-fuchsia-400/45 bg-fuchsia-500/15 px-2 py-1 text-[10px] font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 disabled:opacity-50 transition-colors"
                      >
                        {analyzingFashionRef ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Analyzing...
                          </>
                        ) : (
                          <>
                            <Wand2 className="h-3 w-3" />
                            Re-Analyze
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-2 w-full">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        value={draftFashionName}
                        onChange={(e) => {
                          setDraftFashionName(e.target.value);
                          setFashionSavedNotice(false);
                        }}
                        placeholder="Fashion direction name (e.g. Regal Modern Suede Couture)..."
                        className="flex-1 min-w-[200px] rounded-lg border border-fuchsia-400/35 bg-[#0B0F18] px-2.5 py-1.5 text-xs font-semibold text-slate-100 placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
                      />
                      {hasFashionDirection && (
                        <button
                          type="button"
                          onClick={handleClearFashionDirection}
                          className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/30 bg-black/25 px-2.5 py-1 text-[11px] font-medium text-fuchsia-200 hover:bg-black/45 transition-colors"
                        >
                          <X className="h-3 w-3" />
                          Clear Fashion
                        </button>
                      )}
                    </div>

                    {fashionTraits.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {fashionTraits.map((trait) => (
                          <span
                            key={trait}
                            className="rounded-md border border-fuchsia-400/35 bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-medium text-fuchsia-100"
                          >
                            {trait}
                          </span>
                        ))}
                      </div>
                    )}

                    <textarea
                      rows={3}
                      value={draftFashionNotes}
                      onChange={(e) => {
                        setDraftFashionNotes(e.target.value);
                        setFashionSavedNotice(false);
                      }}
                      placeholder="Upload a fashion photo above to auto-extract Costume DNA, or describe your world's dress code here (silhouettes, fabrics, tailoring, brass hardware, footwear, status attitude)..."
                      className="w-full resize-none rounded-lg border border-fuchsia-400/30 bg-[#0B0F18] px-2.5 py-1.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px]">
                        {analyzingFashionRef ? (
                          <span className="text-fuchsia-200 font-medium">
                            Extracting silhouettes, fabrics, hardware &amp; wardrobe chips...
                          </span>
                        ) : hasUnsavedFashionEdits ? (
                          <span className="text-amber-300 font-medium">
                            Unsaved fashion tweaks — click Save Fashion to apply across cast
                          </span>
                        ) : fashionSavedNotice || world.fashionReferenceNotes?.trim() ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                            <Check className="h-3.5 w-3.5" />
                            Active across Look Studio &amp; Random Rolls (art style unaffected)
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            Tip: Upload any fashion reference photo or type a dress code to unify
                            your world&apos;s wardrobe.
                          </span>
                        )}
                      </span>

                      <button
                        type="submit"
                        disabled={
                          analyzingFashionRef ||
                          (!draftFashionNotes.trim() && !draftFashionName.trim())
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 ${
                          hasUnsavedFashionEdits
                            ? "bg-fuchsia-600 text-white hover:bg-fuchsia-500 shadow-md shadow-fuchsia-950/50"
                            : "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                        }`}
                      >
                        <Save className="h-3.5 w-3.5" />
                        {hasUnsavedFashionEdits ? "Save Fashion" : "Saved"}
                      </button>
                    </div>
                  </div>
                </form>

                {/* Auto-Curated Wardrobe & Accessory Chips (feeds Look Studio + Random Character Rolls) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t border-[#1A2234]">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="font-semibold uppercase tracking-wider text-fuchsia-300">
                        Curated World Outfits ({(world.fashionCuratedWardrobe ?? []).length})
                      </span>
                      <span>Shown in Look Studio &amp; Random Rolls</span>
                    </div>
                    {(world.fashionCuratedWardrobe ?? []).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {(world.fashionCuratedWardrobe ?? []).map((item) => (
                          <span
                            key={item}
                            className="inline-flex items-center gap-1 rounded-md border border-fuchsia-400/35 bg-fuchsia-500/12 px-2 py-0.5 text-[10px] text-fuchsia-100"
                          >
                            <span>{item}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFashionWardrobeChip(item)}
                              aria-label={`Remove ${item}`}
                              className="text-fuchsia-300/70 hover:text-white"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <form onSubmit={handleAddFashionWardrobeChip} className="flex gap-1.5">
                      <input
                        type="text"
                        value={newFashionWardrobe}
                        onChange={(e) => setNewFashionWardrobe(e.target.value)}
                        placeholder="Add custom world outfit chip..."
                        className="flex-1 rounded-lg border border-[#242E44] bg-[#101522] px-2.5 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!newFashionWardrobe.trim()}
                        className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 disabled:opacity-40"
                      >
                        <Plus className="h-3 w-3" />
                        Add
                      </button>
                    </form>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="font-semibold uppercase tracking-wider text-fuchsia-300">
                        Curated Accessories &amp; Details (
                        {(world.fashionCuratedProps ?? []).length})
                      </span>
                      <span>Jewelry, footwear &amp; status cues</span>
                    </div>
                    {(world.fashionCuratedProps ?? []).length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {(world.fashionCuratedProps ?? []).map((item) => (
                          <span
                            key={item}
                            className="inline-flex items-center gap-1 rounded-md border border-fuchsia-400/35 bg-fuchsia-500/12 px-2 py-0.5 text-[10px] text-fuchsia-100"
                          >
                            <span>{item}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFashionPropChip(item)}
                              aria-label={`Remove ${item}`}
                              className="text-fuchsia-300/70 hover:text-white"
                            >
                              <X className="h-2.5 w-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <form onSubmit={handleAddFashionPropChip} className="flex gap-1.5">
                      <input
                        type="text"
                        value={newFashionProp}
                        onChange={(e) => setNewFashionProp(e.target.value)}
                        placeholder="Add custom accessory / status prop..."
                        className="flex-1 rounded-lg border border-[#242E44] bg-[#101522] px-2.5 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!newFashionProp.trim()}
                        className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 disabled:opacity-40"
                      >
                        <Plus className="h-3 w-3" />
                        Add
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          )}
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
