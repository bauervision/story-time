"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Expand,
  ImagePlus,
  Scissors,
  Sparkles,
} from "lucide-react";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { Modal } from "@/components/ui/Modal";
import {
  createEmptyLookSpec,
  LOOK_BACKGROUND_META,
  LOOK_CAMERA_VIEW_META,
  LOOK_FRAMING_META,
  LOOK_POSE_META,
} from "@/lib/enneagram";
import { deleteLookImage, exportTransparentPngDataUrl, loadLookImage } from "@/lib/image-store";
import type { CharacterLookSpec, CharacterLookVersion, CharacterProfile } from "@/types/story";

interface CharacterStagePanelProps {
  character: CharacterProfile;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectActiveVersion: (versionId: string) => void;
  onDeleteVersion: (version: CharacterLookVersion) => void;
  onJumpToLookStudio: () => void;
}

function normalizeSpec(raw?: Partial<CharacterLookSpec> | null): CharacterLookSpec {
  const base = createEmptyLookSpec();
  return {
    ...base,
    ...(raw ?? {}),
    framing: raw?.framing ?? "full_body",
    cameraView: raw?.cameraView ?? "front",
    pose: raw?.pose ?? "natural",
    backgroundMode: raw?.backgroundMode ?? "world_scene",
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
  onToggleCollapse,
  onSelectActiveVersion,
  onDeleteVersion,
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
  const isCutout = activeSnap?.backgroundMode !== "world_scene";

  // Only compute an alpha cutout preview when the user explicitly toggles to Alpha mode.
  // Default Raw mode shows the untouched native HD render with zero hair/shadow extraction artifacts.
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
                title="Full-screen inspect"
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

      {/* Metadata Pill Strip + Stage Backdrop Toggle (when active look exists) */}
      {activeSnap && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[#171E2E] bg-[#0B0F18] px-3.5 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <span className="rounded bg-[#141B2B] border border-[#242F47] px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
              {LOOK_FRAMING_META[activeSnap.framing].shortLabel}
            </span>
            <span className="rounded bg-[#141B2B] border border-[#242F47] px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
              {LOOK_CAMERA_VIEW_META[activeSnap.cameraView].shortLabel}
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

      {/* Full-Height Unobstructed Character Viewport (head-to-shoes visible with ZERO scrolling!) */}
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
        {displayedStageSrc ? (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            title="Click to inspect full-size"
            className="flex h-full w-full items-center justify-center rounded-xl overflow-hidden focus:outline-none group"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={displayedStageSrc}
              alt={`${character.name || "Character"} full-height render (${activeVersion?.version})`}
              className="h-full w-full object-contain rounded-xl transition-transform duration-150 group-hover:scale-[1.01]"
            />
          </button>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#222B3F] bg-[#0B0F18]/60 p-6 text-center space-y-3">
            <div
              style={{ borderColor: `${character.color}45` }}
              className="flex h-14 w-14 items-center justify-center rounded-2xl border bg-[#111726]"
            >
              <ImagePlus className="h-6 w-6 text-slate-400" />
            </div>
            <div className="space-y-1 max-w-[240px]">
              <p className="text-xs font-semibold text-slate-200">Full-Height Character Stage</p>
              <p className="text-[11px] leading-relaxed text-slate-400">
                Your character&apos;s full-body render will stand here head-to-toe while you craft
                their identity, Enneagram, and look.
              </p>
            </div>
            <button
              type="button"
              onClick={onJumpToLookStudio}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Go to Look Studio
            </button>
          </div>
        )}
      </div>

      {/* Slim Bottom Version Switcher Filmstrip */}
      {versions.length > 0 && (
        <div className="shrink-0 border-t border-[#1A2234] bg-[#0C1019] px-3 py-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {[...versions].reverse().map((ver) => {
              const selected = activeVersion?.id === ver.id;
              const snap = normalizeSpec(ver.specSnapshot);
              return (
                <button
                  key={ver.id}
                  type="button"
                  onClick={() => onSelectActiveVersion(ver.id)}
                  title={`${ver.version} — ${ver.label || LOOK_CAMERA_VIEW_META[snap.cameraView].shortLabel}`}
                  className={`relative flex h-14 w-11 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border bg-[#070A11] transition-all ${
                    selected
                      ? "border-indigo-400 ring-1 ring-indigo-400/50"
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
                  <span className="absolute inset-x-0 bottom-0 bg-black/80 py-0.5 text-center font-mono text-[8px] font-bold text-slate-100">
                    {ver.version}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Full-Screen Lightbox Modal */}
      <Modal
        open={lightboxOpen && Boolean(displayedStageSrc)}
        onClose={() => setLightboxOpen(false)}
        title={`${character.name || "Character"} — ${activeVersion?.version ?? ""}`}
        subtitle={activeVersion?.label || undefined}
        size="xl"
        footer={
          activeVersion && activeSrc ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <InlineConfirm
                label={`Delete ${activeVersion.version}`}
                confirmLabel="Confirm Delete"
                onConfirm={handleDeleteActiveVersion}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleExport(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#28344E] bg-[#141B2D] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Image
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
        {displayedStageSrc && (
          <div className="flex h-[68dvh] w-full items-center justify-center rounded-xl bg-[radial-gradient(ellipse_at_50%_42%,_rgba(56,74,112,0.34)_0%,_rgba(11,15,24,0.92)_68%,_#070A11_100%)] p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={displayedStageSrc}
              alt={`${character.name || "Character"} full-size`}
              className="max-h-full max-w-full object-contain rounded-lg drop-shadow-[0_18px_36px_rgba(0,0,0,0.7)]"
            />
          </div>
        )}
      </Modal>
    </aside>
  );
}
