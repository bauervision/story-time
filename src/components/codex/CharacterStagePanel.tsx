"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Expand,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Paintbrush,
  PauseCircle,
  PawPrint,
  Pin,
  RefreshCw,
  Scissors,
  Shirt,
  Sparkles,
  User,
  Wand2,
} from "lucide-react";
import { StageMarkupCanvas } from "@/components/codex/StageMarkupCanvas";
import { StageRenderOverlay } from "@/components/codex/StageRenderOverlay";
import { ZoomableImage } from "@/components/codex/ZoomableImage";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { Modal } from "@/components/ui/Modal";
import { CHARACTER_ROLE_LABELS } from "@/lib/constants";
import {
  createEmptyEnneagram,
  createEmptyLookSpec,
  ENNEAGRAM_NUMBERS,
  ENNEAGRAM_TYPES,
  formatCameraViewShortLabel,
  LOOK_ART_STYLE_META,
  LOOK_BACKGROUND_META,
  LOOK_CAMERA_VIEW_META,
  LOOK_FRAMING_META,
  LOOK_POSE_META,
} from "@/lib/enneagram";
import { deleteLookImage, exportTransparentPngDataUrl, loadLookImage } from "@/lib/image-store";
import {
  isCreatureGender,
  RANDOM_AGE_GROUP_OPTIONS,
  type RandomAgeGroup,
  type RandomRollTarget,
} from "@/lib/random-character";
import type {
  CharacterLookSpec,
  CharacterLookVersion,
  CharacterProfile,
  CharacterRole,
  EnneagramNumber,
} from "@/types/story";

interface CharacterStagePanelProps {
  character: CharacterProfile;
  collapsed: boolean;
  isOnLookTab: boolean;
  worldShortLabel?: string;
  worldStyleRefName?: string;
  castStyleAnchorVersionId?: string | null;
  castStyleAnchorName?: string;
  castStyleAnchorIsOther?: boolean;
  analyzingCastAnchor?: boolean;
  suggestedCastAnchorLabel?: string;
  remixVersionIds: string[];
  stageRenderStatus: {
    generating: boolean;
    generatingStatus: string;
    buttonLabel: string;
    imageGenPaused: boolean;
  };
  rollAgeGroup: RandomAgeGroup;
  onChangeRollAgeGroup: (age: RandomAgeGroup) => void;
  onUpdateLookSpec: (patch: Partial<CharacterLookSpec>) => void;
  onUpdateCharacterMeta: (patch: Partial<CharacterProfile>) => void;
  onToggleCollapse: () => void;
  onSelectActiveVersion: (versionId: string) => void;
  onToggleRemixVersion: (version: CharacterLookVersion) => void;
  onLoadSpecsFromVersion: (version: CharacterLookVersion) => void;
  onUpdateVersionMeta: (versionId: string, patch: Partial<CharacterLookVersion>) => void;
  onDeleteVersion: (version: CharacterLookVersion) => void;
  onPinAsCastStyleAnchor?: (version: CharacterLookVersion) => void;
  onClearCastStyleAnchor?: () => void;
  onPinSuggestedCastAnchor?: () => void;
  lockedWardrobeVersionId?: string | null;
  onToggleLockWardrobe?: (version: CharacterLookVersion) => void;
  markupDrawMode?: boolean;
  hasMarkupGuide?: boolean;
  onToggleMarkupDrawMode?: () => void;
  onChangeMarkupGuide?: (dataUrl: string | null) => void;
  onRandomizeCharacter: (target: RandomRollTarget) => void;
  onTriggerFirstRender: () => void;
  onJumpToLookStudio: () => void;
}

function normalizeSpec(raw?: Partial<CharacterLookSpec> | null): CharacterLookSpec {
  const base = createEmptyLookSpec();
  return {
    ...base,
    ...(raw ?? {}),
    framing: raw?.framing ?? "full_body",
    cameraView: raw?.cameraView ?? "three_quarter_turn",
    pose: raw?.pose ?? "natural",
    backgroundMode: raw?.backgroundMode ?? "no_background",
  };
}

function sanitizeFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "character"
  );
}

export function CharacterStagePanel({
  character,
  collapsed,
  isOnLookTab,
  worldShortLabel,
  worldStyleRefName,
  castStyleAnchorVersionId,
  castStyleAnchorName,
  castStyleAnchorIsOther,
  analyzingCastAnchor,
  suggestedCastAnchorLabel,
  remixVersionIds,
  stageRenderStatus,
  rollAgeGroup,
  onChangeRollAgeGroup,
  onUpdateLookSpec,
  onUpdateCharacterMeta,
  onToggleCollapse,
  onSelectActiveVersion,
  onToggleRemixVersion,
  onLoadSpecsFromVersion,
  onUpdateVersionMeta,
  onDeleteVersion,
  onPinAsCastStyleAnchor,
  onClearCastStyleAnchor,
  onPinSuggestedCastAnchor,
  lockedWardrobeVersionId = null,
  onToggleLockWardrobe,
  markupDrawMode = false,
  hasMarkupGuide = false,
  onToggleMarkupDrawMode,
  onChangeMarkupGuide,
  onRandomizeCharacter,
  onTriggerFirstRender,
  onJumpToLookStudio,
}: CharacterStagePanelProps) {
  const versions = useMemo(() => character.lookVersions ?? [], [character.lookVersions]);
  const [fullImages, setFullImages] = useState<Record<string, string>>({});
  const [cutoutCache, setCutoutCache] = useState<
    Record<string, { src: string; isFullRes: boolean }>
  >({});
  const [stageBackdrop, setStageBackdrop] = useState<"raw" | "alpha">("raw");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const activeVersion: CharacterLookVersion | null = useMemo(() => {
    if (versions.length === 0) return null;
    return (
      versions.find((v) => v.id === character.activeLookVersionId) ??
      [...versions].reverse().find((v) => v.thumbnailDataUrl) ??
      versions[versions.length - 1] ??
      null
    );
  }, [versions, character.activeLookVersionId]);

  useEffect(() => {
    if (!activeVersion?.imageStorageKey) return;
    if (fullImages[activeVersion.id]) return;
    let cancelled = false;
    void loadLookImage(activeVersion.imageStorageKey).then((data) => {
      if (!cancelled && data) {
        setFullImages((prev) => ({ ...prev, [activeVersion.id]: data }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeVersion?.id, activeVersion?.imageStorageKey, fullImages]);

  const hasFullRes = Boolean(activeVersion && fullImages[activeVersion.id]);
  const activeSrc = activeVersion
    ? (fullImages[activeVersion.id] ?? activeVersion.thumbnailDataUrl)
    : null;
  const activeSnap = activeVersion ? normalizeSpec(activeVersion.specSnapshot) : null;
  const draftSpec = useMemo(() => normalizeSpec(character.lookSpec), [character.lookSpec]);
  const isCreature = isCreatureGender(character.gender);
  const isCutout = activeSnap?.backgroundMode !== "world_scene";
  const activeInRemix = Boolean(activeVersion && remixVersionIds.includes(activeVersion.id));

  // Only compute an alpha cutout preview when the user explicitly toggles to Cutout mode.
  useEffect(() => {
    if (!activeVersion || !activeSrc || !isCutout || stageBackdrop !== "alpha") return;
    const cached = cutoutCache[activeVersion.id];
    if (cached && (cached.isFullRes || !hasFullRes)) return;

    let cancelled = false;
    void exportTransparentPngDataUrl(activeSrc, { trimPadding: true }).then((trimmedCutout) => {
      if (!cancelled && trimmedCutout) {
        setCutoutCache((prev) => ({
          ...prev,
          [activeVersion.id]: { src: trimmedCutout, isFullRes: hasFullRes },
        }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeVersion, activeSrc, hasFullRes, isCutout, stageBackdrop, cutoutCache]);

  const displayedStageSrc =
    activeVersion && isCutout && stageBackdrop === "alpha"
      ? (cutoutCache[activeVersion.id]?.src ?? activeSrc)
      : activeSrc;

  async function handleExport(transparent: boolean) {
    if (!activeVersion || !activeSrc) return;
    setExporting(true);
    try {
      const url = transparent ? await exportTransparentPngDataUrl(activeSrc) : activeSrc;
      const snap = normalizeSpec(activeVersion.specSnapshot);
      const baseName = sanitizeFilename(character.name || "character");
      const ext = url.startsWith("data:image/png") ? "png" : "jpg";
      const link = document.createElement("a");
      link.href = url;
      link.download = `${baseName}-${activeVersion.version}-${snap.cameraView}-${snap.pose}${transparent ? "-transparent" : ""}.${ext}`;
      link.click();
    } finally {
      setExporting(false);
    }
  }

  function handleDeleteActiveVersion() {
    if (!activeVersion) return;
    if (activeVersion.imageStorageKey) {
      void deleteLookImage(activeVersion.imageStorageKey);
    }
    setLightboxOpen(false);
    onDeleteVersion(activeVersion);
  }

  if (collapsed) {
    return (
      <div className="hidden xl:flex h-full shrink-0 flex-col items-center border-r border-[#1E2638] bg-[#0B0F17] py-3 px-1.5 gap-3">
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand Full-Height Character Stage"
          aria-label="Expand Character Stage"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        {activeVersion?.thumbnailDataUrl && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Show full-height character render"
            className="h-12 w-9 overflow-hidden rounded-lg border border-[#28334D] bg-[#070A11]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeVersion.thumbnailDataUrl}
              alt={character.name || "Character"}
              className="h-full w-full object-contain"
            />
          </button>
        )}
      </div>
    );
  }

  return (
    <aside className="hidden xl:flex h-full w-[380px] 2xl:w-[440px] shrink-0 flex-col border-r border-[#1E2638] bg-[#0A0E16]">
      {/* Slim Stage Header (never overlaps image) */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1A2234] bg-[#0C1019] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {activeVersion ? (
            <>
              <span className="rounded-md bg-indigo-500/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shrink-0">
                {activeVersion.version}
              </span>
              <span className="truncate text-xs font-semibold text-slate-100">
                {activeVersion.label || character.name || "Active Look"}
              </span>
              {stageRenderStatus.generating && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/45 bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-sky-200 shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-300 animate-ping" />
                  Live
                </span>
              )}
            </>
          ) : (
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Character Stage
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeVersion && activeSrc && (
            <>
              {onToggleMarkupDrawMode && (
                <button
                  type="button"
                  onClick={onToggleMarkupDrawMode}
                  title={
                    markupDrawMode
                      ? "Finish drawing placement guide"
                      : hasMarkupGuide
                        ? "Green placement guide active — click to edit strokes"
                        : "Paint a green placement guide directly on the character for pixel-exact edits (birthmarks, scars, boots, props)"
                  }
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors ${
                    markupDrawMode
                      ? "border-emerald-400 bg-emerald-500/30 text-emerald-100"
                      : hasMarkupGuide
                        ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                        : "border-[#28334D] bg-[#131926] text-slate-300 hover:border-emerald-400/50 hover:text-emerald-200"
                  }`}
                >
                  <Paintbrush className="h-3 w-3 text-emerald-300" />
                  {markupDrawMode ? "Drawing..." : hasMarkupGuide ? "Guide ✓" : "Draw Guide"}
                </button>
              )}
              {isCutout && (
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => void handleExport(true)}
                  title="Download Transparent PNG for 3D software"
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                >
                  <Scissors className="h-3 w-3" />
                  PNG
                </button>
              )}
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleExport(false)}
                title="Download full-resolution image"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                title="Full-screen zoom & version details"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
              >
                <Expand className="h-3.5 w-3.5" />
              </button>
              <InlineConfirm
                compact
                title={`Delete ${activeVersion.version}`}
                confirmLabel="Delete"
                onConfirm={handleDeleteActiveVersion}
              />
            </>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse Character Stage"
            aria-label="Collapse Character Stage"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Metadata Pill Strip + Stage Backdrop Toggle */}
      {activeSnap && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[#171E2E] bg-[#0B0F18] px-3.5 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <span className="rounded bg-[#141B2B] border border-[#242F47] px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
              {LOOK_FRAMING_META[activeSnap.framing].shortLabel}
            </span>
            <span className="rounded bg-[#141B2B] border border-[#242F47] px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
              {formatCameraViewShortLabel(activeSnap.cameraView, character.role)}
            </span>
            {activeSnap.pose !== "natural" && (
              <span className="rounded bg-emerald-500/20 border border-emerald-500/35 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                {LOOK_POSE_META[activeSnap.pose].shortLabel}
              </span>
            )}
            {activeSnap.backgroundMode !== "world_scene" && (
              <span className="rounded bg-indigo-500/20 border border-indigo-400/35 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-200">
                {LOOK_BACKGROUND_META[activeSnap.backgroundMode].shortLabel}
              </span>
            )}
          </div>

          {isCutout && (
            <div className="inline-flex items-center rounded-md border border-[#232D42] bg-[#0E1320] p-0.5 text-[9px] font-semibold">
              {(
                [
                  { id: "raw", label: "Original" },
                  { id: "alpha", label: "Cutout" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStageBackdrop(opt.id)}
                  className={`rounded px-1.5 py-0.5 transition-colors ${
                    stageBackdrop === opt.id
                      ? "bg-indigo-500/30 text-indigo-100"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Full-Height Unobstructed Character Viewport */}
      <div
        style={
          isCutout && stageBackdrop === "alpha"
            ? {
                backgroundImage:
                  "linear-gradient(45deg, #171e2e 25%, transparent 25%), linear-gradient(-45deg, #171e2e 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #171e2e 75%), linear-gradient(-45deg, transparent 75%, #171e2e 75%)",
                backgroundSize: "18px 18px",
                backgroundPosition: "0 0, 0 9px, 9px -9px, -9px 0px",
              }
            : undefined
        }
        className="relative flex-1 min-h-0 w-full p-2 flex items-center justify-center overflow-hidden bg-[#0A0E16]"
      >
        <StageRenderOverlay
          generating={stageRenderStatus.generating}
          statusText={stageRenderStatus.generatingStatus}
        />
        {displayedStageSrc ? (
          <div
            className={`flex h-full w-full items-center justify-center transition-all duration-300 ${
              stageRenderStatus.generating ? "opacity-65 scale-[0.985]" : "opacity-100 scale-100"
            }`}
          >
            {onChangeMarkupGuide ? (
              <StageMarkupCanvas
                imageSrc={displayedStageSrc}
                imageAlt={`${character.name || "Character"} full-height render (${activeVersion?.version})`}
                drawing={markupDrawMode}
                hasExternalGuide={hasMarkupGuide}
                onDoneDrawing={() => {
                  if (markupDrawMode && onToggleMarkupDrawMode) onToggleMarkupDrawMode();
                }}
                onOpenLightbox={() => setLightboxOpen(true)}
                onChangeGuideComposite={onChangeMarkupGuide}
              />
            ) : (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                title="Click to zoom & inspect full-size"
                className="flex h-full w-full items-center justify-center rounded-xl overflow-hidden focus:outline-none group"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={displayedStageSrc}
                  alt={`${character.name || "Character"} full-height render (${activeVersion?.version})`}
                  className="h-full w-full object-contain rounded-xl transition-transform duration-150 group-hover:scale-[1.01]"
                />
              </button>
            )}
          </div>
        ) : (
          <div className="flex h-full w-full flex-col rounded-2xl border border-dashed border-[#222B3F] bg-[#0B0F18]/70 p-3.5 overflow-hidden">
            {/* Compact Top Header + Live Readiness Pills */}
            <div className="shrink-0 space-y-2 pb-2.5 border-b border-[#1A2234]">
              <div className="flex items-center gap-2.5">
                <div
                  style={{ borderColor: `${character.color}45` }}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-[#111726]"
                >
                  <ImagePlus className="h-4 w-4 text-slate-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-100">
                    Ready for First Render (v1.0)
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Roll a starting point below, then tweak any detail inline before rendering.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {character.gender && (
                  <span className="rounded-md border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">
                    {character.gender}
                  </span>
                )}
                {castStyleAnchorIsOther && castStyleAnchorName ? (
                  <span
                    title="Locked to this character's exact visual rendering style, brushwork, and lighting"
                    className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100 truncate max-w-[170px]"
                  >
                    <Pin className="h-2.5 w-2.5 shrink-0 text-amber-300" />
                    Cast: {castStyleAnchorName}
                  </span>
                ) : worldStyleRefName ? (
                  <span className="rounded-md border border-indigo-400/45 bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-200 truncate max-w-[140px]">
                    Ref: {worldStyleRefName}
                  </span>
                ) : (
                  <span className="rounded-md border border-[#242F47] bg-[#121827] px-1.5 py-0.5 text-[10px] text-sky-300">
                    {LOOK_ART_STYLE_META[draftSpec.artStyle].shortLabel}
                  </span>
                )}
                {!castStyleAnchorName && suggestedCastAnchorLabel && onPinSuggestedCastAnchor && (
                  <button
                    type="button"
                    onClick={onPinSuggestedCastAnchor}
                    title={`Pin ${suggestedCastAnchorLabel} as your Cast Style Anchor so this character matches their exact art style`}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors"
                  >
                    <Pin className="h-2.5 w-2.5 text-amber-300" />
                    Match {suggestedCastAnchorLabel}
                  </button>
                )}
                <span className="rounded-md border border-[#242F47] bg-[#121827] px-1.5 py-0.5 text-[10px] text-slate-300">
                  {LOOK_FRAMING_META[draftSpec.framing].shortLabel}
                </span>
                <span className="rounded-md border border-[#242F47] bg-[#121827] px-1.5 py-0.5 text-[10px] text-slate-300">
                  {formatCameraViewShortLabel(draftSpec.cameraView, character.role)}
                </span>
                <span className="rounded-md border border-[#242F47] bg-[#121827] px-1.5 py-0.5 text-[10px] text-slate-300">
                  {LOOK_POSE_META[draftSpec.pose].shortLabel}
                </span>
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                    draftSpec.backgroundMode === "no_background"
                      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                      : draftSpec.backgroundMode === "world_scene"
                        ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                        : "border-[#242F47] bg-[#121827] text-indigo-200"
                  }`}
                >
                  {LOOK_BACKGROUND_META[draftSpec.backgroundMode].shortLabel}
                </span>
              </div>
            </div>

            {/* Completely Viewable & Inline-Editable Pre-Render Spec Card */}
            <div className="flex-1 min-h-0 overflow-y-auto py-2.5 space-y-2 pr-0.5">
              <div className="rounded-xl border border-[#1E273C] bg-[#0D121E] px-2.5 py-1.5">
                <label className="block text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                  {isCreature ? "Scale / Life Stage" : "Age"}
                </label>
                <input
                  type="text"
                  value={draftSpec.ageRange}
                  onChange={(e) => onUpdateLookSpec({ ageRange: e.target.value })}
                  placeholder={isCreature ? "e.g. Mature alpha (~5ft)" : "e.g. Early 20s"}
                  className="mt-0.5 w-full bg-transparent text-[11px] leading-snug text-slate-100 placeholder:text-slate-600 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-[#1E273C] bg-[#0D121E] px-2.5 py-1.5">
                <label className="block text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                  {isCreature ? "Anatomy & Silhouette" : "Build & Posture"}
                </label>
                <textarea
                  rows={2}
                  value={draftSpec.buildAndHeight}
                  onChange={(e) => onUpdateLookSpec({ buildAndHeight: e.target.value })}
                  placeholder={
                    isCreature
                      ? "Quadrupedal, wings, armored carapace..."
                      : "Athletic, lean, weathered posture..."
                  }
                  className="mt-0.5 w-full resize-none bg-transparent text-[11px] leading-snug text-slate-100 placeholder:text-slate-600 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-[#1E273C] bg-[#0D121E] px-2.5 py-1.5">
                <label className="block text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                  {isCreature ? "Head, Eyes & Features" : "Face, Eyes & Expression"}
                </label>
                <textarea
                  rows={2}
                  value={draftSpec.faceAndFeatures}
                  onChange={(e) => onUpdateLookSpec({ faceAndFeatures: e.target.value })}
                  placeholder="Eyes, jaw, scars, expression..."
                  className="mt-0.5 w-full resize-none bg-transparent text-[11px] leading-snug text-slate-100 placeholder:text-slate-600 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-[#1E273C] bg-[#0D121E] px-2.5 py-1.5">
                <label className="block text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                  {isCreature ? "Hide, Fur, Scales or Carapace" : "Hair"}
                </label>
                <textarea
                  rows={2}
                  value={draftSpec.hair}
                  onChange={(e) => onUpdateLookSpec({ hair: e.target.value })}
                  placeholder={
                    isCreature ? "Scales, bristles, feathers..." : "Hair color, cut, style..."
                  }
                  className="mt-0.5 w-full resize-none bg-transparent text-[11px] leading-snug text-slate-100 placeholder:text-slate-600 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-[#1E273C] bg-[#0D121E] px-2.5 py-1.5">
                <label className="block text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                  {isCreature ? "Natural Armor / Harness" : "Wardrobe & Footwear"}
                </label>
                <textarea
                  rows={2}
                  value={draftSpec.clothingStyle}
                  onChange={(e) => onUpdateLookSpec({ clothingStyle: e.target.value })}
                  placeholder="Jacket, layers, trousers, boots..."
                  className="mt-0.5 w-full resize-none bg-transparent text-[11px] leading-snug text-slate-100 placeholder:text-slate-600 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-[#1E273C] bg-[#0D121E] px-2.5 py-1.5">
                <label className="block text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                  Details &amp; Props
                </label>
                <textarea
                  rows={2}
                  value={draftSpec.distinctiveDetails}
                  onChange={(e) => onUpdateLookSpec({ distinctiveDetails: e.target.value })}
                  placeholder="Goggles, compass, scars, accessories..."
                  className="mt-0.5 w-full resize-none bg-transparent text-[11px] leading-snug text-slate-100 placeholder:text-slate-600 focus:outline-none"
                />
              </div>

              {/* Story Role, Archetype & Enneagram Personality (live-synced with Identity & Personality tab) */}
              <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/8 px-2.5 py-2 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9px] font-semibold uppercase tracking-wider text-indigo-300/90 mb-0.5">
                      Story Role
                    </label>
                    <select
                      aria-label="Character story role"
                      value={character.role}
                      onChange={(e) =>
                        onUpdateCharacterMeta({ role: e.target.value as CharacterRole })
                      }
                      className="w-full rounded-lg border border-[#263149] bg-[#0B0F18] px-2 py-1 text-[11px] font-medium text-slate-100 focus:border-indigo-400 focus:outline-none"
                    >
                      {(Object.keys(CHARACTER_ROLE_LABELS) as CharacterRole[]).map((role) => (
                        <option key={role} value={role}>
                          {CHARACTER_ROLE_LABELS[role]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[9px] font-semibold uppercase tracking-wider text-indigo-300/90 mb-0.5">
                      Personality
                    </label>
                    <select
                      aria-label="Character Enneagram personality"
                      value={character.enneagram?.type ? String(character.enneagram.type) : ""}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const currentEnnea = character.enneagram ?? createEmptyEnneagram();
                        if (!raw) {
                          onUpdateCharacterMeta({
                            enneagram: { ...currentEnnea, type: null, wing: null },
                          });
                          return;
                        }
                        const nextType = Number(raw) as EnneagramNumber;
                        const validWings = ENNEAGRAM_TYPES[nextType].wings.map((w) => w.wing);
                        const nextWing =
                          currentEnnea.wing && validWings.includes(currentEnnea.wing)
                            ? currentEnnea.wing
                            : null;
                        onUpdateCharacterMeta({
                          enneagram: { ...currentEnnea, type: nextType, wing: nextWing },
                        });
                      }}
                      className="w-full rounded-lg border border-[#263149] bg-[#0B0F18] px-2 py-1 text-[11px] font-medium text-slate-100 focus:border-indigo-400 focus:outline-none"
                    >
                      <option value="">Unspecified</option>
                      {ENNEAGRAM_NUMBERS.map((num) => (
                        <option key={num} value={String(num)}>
                          {ENNEAGRAM_TYPES[num].name.replace(/^The\s+/i, "")} (Type {num})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] font-semibold uppercase tracking-wider text-slate-400 mb-0.5">
                    Archetype / Hook
                  </label>
                  <input
                    type="text"
                    value={character.archetype}
                    onChange={(e) => onUpdateCharacterMeta({ archetype: e.target.value })}
                    placeholder="e.g. Reluctant Hero, Investigator, Rebel..."
                    className="w-full rounded-lg border border-[#242E44] bg-[#0B0F18] px-2 py-1 text-[11px] text-slate-100 placeholder:text-slate-600 focus:border-indigo-400 focus:outline-none"
                  />
                </div>

                {character.enneagram?.type && (
                  <p className="text-[10px] leading-snug text-indigo-200/80">
                    <span className="font-semibold text-indigo-200">
                      {ENNEAGRAM_TYPES[character.enneagram.type].name.replace(/^The\s+/i, "")}:
                    </span>{" "}
                    {ENNEAGRAM_TYPES[character.enneagram.type].visualDemeanor}
                  </p>
                )}
              </div>
            </div>

            {/* Pinned Bottom Roll + Kick-Off Render Controls */}
            {isOnLookTab ? (
              <div className="shrink-0 w-full space-y-1.5 pt-2.5 border-t border-[#1A2234]">
                {/* Age Bracket Toggle: Child | Teen | Adult | Elder */}
                <div
                  role="group"
                  aria-label="Random roll age bracket"
                  className="grid grid-cols-4 gap-1 rounded-xl border border-[#222C42] bg-[#0E1320] p-1"
                >
                  {RANDOM_AGE_GROUP_OPTIONS.map((opt) => {
                    const active = rollAgeGroup === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={stageRenderStatus.generating}
                        onClick={() => onChangeRollAgeGroup(opt.id)}
                        className={`rounded-lg py-1 text-[10px] font-semibold transition-colors ${
                          active
                            ? "bg-indigo-500/30 text-indigo-100 border border-indigo-400/45"
                            : "border border-transparent text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={stageRenderStatus.generating}
                    onClick={() => onRandomizeCharacter("female")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-pink-400/40 bg-pink-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-pink-100 hover:bg-pink-500/25 disabled:opacity-45 transition-colors"
                  >
                    <User className="h-3.5 w-3.5 text-pink-300" />
                    Random Female
                  </button>
                  <button
                    type="button"
                    disabled={stageRenderStatus.generating}
                    onClick={() => onRandomizeCharacter("male")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-sky-100 hover:bg-sky-500/25 disabled:opacity-45 transition-colors"
                  >
                    <User className="h-3.5 w-3.5 text-sky-300" />
                    Random Male
                  </button>
                </div>
                <button
                  type="button"
                  disabled={stageRenderStatus.generating}
                  onClick={() => onRandomizeCharacter("creature")}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/25 disabled:opacity-45 transition-colors"
                >
                  <PawPrint className="h-3.5 w-3.5 text-emerald-300" />
                  Random{" "}
                  {worldShortLabel && worldShortLabel !== "Custom" ? `${worldShortLabel} ` : ""}
                  Creature
                </button>

                {/* Primary Initial Kick-Off Render Button directly on the Stage */}
                <button
                  type="button"
                  disabled={stageRenderStatus.generating || stageRenderStatus.imageGenPaused}
                  onClick={onTriggerFirstRender}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-4 py-2 text-xs font-semibold text-white hover:from-indigo-500 hover:to-sky-500 disabled:opacity-50 transition-all shadow-lg shadow-indigo-950/60"
                >
                  {stageRenderStatus.imageGenPaused ? (
                    <>
                      <PauseCircle className="h-4 w-4" />
                      AI Images Paused
                    </>
                  ) : stageRenderStatus.generating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {stageRenderStatus.generatingStatus || "Rendering v1.0..."}
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-4 w-4" />
                      {stageRenderStatus.buttonLabel}
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="shrink-0 pt-2.5 border-t border-[#1A2234]">
                <button
                  type="button"
                  onClick={onJumpToLookStudio}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/15 px-3.5 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Open Look Studio
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Slim Bottom Version Switcher Filmstrip + Quick Remix / Load Controls */}
      {versions.length > 0 && (
        <div className="shrink-0 border-t border-[#1A2234] bg-[#0C1019] px-3 py-2 space-y-2">
          {activeVersion && (
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-mono text-[10px] text-slate-400">
                {versions.length} {versions.length === 1 ? "ver" : "vers"}
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {activeSrc && onPinAsCastStyleAnchor && (
                  <button
                    type="button"
                    disabled={analyzingCastAnchor}
                    onClick={() => {
                      if (castStyleAnchorVersionId === activeVersion.id && onClearCastStyleAnchor) {
                        onClearCastStyleAnchor();
                      } else {
                        onPinAsCastStyleAnchor(activeVersion);
                      }
                    }}
                    title={
                      castStyleAnchorVersionId === activeVersion.id
                        ? "Pinned as Cast Style Anchor — other characters match this render's exact art style (click to unpin)"
                        : "Pin this render as your story's Cast Style Anchor so other characters match this exact art style & lighting"
                    }
                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                      castStyleAnchorVersionId === activeVersion.id
                        ? "border-amber-400/65 bg-amber-500/25 text-amber-100 hover:bg-amber-500/35"
                        : "border-amber-400/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                    }`}
                  >
                    {analyzingCastAnchor && castStyleAnchorVersionId === activeVersion.id ? (
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    ) : (
                      <Pin className="h-2.5 w-2.5" />
                    )}
                    {castStyleAnchorVersionId === activeVersion.id ? "Style Anchor" : "Pin Style"}
                  </button>
                )}
                {activeSrc && onToggleLockWardrobe && (
                  <button
                    type="button"
                    onClick={() => onToggleLockWardrobe(activeVersion)}
                    title={
                      lockedWardrobeVersionId === activeVersion.id
                        ? "Wardrobe LOCKED to this version — Clean Fresh passes & new poses preserve this exact outfit while freely re-staging the camera angle (click to unlock)"
                        : "Lock this exact outfit across Clean Fresh renders, Hero 3/4 angles, and new poses"
                    }
                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                      lockedWardrobeVersionId === activeVersion.id
                        ? "border-fuchsia-400/70 bg-fuchsia-500/25 text-fuchsia-100 hover:bg-fuchsia-500/35"
                        : "border-fuchsia-400/35 bg-fuchsia-500/10 text-fuchsia-200 hover:bg-fuchsia-500/20"
                    }`}
                  >
                    {lockedWardrobeVersionId === activeVersion.id ? (
                      <Lock className="h-2.5 w-2.5 text-fuchsia-300" />
                    ) : (
                      <Shirt className="h-2.5 w-2.5 text-fuchsia-300" />
                    )}
                    {lockedWardrobeVersionId === activeVersion.id ? "Outfit Locked" : "Lock Outfit"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleRemixVersion(activeVersion)}
                  className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                    activeInRemix
                      ? "border-sky-400/60 bg-sky-500/20 text-sky-200"
                      : "border-indigo-500/35 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
                  }`}
                >
                  <Layers className="h-2.5 w-2.5" />
                  {activeInRemix ? "In Remix" : "+ Remix"}
                </button>
                <button
                  type="button"
                  onClick={() => onLoadSpecsFromVersion(activeVersion)}
                  title="Restore this version's look fields into Look Studio"
                  className="inline-flex items-center gap-1 rounded-md border border-[#242E44] bg-[#131926] px-1.5 py-0.5 text-[10px] font-medium text-slate-300 hover:border-slate-500 hover:text-white transition-colors"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  Specs
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {[...versions].reverse().map((ver) => {
              const selected = activeVersion?.id === ver.id;
              const inRemix = remixVersionIds.includes(ver.id);
              const isOutfitLocked = lockedWardrobeVersionId === ver.id;
              const snap = normalizeSpec(ver.specSnapshot);
              return (
                <button
                  key={ver.id}
                  type="button"
                  onClick={() => onSelectActiveVersion(ver.id)}
                  title={`${ver.version} — ${ver.label || LOOK_CAMERA_VIEW_META[snap.cameraView].shortLabel}${isOutfitLocked ? " (Outfit Locked)" : ""}`}
                  className={`relative flex h-14 w-11 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border bg-[#070A11] transition-all ${
                    selected
                      ? "border-indigo-400 ring-1 ring-indigo-400/50"
                      : isOutfitLocked
                        ? "border-fuchsia-400/75"
                        : inRemix
                          ? "border-sky-400/70"
                          : "border-[#232D42] opacity-75 hover:opacity-100 hover:border-slate-500"
                  }`}
                >
                  {ver.thumbnailDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ver.thumbnailDataUrl}
                      alt={ver.version}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="font-mono text-[9px] text-slate-500">BP</span>
                  )}
                  {isOutfitLocked && (
                    <span
                      title="Outfit locked to this version"
                      className="absolute top-0.5 left-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-fuchsia-600 text-white ring-1 ring-black"
                    >
                      <Lock className="h-2 w-2" />
                    </span>
                  )}
                  {inRemix && (
                    <span className="absolute top-0.5 right-0.5 h-2 w-2 rounded-full bg-sky-400 ring-1 ring-black" />
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-black/80 py-0.5 text-center font-mono text-[8px] font-bold text-slate-100">
                    {ver.version}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Full-Screen Zoom & Inspect Modal (Image + Version Notes/Lineage side-by-side) */}
      <Modal
        open={lightboxOpen && Boolean(activeVersion)}
        onClose={() => setLightboxOpen(false)}
        title={`${character.name || "Character"} — ${activeVersion?.version ?? ""}`}
        subtitle={
          activeVersion
            ? `${activeVersion.label || "Character Render"} · ${activeVersion.model || activeVersion.source}`
            : undefined
        }
        size="xl"
        footer={
          activeVersion && activeSrc ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <InlineConfirm
                label={`Delete ${activeVersion.version}`}
                confirmLabel="Confirm Delete"
                onConfirm={handleDeleteActiveVersion}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onToggleRemixVersion(activeVersion);
                    setLightboxOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30"
                >
                  <Layers className="h-3.5 w-3.5" />
                  {activeInRemix ? "Remove from Remix" : "+ Add to Remix"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleExport(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#28344E] bg-[#141B2D] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
                {isCutout && (
                  <button
                    type="button"
                    onClick={() => void handleExport(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    Transparent PNG (3D)
                  </button>
                )}
              </div>
            </div>
          ) : null
        }
      >
        {activeVersion && activeSnap && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-7">
              {displayedStageSrc ? (
                <ZoomableImage
                  src={displayedStageSrc}
                  alt={`${character.name || "Character"} full-size`}
                  className="h-[64dvh] w-full border border-[#232D42] p-1.5"
                />
              ) : (
                <div className="flex h-[50dvh] items-center justify-center rounded-xl border border-[#232D42] bg-[#070A11] text-xs text-slate-400">
                  Saved prompt blueprint (no image attached).
                </div>
              )}
            </div>

            <div className="md:col-span-5 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Version Label
                </label>
                <input
                  type="text"
                  value={activeVersion.label}
                  onChange={(e) => onUpdateVersionMeta(activeVersion.id, { label: e.target.value })}
                  className="w-full rounded-lg border border-[#242E44] bg-[#0B0F18] px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Writer Notes ({activeVersion.version})
                </label>
                <textarea
                  rows={3}
                  value={activeVersion.notes}
                  onChange={(e) => onUpdateVersionMeta(activeVersion.id, { notes: e.target.value })}
                  placeholder="Note what worked in this render (face, hair, outfit, lighting)..."
                  className="w-full resize-none rounded-lg border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              {activeVersion.remixRefs.length > 0 && (
                <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 p-3 space-y-1">
                  <div className="text-[11px] font-semibold text-indigo-300">Version Lineage</div>
                  {activeVersion.remixRefs.map((ref) => (
                    <p key={ref.versionId} className="text-xs text-slate-200">
                      <span className="font-mono font-semibold text-indigo-300">
                        {ref.versionLabel}
                      </span>{" "}
                      — {ref.takeWhat}
                    </p>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Prompt Snapshot
                </label>
                <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#1E263A] bg-[#090C14] p-2.5 font-mono text-[10px] leading-relaxed text-slate-300">
                  {activeVersion.promptUsed}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </aside>
  );
}
