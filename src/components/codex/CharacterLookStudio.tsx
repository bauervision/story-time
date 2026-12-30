"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Box,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Expand,
  Globe,
  History,
  ImagePlus,
  Layers,
  Loader2,
  Palette,
  RefreshCw,
  RotateCw,
  Scissors,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { Modal } from "@/components/ui/Modal";
import { ZoomableImage } from "@/components/codex/ZoomableImage";
import { REMIX_ELEMENT_PRESETS } from "@/lib/constants";
import {
  buildCharacterLookPrompt,
  computeNextLookVersion,
  createEmptyLookSpec,
  LOOK_ART_STYLE_META,
  LOOK_BACKGROUND_META,
  LOOK_CAMERA_VIEW_META,
  LOOK_FRAMING_META,
  LOOK_POSE_META,
} from "@/lib/enneagram";
import {
  compressPortraitDataUrl,
  deleteLookImage,
  exportTransparentPngDataUrl,
  loadLookImage,
  saveLookImage,
} from "@/lib/image-store";
import {
  createEmptyWorld,
  detectWorldLookConflicts,
  isWorldConfigured,
  WORLD_PRESETS,
} from "@/lib/world";
import type {
  CharacterLookSpec,
  CharacterLookVersion,
  CharacterProfile,
  LookArtStyle,
  LookBackgroundMode,
  LookCameraView,
  LookFraming,
  LookPose,
  LookRemixReference,
  StoryProject,
} from "@/types/story";

interface CharacterLookStudioProps {
  story: StoryProject;
  character: CharacterProfile;
  onUpdateCharacter: (characterId: string, patch: Partial<CharacterProfile>) => void;
  onJumpToWorld?: () => void;
  stageOpenOnDesktop?: boolean;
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

export function CharacterLookStudio({
  story,
  character,
  onUpdateCharacter,
  onJumpToWorld,
  stageOpenOnDesktop = false,
}: CharacterLookStudioProps) {
  const spec = useMemo(() => normalizeSpec(character.lookSpec), [character.lookSpec]);
  const versions = useMemo(() => character.lookVersions ?? [], [character.lookVersions]);
  const world = story.world ?? createEmptyWorld();
  const worldReady = isWorldConfigured(world);
  const worldPreset = WORLD_PRESETS[world.settingPreset] ?? WORLD_PRESETS.custom;
  const worldConflicts = useMemo(() => detectWorldLookConflicts(world, spec), [world, spec]);

  const [aiStatus, setAiStatus] = useState<{
    checked: boolean;
    configured: boolean;
    model: string;
  }>({ checked: false, configured: false, model: "gemini-2.5-flash-image" });

  const [bumpMode, setBumpMode] = useState<"minor" | "major">("minor");
  const [versionLabel, setVersionLabel] = useState("");
  const [directEditText, setDirectEditText] = useState("");
  const [renderMode, setRenderMode] = useState<"fresh" | "refine">("fresh");
  const [baseAnchorId, setBaseAnchorId] = useState<string>("");
  const [remixRefs, setRemixRefs] = useState<LookRemixReference[]>([]);
  const [generating, setGenerating] = useState(false);
  const [generatingStatus, setGeneratingStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [showOverrideInput, setShowOverrideInput] = useState(
    Boolean(spec.worldConflictOverride?.trim()),
  );

  // Full-resolution cache from IndexedDB for versions of this character
  const [fullImages, setFullImages] = useState<Record<string, string>>({});
  const [inspectVersionId, setInspectVersionId] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  // Reset transient controls when switching characters
  useEffect(() => {
    setRemixRefs([]);
    setDirectEditText("");
    setBaseAnchorId("");
    setError(null);
    setInspectVersionId(null);
  }, [character.id]);

  // Probe server AI availability once
  useEffect(() => {
    let cancelled = false;
    fetch("/api/character-look")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { aiConfigured?: boolean; model?: string } | null) => {
        if (!cancelled && data) {
          setAiStatus({
            checked: true,
            configured: Boolean(data.aiConfigured),
            model: data.model ?? "gemini-2.5-flash-image",
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAiStatus((prev) => ({ ...prev, checked: true, configured: false }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load full-resolution renders from IndexedDB for versions
  useEffect(() => {
    let cancelled = false;
    const keysToLoad = versions
      .filter((v) => v.imageStorageKey && !fullImages[v.id])
      .map((v) => ({ id: v.id, key: v.imageStorageKey! }));

    if (keysToLoad.length === 0) return;
    void Promise.all(
      keysToLoad.map(async ({ id, key }) => {
        const data = await loadLookImage(key);
        return { id, data };
      }),
    ).then((results) => {
      if (cancelled) return;
      const loaded: Record<string, string> = {};
      for (const item of results) {
        if (item.data) loaded[item.id] = item.data;
      }
      if (Object.keys(loaded).length > 0) {
        setFullImages((prev) => ({ ...prev, ...loaded }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [versions, fullImages]);

  const nextVersion = useMemo(
    () => computeNextLookVersion(versions, bumpMode),
    [versions, bumpMode],
  );

  const activeVersion = useMemo(() => {
    if (versions.length === 0) return null;
    return (
      versions.find((v) => v.id === character.activeLookVersionId) ??
      [...versions].reverse().find((v) => v.thumbnailDataUrl) ??
      versions[versions.length - 1] ??
      null
    );
  }, [versions, character.activeLookVersionId]);

  const inspectedVersion = useMemo(
    () => versions.find((v) => v.id === inspectVersionId) ?? null,
    [versions, inspectVersionId],
  );

  const activeImageSrc = activeVersion
    ? (fullImages[activeVersion.id] ?? activeVersion.thumbnailDataUrl)
    : null;

  const inspectedImageSrc = inspectedVersion
    ? (fullImages[inspectedVersion.id] ?? inspectedVersion.thumbnailDataUrl)
    : null;

  const imageVersions = useMemo(
    () => versions.filter((v) => Boolean(v.thumbnailDataUrl || fullImages[v.id])),
    [versions, fullImages],
  );

  // Explicit base anchor for Refine / Direct Edit / 3D Turnaround (prevents blind multi-hop chains)
  const baseVersion = useMemo(() => {
    if (baseAnchorId) {
      const explicit = imageVersions.find((v) => v.id === baseAnchorId);
      if (explicit) return explicit;
    }
    return activeVersion;
  }, [baseAnchorId, imageVersions, activeVersion]);

  // Estimate how many chained img2img hops deep a version is so we can warn before quality decays
  const baseChainDepth = useMemo(() => {
    if (!baseVersion) return 0;
    let depth = 0;
    let current: CharacterLookVersion | undefined = baseVersion;
    const seen = new Set<string>();
    while (current && current.remixRefs.length > 0 && depth < 12) {
      const parentId: string | undefined = current.remixRefs[0]?.versionId;
      if (!parentId || seen.has(parentId)) break;
      seen.add(parentId);
      depth++;
      current = versions.find((v) => v.id === parentId);
    }
    return depth;
  }, [baseVersion, versions]);

  const compiledPrompt = useMemo(
    () =>
      buildCharacterLookPrompt({
        character,
        storyTitle: story.title,
        storyGenre: story.genre,
        world,
        spec,
        remixRefs,
        editInstruction: directEditText.trim() || undefined,
        baseVersionLabel:
          baseVersion &&
          activeImageSrc &&
          (renderMode === "refine" || Boolean(directEditText.trim()))
            ? baseVersion.version
            : undefined,
      }),
    [
      character,
      story.title,
      story.genre,
      world,
      spec,
      remixRefs,
      directEditText,
      baseVersion,
      activeImageSrc,
      renderMode,
    ],
  );

  function updateSpec(patch: Partial<CharacterLookSpec>) {
    onUpdateCharacter(character.id, {
      lookSpec: {
        ...spec,
        ...patch,
      },
    });
  }

  function appendSpecValue(
    field: "clothingStyle" | "distinctiveDetails" | "lightingMood",
    suggestion: string,
  ) {
    const current = (spec[field] ?? "").trim();
    if (!current) {
      updateSpec({ [field]: suggestion });
      return;
    }
    if (current.toLowerCase().includes(suggestion.toLowerCase())) return;
    updateSpec({ [field]: `${current}; ${suggestion}` });
  }

  function apply3dModelingPreset() {
    updateSpec({
      framing: "full_body",
      pose: "t_pose",
      backgroundMode: "no_background",
    });
  }

  const is3dPresetActive =
    spec.framing === "full_body" &&
    (spec.pose === "t_pose" || spec.pose === "a_pose") &&
    spec.backgroundMode === "no_background";

  function addVersionToRemix(version: CharacterLookVersion) {
    setRemixRefs((prev) => {
      if (prev.some((r) => r.versionId === version.id)) return prev;
      if (prev.length >= 4) return prev;
      return [
        ...prev,
        {
          versionId: version.id,
          versionLabel: version.version,
          takeWhat: "",
        },
      ];
    });
  }

  function updateRemixTakeWhat(versionId: string, takeWhat: string) {
    setRemixRefs((prev) => prev.map((r) => (r.versionId === versionId ? { ...r, takeWhat } : r)));
  }

  function appendRemixPreset(versionId: string, preset: string) {
    setRemixRefs((prev) =>
      prev.map((r) => {
        if (r.versionId !== versionId) return r;
        const current = r.takeWhat.trim();
        if (current.toLowerCase().includes(preset.toLowerCase())) return r;
        return { ...r, takeWhat: current ? `${current}, ${preset}` : preset };
      }),
    );
  }

  function removeRemixRef(versionId: string) {
    setRemixRefs((prev) => prev.filter((r) => r.versionId !== versionId));
  }

  async function resolveVersionImage(version: CharacterLookVersion): Promise<string | null> {
    if (fullImages[version.id]) return fullImages[version.id]!;
    if (version.imageStorageKey) {
      const loaded = await loadLookImage(version.imageStorageKey);
      if (loaded) return loaded;
    }
    return version.thumbnailDataUrl ?? null;
  }

  async function commitNewVersion(params: {
    rawImageDataUrl: string | null;
    promptUsed: string;
    source: "ai" | "upload" | "blueprint";
    model: string;
    specUsed: CharacterLookSpec;
    customLabel?: string;
    lineageRefs?: LookRemixReference[];
    notes?: string;
    makeActive?: boolean;
  }) {
    const versionId = `look-${crypto.randomUUID().slice(0, 8)}`;
    let thumbnailDataUrl: string | null = null;
    let imageStorageKey: string | null = null;

    if (params.rawImageDataUrl) {
      const { fullDataUrl, thumbnailDataUrl: thumb } = await compressPortraitDataUrl(
        params.rawImageDataUrl,
      );
      thumbnailDataUrl = thumb;
      imageStorageKey = `${character.id}:${versionId}`;
      await saveLookImage(imageStorageKey, fullDataUrl);
      setFullImages((prev) => ({ ...prev, [versionId]: fullDataUrl }));
    }

    const viewShort = LOOK_CAMERA_VIEW_META[params.specUsed.cameraView].shortLabel;
    const poseShort =
      params.specUsed.pose !== "natural"
        ? ` · ${LOOK_POSE_META[params.specUsed.pose].shortLabel}`
        : "";
    const bgShort = params.specUsed.backgroundMode === "no_background" ? " · No BG" : "";

    const defaultLabel =
      params.customLabel?.trim() ||
      versionLabel.trim() ||
      (remixRefs.length > 0
        ? `Remix (${remixRefs.map((r) => r.versionLabel).join(" + ")})`
        : `${viewShort}${poseShort}${bgShort}`);

    const entry: CharacterLookVersion = {
      id: versionId,
      version: nextVersion.version,
      major: nextVersion.major,
      minor: nextVersion.minor,
      label: defaultLabel,
      promptUsed: params.promptUsed,
      specSnapshot: { ...params.specUsed },
      remixRefs: params.lineageRefs ?? remixRefs.map((r) => ({ ...r })),
      thumbnailDataUrl,
      imageStorageKey,
      source: params.source,
      model: params.model,
      notes: params.notes ?? "",
      createdAt: new Date().toISOString(),
    };

    const nextList = [...versions, entry];
    const shouldActivate = params.makeActive ?? Boolean(thumbnailDataUrl);
    onUpdateCharacter(character.id, {
      lookVersions: nextList,
      activeLookVersionId: shouldActivate ? entry.id : character.activeLookVersionId,
    });
    setVersionLabel("");
  }

  async function runAiRender(options?: {
    specOverride?: Partial<CharacterLookSpec>;
    editInstruction?: string;
    useActiveAsBase?: boolean;
    customLabel?: string;
    makeActive?: boolean;
  }) {
    setGenerating(true);
    setError(null);

    const effectiveSpec: CharacterLookSpec = {
      ...spec,
      ...(options?.specOverride ?? {}),
    };
    const editNote = (options?.editInstruction ?? "").trim();
    const targetBase = baseVersion ?? activeVersion;
    const attachBase =
      Boolean(targetBase) &&
      (options?.useActiveAsBase ?? (renderMode === "refine" || Boolean(editNote)));

    const statusTag = options?.customLabel || nextVersion.version;
    setGeneratingStatus(`Rendering ${statusTag}...`);

    try {
      let baseReference: {
        versionId: string;
        versionLabel: string;
        imageDataUrl: string | null;
      } | null = null;

      if (attachBase && targetBase) {
        const baseImg = await resolveVersionImage(targetBase);
        if (baseImg) {
          baseReference = {
            versionId: targetBase.id,
            versionLabel: targetBase.version,
            imageDataUrl: baseImg,
          };
        }
      }

      const resolvedRemixRefs = await Promise.all(
        remixRefs.map(async (ref) => {
          const match = versions.find((v) => v.id === ref.versionId);
          const img = match ? await resolveVersionImage(match) : null;
          return {
            versionId: ref.versionId,
            versionLabel: ref.versionLabel,
            takeWhat: ref.takeWhat.trim() || "overall visual likeness",
            imageDataUrl: img,
          };
        }),
      );

      const response = await fetch("/api/character-look", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyTitle: story.title,
          storyGenre: story.genre,
          world,
          character: {
            name: character.name || "Unnamed Character",
            role: character.role,
            gender: character.gender ?? "",
            archetype: character.archetype ?? "",
            enneagram: character.enneagram ?? {
              type: null,
              wing: null,
              instinct: "",
              customNotes: "",
            },
          },
          spec: effectiveSpec,
          remixRefs: resolvedRemixRefs,
          editInstruction: editNote,
          baseReference,
        }),
      });

      const payload = (await response.json()) as {
        imageDataUrl?: string;
        promptUsed?: string;
        model?: string;
        modelNote?: string;
        error?: string;
      };

      if (!response.ok || !payload.imageDataUrl) {
        setError(payload.error ?? "Could not generate character render.");
        return;
      }

      const lineageRefs: LookRemixReference[] = [
        ...(baseReference
          ? [
              {
                versionId: baseReference.versionId,
                versionLabel: baseReference.versionLabel,
                takeWhat: editNote
                  ? `Direct update: ${editNote}`
                  : `Turnaround (${LOOK_CAMERA_VIEW_META[effectiveSpec.cameraView].shortLabel} · ${LOOK_POSE_META[effectiveSpec.pose].shortLabel})`,
              },
            ]
          : []),
        ...remixRefs.filter((r) => r.versionId !== baseReference?.versionId),
      ];

      await commitNewVersion({
        rawImageDataUrl: payload.imageDataUrl,
        promptUsed: payload.promptUsed ?? compiledPrompt,
        source: "ai",
        model: payload.model ?? aiStatus.model,
        specUsed: effectiveSpec,
        customLabel: options?.customLabel,
        lineageRefs,
        notes: editNote || payload.modelNote || "",
        makeActive: options?.makeActive ?? true,
      });

      if (!attachBase) {
        setBaseAnchorId("");
      }

      if (editNote && !options?.specOverride) {
        setDirectEditText("");
      }
    } catch {
      setError("Network error while calling /api/character-look.");
    } finally {
      setGenerating(false);
      setGeneratingStatus("");
    }
  }

  async function handleDirectEditSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!directEditText.trim() || generating) return;
    await runAiRender({
      editInstruction: directEditText.trim(),
      useActiveAsBase: true,
      customLabel:
        directEditText.trim().length > 28
          ? `${directEditText.trim().slice(0, 26)}...`
          : directEditText.trim(),
      makeActive: true,
    });
  }

  async function handleQuickTurnaround(view: LookCameraView, poseOverride?: LookPose) {
    const anchor = baseVersion ?? activeVersion;
    if (!anchor || generating) return;

    // Pin the turnaround anchor so generating Back -> Left Side -> Right Side all stay
    // 1 hop from the same hero reference even as each new angle auto-selects on the Stage.
    if (!baseAnchorId) {
      setBaseAnchorId(anchor.id);
    }

    const poseToUse = poseOverride ?? spec.pose;
    const viewLabel = LOOK_CAMERA_VIEW_META[view].shortLabel;
    const poseLabel = poseToUse !== "natural" ? ` (${LOOK_POSE_META[poseToUse].shortLabel})` : "";
    const bgLabel = spec.backgroundMode === "no_background" ? " · No BG" : "";

    // Do NOT overwrite the main Studio Camera Angle dropdown when clicking a one-off
    // turnaround button, so subsequent Clean Fresh Renders stay on your chosen angle (e.g. Front).
    await runAiRender({
      specOverride: {
        framing: "full_body",
        cameraView: view,
        pose: poseToUse,
      },
      editInstruction: "",
      useActiveAsBase: true,
      customLabel: `${viewLabel}${poseLabel}${bgLabel}`,
      makeActive: true,
    });
  }

  async function handleDownloadVersion(version: CharacterLookVersion, transparent: boolean) {
    const src = await resolveVersionImage(version);
    if (!src) return;
    setExportingId(`${version.id}:${transparent ? "alpha" : "raw"}`);
    try {
      const outputUrl = transparent ? await exportTransparentPngDataUrl(src) : src;
      const snap = normalizeSpec(version.specSnapshot);
      const baseName = sanitizeFilename(character.name || "character");
      const suffix = `${version.version}-${snap.cameraView}-${snap.pose}${transparent ? "-transparent" : ""}`;
      const ext = outputUrl.startsWith("data:image/png") ? "png" : "jpg";
      const link = document.createElement("a");
      link.href = outputUrl;
      link.download = `${baseName}-${suffix}.${ext}`;
      link.click();
    } finally {
      setExportingId(null);
    }
  }

  async function handleUploadReference(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file (PNG, JPEG, or WebP).");
      return;
    }
    setError(null);
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Read failed"));
      reader.readAsDataURL(file);
    });

    await commitNewVersion({
      rawImageDataUrl: dataUrl,
      promptUsed: compiledPrompt,
      source: "upload",
      model: "Uploaded Reference",
      specUsed: spec,
    });
  }

  async function handleSaveBlueprint() {
    setError(null);
    await commitNewVersion({
      rawImageDataUrl: null,
      promptUsed: compiledPrompt,
      source: "blueprint",
      model: "Look Blueprint",
      specUsed: spec,
    });
  }

  function handleLoadSpecsFromVersion(version: CharacterLookVersion) {
    onUpdateCharacter(character.id, {
      lookSpec: normalizeSpec(version.specSnapshot),
    });
  }

  function handleSetActiveVersion(versionId: string) {
    onUpdateCharacter(character.id, { activeLookVersionId: versionId });
  }

  function handleUpdateVersionMeta(versionId: string, patch: Partial<CharacterLookVersion>) {
    onUpdateCharacter(character.id, {
      lookVersions: versions.map((v) => (v.id === versionId ? { ...v, ...patch } : v)),
    });
  }

  function handleDeleteVersion(version: CharacterLookVersion) {
    if (version.imageStorageKey) {
      void deleteLookImage(version.imageStorageKey);
    }
    const remaining = versions.filter((v) => v.id !== version.id);
    const nextActive =
      character.activeLookVersionId === version.id
        ? ([...remaining].reverse().find((v) => v.thumbnailDataUrl)?.id ?? null)
        : character.activeLookVersionId;

    onUpdateCharacter(character.id, {
      lookVersions: remaining,
      activeLookVersionId: nextActive,
    });
    setRemixRefs((prev) => prev.filter((r) => r.versionId !== version.id));
    if (inspectVersionId === version.id) {
      setInspectVersionId(null);
    }
  }

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(compiledPrompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  }

  const activeSpecSnap = activeVersion ? normalizeSpec(activeVersion.specSnapshot) : null;
  const inspectedSpecSnap = inspectedVersion ? normalizeSpec(inspectedVersion.specSnapshot) : null;

  return (
    <section
      id="codex-look"
      className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-4"
    >
      {/* Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-sky-500/20 font-mono text-[11px] font-bold text-sky-300">
              3
            </span>
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <Palette className="h-3.5 w-3.5" />
              Character Look Studio &amp; 3D Turnaround Archive
            </h3>
            {aiStatus.checked && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                  aiStatus.configured
                    ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                    : "border-slate-600/40 bg-slate-800/60 text-slate-400"
                }`}
              >
                {aiStatus.configured ? `AI Ready (${aiStatus.model})` : "Blueprint / Upload Mode"}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Renders full-body character sheets by default. Direct iterative updates, generate Front
            / Side / Back T-Pose turnarounds with No Background, and export PNGs for 3D modeling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={apply3dModelingPreset}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              is3dPresetActive
                ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                : "border-[#263149] bg-[#141A29] text-slate-200 hover:border-emerald-400/60 hover:text-emerald-200"
            }`}
          >
            <Box className="h-3.5 w-3.5 text-emerald-400" />
            3D T-Pose + No BG
          </button>
          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#263149] bg-[#141A29] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-indigo-400/60 hover:text-white transition-colors"
          >
            {copiedPrompt ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied Prompt
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Prompt
              </>
            )}
          </button>
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void handleUploadReference(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#263149] bg-[#141A29] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/60 transition-colors"
          >
            <Upload className="h-3.5 w-3.5 text-sky-400" />
            Upload Look
          </button>
        </div>
      </div>

      {/* Active World Alignment Banner */}
      {worldReady ? (
        <div
          style={{
            borderColor: `${worldPreset.accent}40`,
            backgroundColor: `${worldPreset.accent}10`,
          }}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Globe className="h-3.5 w-3.5 shrink-0" style={{ color: worldPreset.accent }} />
            <span className="font-semibold text-slate-100">World Active: {worldPreset.label}</span>
            {(world.name || world.planetOrRealm || world.timePeriod) && (
              <span className="text-slate-300 truncate">
                ·{" "}
                {[world.name, world.planetOrRealm, world.timePeriod]
                  .filter(Boolean)
                  .slice(0, 2)
                  .join(" · ")}
              </span>
            )}
            <span className="hidden md:inline text-[11px] text-slate-400">
              — curated wardrobe, props &amp; conflict checks active
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {spec.artStyle !== worldPreset.recommendedArtStyle && (
              <button
                type="button"
                onClick={() => updateSpec({ artStyle: worldPreset.recommendedArtStyle })}
                className="rounded-lg border border-white/15 bg-black/25 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-black/40 transition-colors"
              >
                Use {LOOK_ART_STYLE_META[worldPreset.recommendedArtStyle].shortLabel} Style
              </button>
            )}
            {onJumpToWorld && (
              <button
                type="button"
                onClick={onJumpToWorld}
                className="text-[11px] font-semibold text-indigo-300 hover:text-indigo-200 transition-colors"
              >
                Edit World -&gt;
              </button>
            )}
          </div>
        </div>
      ) : (
        onJumpToWorld && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#263149] bg-[#0B0F18] px-3.5 py-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              Set your story&apos;s <strong className="text-slate-200">World</strong> (setting,
              planet, time period) to unlock curated attire picks &amp; automatic conflict warnings.
            </span>
            <button
              type="button"
              onClick={onJumpToWorld}
              className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 shrink-0"
            >
              Open World Designer -&gt;
            </button>
          </div>
        )
      )}

      {/* Main Studio Body: On xl+ with Character Stage open, controls take full width cleanly; on smaller screens, inline preview appears on the left */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
        {/* Inline Active Full-Body Preview (shown on < xl OR if user collapsed the Character Stage) */}
        <div
          className={`${stageOpenOnDesktop ? "xl:hidden" : "xl:col-span-4"} flex flex-col gap-3`}
        >
          <div className="relative aspect-[3/4] max-h-[62dvh] w-full overflow-hidden rounded-2xl border border-[#242F47] bg-[#070A11] flex items-center justify-center">
            {activeImageSrc ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeImageSrc}
                  alt={`${character.name} active look (${activeVersion?.version})`}
                  className="h-full w-full object-contain"
                />
                <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1">
                  {activeSpecSnap && (
                    <>
                      <span className="rounded-md bg-black/75 backdrop-blur px-1.5 py-0.5 text-[10px] font-medium text-slate-200">
                        {LOOK_FRAMING_META[activeSpecSnap.framing].shortLabel}
                      </span>
                      <span className="rounded-md bg-black/75 backdrop-blur px-1.5 py-0.5 text-[10px] font-medium text-sky-200">
                        {LOOK_CAMERA_VIEW_META[activeSpecSnap.cameraView].shortLabel}
                      </span>
                      {activeSpecSnap.pose !== "natural" && (
                        <span className="rounded-md bg-emerald-500/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                          {LOOK_POSE_META[activeSpecSnap.pose].shortLabel}
                        </span>
                      )}
                      {activeSpecSnap.backgroundMode === "no_background" && (
                        <span className="rounded-md bg-indigo-500/85 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          No BG
                        </span>
                      )}
                    </>
                  )}
                </div>

                <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                  {activeVersion && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void handleDownloadVersion(
                            activeVersion,
                            activeSpecSnap?.backgroundMode === "no_background",
                          )
                        }
                        title={
                          activeSpecSnap?.backgroundMode === "no_background"
                            ? "Download Transparent PNG for 3D modeling"
                            : "Download image"
                        }
                        className="rounded-lg bg-black/70 p-1.5 text-slate-200 hover:bg-emerald-600 hover:text-white transition-colors"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectVersionId(activeVersion.id)}
                        aria-label="Inspect full look"
                        className="rounded-lg bg-black/70 p-1.5 text-slate-200 hover:bg-indigo-600 hover:text-white transition-colors"
                      >
                        <Expand className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : (
              <div className="p-6 text-center space-y-2.5">
                <div
                  style={{ borderColor: `${character.color}40` }}
                  className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border bg-[#121828]"
                >
                  <ImagePlus className="h-6 w-6 text-slate-400" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-200">No Full-Body Render Yet</p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Craft {character.name || "your character"}&apos;s features, then render a
                    full-body look (head-to-toe) or upload a reference image.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Look Controls Column */}
        <div
          className={`${
            stageOpenOnDesktop ? "xl:col-span-12" : "xl:col-span-8"
          } flex flex-col justify-between space-y-4`}
        >
          {/* Direct Update + 3D Turnaround Side-by-Side Action Strip */}
          {activeVersion && activeImageSrc && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <form
                onSubmit={(e) => void handleDirectEditSubmit(e)}
                className="rounded-xl border border-indigo-500/35 bg-indigo-950/25 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-200">
                    <Wand2 className="h-3.5 w-3.5 text-indigo-400" />
                    Direct Update to {baseVersion?.version ?? activeVersion.version}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {imageVersions.length > 1 && (
                      <select
                        aria-label="Choose base version for edits and turnarounds"
                        value={baseVersion?.id ?? ""}
                        onChange={(e) => setBaseAnchorId(e.target.value)}
                        className="rounded border border-[#2C3754] bg-[#0B0F18] px-1.5 py-0.5 font-mono text-[10px] text-indigo-200 focus:border-indigo-400 focus:outline-none"
                      >
                        {[...imageVersions].reverse().map((v) => (
                          <option key={v.id} value={v.id}>
                            Base: {v.version}
                          </option>
                        ))}
                      </select>
                    )}
                    <span className="font-mono text-[10px] text-slate-400">
                      -&gt; {nextVersion.version}
                    </span>
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={directEditText}
                  onChange={(e) => setDirectEditText(e.target.value)}
                  placeholder='e.g. "Remove the jacket, make her shirt a dirty light-grey, add worn lace-up boots"'
                  className="w-full resize-none rounded-lg border border-[#28334D] bg-[#0B0F18] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!directEditText.trim() || generating}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors"
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {generatingStatus || "Applying update..."}
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      Apply Direct Update ({nextVersion.version})
                    </>
                  )}
                </button>
              </form>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-3 flex flex-col justify-between space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-200">
                    <RotateCw className="h-3.5 w-3.5 text-emerald-400" />
                    3D Turnaround from {baseVersion?.version ?? activeVersion.version}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {LOOK_POSE_META[spec.pose].shortLabel} ·{" "}
                    {LOOK_BACKGROUND_META[spec.backgroundMode].shortLabel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleQuickTurnaround("front", "t_pose")}
                    className="rounded-lg border border-emerald-500/35 bg-[#0B0F18] px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/15 disabled:opacity-40 transition-colors"
                  >
                    Front (T-Pose)
                  </button>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleQuickTurnaround("back")}
                    className="rounded-lg border border-[#263149] bg-[#0B0F18] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 disabled:opacity-40 transition-colors"
                  >
                    Back View (180°)
                  </button>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleQuickTurnaround("side_left")}
                    className="rounded-lg border border-[#263149] bg-[#0B0F18] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 disabled:opacity-40 transition-colors"
                  >
                    Left Side (90°)
                  </button>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleQuickTurnaround("side_right")}
                    className="rounded-lg border border-[#263149] bg-[#0B0F18] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 disabled:opacity-40 transition-colors"
                  >
                    Right Side (90°)
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 leading-snug">
                  Locks identity &amp; outfit from {baseVersion?.version ?? activeVersion.version}.
                  Pick a sharp base version above to avoid multi-edit blur.
                </p>
              </div>
            </div>
          )}

          {/* Generation-Decay Guardrail Notice when chaining 3+ image-to-image hops */}
          {baseVersion && baseChainDepth >= 3 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-950/25 px-3.5 py-2 text-[11px] text-amber-100">
              <span>
                <strong>Quality Tip:</strong>{" "}
                <span className="font-mono text-amber-200">{baseVersion.version}</span> is{" "}
                {baseChainDepth} image-edits deep — chaining too many passes softens skin &amp;
                contrast. Run a <strong>Clean Fresh Pass</strong> below for a razor-sharp new hero
                base, or pick an earlier sharp base version.
              </span>
              <button
                type="button"
                disabled={generating}
                onClick={() => {
                  setRenderMode("fresh");
                  setBumpMode("major");
                  void runAiRender({
                    useActiveAsBase: false,
                    editInstruction: "",
                    customLabel: `Fresh ${LOOK_CAMERA_VIEW_META[spec.cameraView].shortLabel}`,
                    makeActive: true,
                  });
                }}
                className="rounded-lg bg-amber-500/20 border border-amber-400/45 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30 transition-colors shrink-0"
              >
                Clean Fresh Pass ({computeNextLookVersion(versions, "major").version})
              </button>
            </div>
          )}
          {/* Row 1: Style + Framing / View / Pose / Background Controls */}
          <div className="rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3.5 space-y-3">
            <div className="space-y-1.5">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Visual Rendering Style
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(LOOK_ART_STYLE_META) as LookArtStyle[]).map((styleKey) => {
                  const meta = LOOK_ART_STYLE_META[styleKey];
                  const active = spec.artStyle === styleKey;
                  return (
                    <button
                      key={styleKey}
                      type="button"
                      onClick={() => updateSpec({ artStyle: styleKey })}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-sky-400/60 bg-sky-500/20 text-sky-100"
                          : "border-[#232D42] bg-[#101522] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-[#1A2132]">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Framing
                </label>
                <select
                  aria-label="Character framing"
                  value={spec.framing}
                  onChange={(e) => updateSpec({ framing: e.target.value as LookFraming })}
                  className="w-full rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                >
                  {(Object.keys(LOOK_FRAMING_META) as LookFraming[]).map((k) => (
                    <option key={k} value={k}>
                      {LOOK_FRAMING_META[k].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Camera Angle
                </label>
                <select
                  aria-label="Camera angle"
                  value={spec.cameraView}
                  onChange={(e) => updateSpec({ cameraView: e.target.value as LookCameraView })}
                  className="w-full rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                >
                  {(Object.keys(LOOK_CAMERA_VIEW_META) as LookCameraView[]).map((k) => (
                    <option key={k} value={k}>
                      {LOOK_CAMERA_VIEW_META[k].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Pose
                </label>
                <select
                  aria-label="Character pose"
                  value={spec.pose}
                  onChange={(e) => updateSpec({ pose: e.target.value as LookPose })}
                  className="w-full rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                >
                  {(Object.keys(LOOK_POSE_META) as LookPose[]).map((k) => (
                    <option key={k} value={k}>
                      {LOOK_POSE_META[k].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Background
                </label>
                <select
                  aria-label="Background mode"
                  value={spec.backgroundMode}
                  onChange={(e) =>
                    updateSpec({ backgroundMode: e.target.value as LookBackgroundMode })
                  }
                  className="w-full rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                >
                  {(Object.keys(LOOK_BACKGROUND_META) as LookBackgroundMode[]).map((k) => (
                    <option key={k} value={k}>
                      {LOOK_BACKGROUND_META[k].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 2-Column Appearance Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Age Range</label>
              <input
                type="text"
                value={spec.ageRange}
                onChange={(e) => updateSpec({ ageRange: e.target.value })}
                placeholder="e.g. Late 20s, weathered early 50s..."
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Build, Height &amp; Posture
              </label>
              <input
                type="text"
                value={spec.buildAndHeight}
                onChange={(e) => updateSpec({ buildAndHeight: e.target.value })}
                placeholder="e.g. Wiry and tall, guarded shoulders..."
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Face, Eyes &amp; Expression
              </label>
              <input
                type="text"
                value={spec.faceAndFeatures}
                onChange={(e) => updateSpec({ faceAndFeatures: e.target.value })}
                placeholder="e.g. Sharp jaw, amber eyes, faint scar..."
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Hair</label>
              <input
                type="text"
                value={spec.hair}
                onChange={(e) => updateSpec({ hair: e.target.value })}
                placeholder="e.g. Dark auburn loose twist, silver temples..."
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[11px] font-medium text-slate-400">
                  Wardrobe, Footwear &amp; Silhouette
                </label>
                {worldReady && (
                  <span className="text-[10px] text-slate-500">
                    Curated for {worldPreset.shortLabel} — click to apply
                  </span>
                )}
              </div>
              <input
                type="text"
                value={spec.clothingStyle}
                onChange={(e) => updateSpec({ clothingStyle: e.target.value })}
                placeholder={
                  worldReady
                    ? `e.g. ${worldPreset.curatedWardrobe[0] ?? "Weathered travel coat & boots"}...`
                    : "e.g. Dirty light-grey henley, worn cargo trousers, scuffed leather boots..."
                }
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
              {worldReady && worldPreset.curatedWardrobe.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {worldPreset.curatedWardrobe.map((item) => {
                    const included = spec.clothingStyle.toLowerCase().includes(item.toLowerCase());
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => appendSpecValue("clothingStyle", item)}
                        className={`rounded-md border px-2 py-0.5 text-[10px] transition-colors text-left ${
                          included
                            ? "border-sky-400/55 bg-sky-500/20 text-sky-100"
                            : "border-[#20293D] bg-[#0B0F18] text-slate-400 hover:border-sky-400/45 hover:text-slate-200"
                        }`}
                      >
                        + {item}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-slate-400">
                Distinctive Details / Props
              </label>
              <input
                type="text"
                value={spec.distinctiveDetails}
                onChange={(e) => updateSpec({ distinctiveDetails: e.target.value })}
                placeholder={
                  worldReady
                    ? `e.g. ${worldPreset.curatedProps[0] ?? "Signature prop"}...`
                    : "e.g. Brass caliper, ink-stained fingers, signet ring..."
                }
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
              {worldReady && worldPreset.curatedProps.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {worldPreset.curatedProps.slice(0, 4).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => appendSpecValue("distinctiveDetails", item)}
                      className="rounded-md border border-[#20293D] bg-[#0B0F18] px-2 py-0.5 text-[10px] text-slate-400 hover:border-sky-400/45 hover:text-slate-200 transition-colors text-left"
                    >
                      + {item}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-slate-400">
                Lighting &amp; Atmosphere{" "}
                {spec.backgroundMode !== "world_scene" && (
                  <span className="text-[10px] text-slate-500">(Neutral studio when No BG)</span>
                )}
              </label>
              <input
                type="text"
                value={spec.lightingMood}
                onChange={(e) => updateSpec({ lightingMood: e.target.value })}
                placeholder={
                  worldReady
                    ? `e.g. ${worldPreset.curatedLighting[0] ?? "Atmospheric light"}...`
                    : "e.g. Warm gaslight rim glow, misty harbor twilight..."
                }
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
              {worldReady &&
                spec.backgroundMode === "world_scene" &&
                worldPreset.curatedLighting.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {worldPreset.curatedLighting.slice(0, 3).map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => updateSpec({ lightingMood: item })}
                        className="rounded-md border border-[#20293D] bg-[#0B0F18] px-2 py-0.5 text-[10px] text-slate-400 hover:border-sky-400/45 hover:text-slate-200 transition-colors text-left"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Extra Art Direction
              </label>
              <input
                type="text"
                value={spec.extraPrompt}
                onChange={(e) => updateSpec({ extraPrompt: e.target.value })}
                placeholder="Any extra proportions, palette, or texture notes..."
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Live World Consistency Conflict Detector */}
          {worldConflicts.length > 0 && (
            <div className="rounded-xl border border-amber-500/45 bg-amber-950/30 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                  <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                  World Conflict Detected ({worldConflicts.length})
                </span>
                {spec.worldConflictOverride?.trim() ? (
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    Intentional Contrast Noted
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowOverrideInput((prev) => !prev)}
                    className="text-[11px] font-medium text-amber-300 hover:text-amber-100 underline"
                  >
                    {showOverrideInput
                      ? "Hide exception note"
                      : "It's intentional — explain contrast"}
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {worldConflicts.map((conflict) => (
                  <div
                    key={conflict.id}
                    className="rounded-lg border border-amber-500/25 bg-[#0B0F18]/80 p-2.5 space-y-1.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-amber-100">
                        {conflict.fieldLabel}: &ldquo;{conflict.matchedText}&rdquo; —{" "}
                        {conflict.title}
                      </span>
                      {conflict.quickReplacement && (
                        <button
                          type="button"
                          onClick={() =>
                            updateSpec({
                              clothingStyle: conflict.quickReplacement!,
                              worldConflictOverride: "",
                            })
                          }
                          className="rounded-md bg-amber-500/20 border border-amber-400/45 px-2.5 py-1 text-[10px] font-semibold text-amber-100 hover:bg-amber-500/30 transition-colors shrink-0"
                        >
                          Swap for {worldPreset.shortLabel} Attire
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{conflict.reason}</p>
                    <p className="text-[11px] text-amber-200/85">{conflict.suggestion}</p>
                  </div>
                ))}
              </div>

              {(showOverrideInput || Boolean(spec.worldConflictOverride?.trim())) && (
                <div className="pt-1">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-amber-200/80 mb-1">
                    Intentional Story Contrast (Sent to AI Renderer)
                  </label>
                  <input
                    type="text"
                    value={spec.worldConflictOverride ?? ""}
                    onChange={(e) => updateSpec({ worldConflictOverride: e.target.value })}
                    placeholder="e.g. She grew up inside an untouched underground corporate bunker and wears her last pressed suit..."
                    className="w-full rounded-lg border border-amber-500/35 bg-[#0B0F18] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* Cross-Version Remix Recipe Tray */}
          {remixRefs.length > 0 && (
            <div className="rounded-xl border border-indigo-500/35 bg-indigo-950/25 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-200">
                  <Layers className="h-3.5 w-3.5 text-indigo-400" />
                  Cross-Version Remix Recipe ({remixRefs.length}/4)
                </span>
                <button
                  type="button"
                  onClick={() => setRemixRefs([])}
                  className="text-[11px] text-slate-400 hover:text-slate-200"
                >
                  Clear Remix
                </button>
              </div>
              <div className="space-y-2">
                {remixRefs.map((ref) => {
                  const sourceVersion = versions.find((v) => v.id === ref.versionId);
                  return (
                    <div
                      key={ref.versionId}
                      className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-[#27324A] bg-[#0B0F18] p-2.5"
                    >
                      <div className="flex items-center gap-2 shrink-0">
                        {sourceVersion?.thumbnailDataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={sourceVersion.thumbnailDataUrl}
                            alt={ref.versionLabel}
                            className="h-9 w-7 rounded object-cover border border-[#2E3B56]"
                          />
                        ) : (
                          <span className="flex h-9 w-7 items-center justify-center rounded border border-[#2E3B56] bg-[#141A29] font-mono text-[10px] text-slate-400">
                            BP
                          </span>
                        )}
                        <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-indigo-200">
                          {ref.versionLabel}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <input
                          type="text"
                          value={ref.takeWhat}
                          onChange={(e) => updateRemixTakeWhat(ref.versionId, e.target.value)}
                          placeholder={`What to take from ${ref.versionLabel}? (e.g. hair and intense eyes)`}
                          className="w-full rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-1">
                          {REMIX_ELEMENT_PRESETS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => appendRemixPreset(ref.versionId, preset)}
                              className="rounded border border-[#222B3F] bg-[#121725] px-1.5 py-0.5 text-[10px] text-slate-400 hover:border-indigo-400/50 hover:text-indigo-200 transition-colors"
                            >
                              + {preset}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeRemixRef(ref.versionId)}
                        aria-label={`Remove ${ref.versionLabel} from remix`}
                        className="self-start sm:self-center rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Render Action Bar */}
          <div className="rounded-xl border border-[#242F47] bg-[#0B0F18] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-[#263149] bg-[#121725] p-0.5">
                <button
                  type="button"
                  onClick={() => setBumpMode("minor")}
                  className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                    bumpMode === "minor"
                      ? "bg-indigo-500/25 text-indigo-200"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Iterate ({computeNextLookVersion(versions, "minor").version})
                </button>
                <button
                  type="button"
                  onClick={() => setBumpMode("major")}
                  className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors ${
                    bumpMode === "major"
                      ? "bg-sky-500/25 text-sky-200"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  New Direction ({computeNextLookVersion(versions, "major").version})
                </button>
              </div>

              <input
                type="text"
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                placeholder={`Label for ${nextVersion.version} (optional)...`}
                className="flex-1 min-w-[150px] rounded-lg border border-[#242E44] bg-[#121725] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />

              <button
                type="button"
                onClick={() => void handleSaveBlueprint()}
                disabled={generating}
                title="Save the current look attributes and compiled prompt as a version without calling the AI API"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#28344E] bg-[#141B2D] px-3 py-2 text-xs font-medium text-slate-200 hover:border-indigo-400/60 transition-colors"
              >
                Save Blueprint
              </button>

              <button
                type="button"
                disabled={generating}
                onClick={() => void runAiRender()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-sky-600 px-4 py-2 text-xs font-semibold text-white hover:from-indigo-500 hover:to-sky-500 disabled:opacity-50 transition-all shadow-md shadow-indigo-950/50"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {generatingStatus || `Rendering ${nextVersion.version}...`}
                  </>
                ) : (
                  <>
                    <Wand2 className="h-3.5 w-3.5" />
                    {remixRefs.length > 0
                      ? `Render Remix ${nextVersion.version}`
                      : renderMode === "fresh"
                        ? `Clean Fresh ${LOOK_CAMERA_VIEW_META[spec.cameraView].shortLabel} ${nextVersion.version}`
                        : `Refine ${baseVersion?.version ?? ""} (${LOOK_CAMERA_VIEW_META[spec.cameraView].shortLabel}) -> ${nextVersion.version}`}
                  </>
                )}
              </button>
            </div>

            {baseVersion && activeImageSrc && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1A2132]">
                <div className="inline-flex items-center rounded-lg border border-[#263149] bg-[#121725] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setRenderMode("fresh")}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      renderMode === "fresh"
                        ? "bg-emerald-500/20 text-emerald-200"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Clean Fresh Pass (Sharpest)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenderMode("refine")}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                      renderMode === "refine"
                        ? "bg-indigo-500/25 text-indigo-200"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Refine From {baseVersion.version}
                  </button>
                </div>
                <span className="text-[10px] text-slate-400">
                  {renderMode === "fresh"
                    ? "Generates a brand-new HD pass from your specs — zero inherited blur or layering."
                    : `Uses ${baseVersion.version} as visual reference to preserve likeness.`}
                </span>
              </div>
            )}

            {!aiStatus.configured && aiStatus.checked && (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                To render AI looks directly in Story Time, add{" "}
                <code className="rounded bg-[#131926] px-1 py-0.5 font-mono text-[10px] text-sky-300">
                  GEMINI_API_KEY
                </code>{" "}
                to{" "}
                <code className="rounded bg-[#131926] px-1 py-0.5 font-mono text-[10px] text-sky-300">
                  .env.local
                </code>{" "}
                and restart the dev server.
              </p>
            )}

            {error && (
              <div className="rounded-lg border border-rose-500/35 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stored Version Archive Gallery */}
      <div className="border-t border-[#1E2638] pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <History className="h-3.5 w-3.5 text-indigo-400" />
            Stored Look Versions &amp; Turnaround Sheets ({versions.length})
          </h4>
          {versions.length > 0 && (
            <span className="text-[11px] text-slate-400">
              Click <strong>+ Remix</strong> on multiple versions to blend features, or download
              PNGs for 3D modeling.
            </span>
          )}
        </div>

        {versions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#242E44] bg-[#0B0F18]/60 px-4 py-4 text-xs text-slate-500">
            Every full-body render, direct edit, side/back turnaround, or uploaded reference appears
            here with its exact version tag (v1.0, v1.1, v2.0...) so you can compare, remix, and
            export for 3D modeling.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {[...versions].reverse().map((ver) => {
              const isActive = activeVersion?.id === ver.id;
              const inRemix = remixRefs.some((r) => r.versionId === ver.id);
              const imgSrc = fullImages[ver.id] ?? ver.thumbnailDataUrl;
              const snap = normalizeSpec(ver.specSnapshot);
              const isCutout = snap.backgroundMode === "no_background";

              return (
                <div
                  key={ver.id}
                  className={`flex flex-col rounded-xl border bg-[#0B0F18] overflow-hidden transition-colors ${
                    isActive
                      ? "border-indigo-400/70 ring-1 ring-indigo-400/30"
                      : inRemix
                        ? "border-sky-400/60"
                        : "border-[#20293D] hover:border-[#32405E]"
                  }`}
                >
                  {/* Card Thumbnail (object-contain so full-body & T-pose never crop) */}
                  <button
                    type="button"
                    onClick={() => setInspectVersionId(ver.id)}
                    className="relative aspect-[4/3] w-full bg-[#070A11] overflow-hidden text-left group"
                  >
                    {imgSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imgSrc}
                        alt={`${character.name} ${ver.version}`}
                        className="h-full w-full object-contain group-hover:scale-[1.03] transition-transform duration-200"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-center">
                        <Sparkles className="h-4 w-4 text-slate-500" />
                        <span className="text-[11px] font-medium text-slate-400">
                          Prompt Blueprint
                        </span>
                        <span className="text-[10px] text-slate-500 line-clamp-2">
                          {snap.faceAndFeatures || snap.clothingStyle || "Saved specs"}
                        </span>
                      </div>
                    )}
                    <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1">
                      <span className="rounded-md bg-black/80 backdrop-blur px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {ver.version}
                      </span>
                      {isActive && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-950">
                          <CheckCircle2 className="h-2.5 w-2.5" />
                          Active
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-1.5 right-1.5 flex items-center gap-1">
                      <span className="rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-medium text-slate-200">
                        {LOOK_CAMERA_VIEW_META[snap.cameraView].shortLabel}
                      </span>
                      {snap.pose !== "natural" && (
                        <span className="rounded bg-emerald-500/80 px-1.5 py-0.5 text-[9px] font-bold text-slate-950">
                          {LOOK_POSE_META[snap.pose].shortLabel}
                        </span>
                      )}
                      {isCutout && (
                        <span className="rounded bg-indigo-500/85 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          No BG
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Card Details & Actions */}
                  <div className="flex flex-1 flex-col justify-between p-2.5 space-y-2">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-semibold text-slate-100">
                          {ver.label || ver.version}
                        </span>
                        <InlineConfirm
                          compact
                          title={`Delete ${ver.version}`}
                          confirmLabel="Delete"
                          onConfirm={() => handleDeleteVersion(ver)}
                        />
                      </div>
                      {ver.remixRefs.length > 0 && (
                        <p className="text-[10px] text-indigo-300 line-clamp-1">
                          From {ver.remixRefs.map((r) => r.versionLabel).join(" + ")}
                        </p>
                      )}
                      {ver.notes && (
                        <p className="text-[10px] text-slate-400 line-clamp-2">{ver.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-[#1A2132]">
                      {imgSrc && !isActive && (
                        <button
                          type="button"
                          onClick={() => handleSetActiveVersion(ver.id)}
                          className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                        >
                          Set Active
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => (inRemix ? removeRemixRef(ver.id) : addVersionToRemix(ver))}
                        className={`rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors ${
                          inRemix
                            ? "border-sky-400/60 bg-sky-500/20 text-sky-200"
                            : "border-indigo-500/35 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25"
                        }`}
                      >
                        {inRemix ? "In Remix" : "+ Remix"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLoadSpecsFromVersion(ver)}
                        title="Restore this version's look fields into the editor"
                        className="inline-flex items-center gap-1 rounded-md border border-[#242E44] bg-[#131926] px-2 py-1 text-[10px] font-medium text-slate-300 hover:border-slate-500 hover:text-white transition-colors"
                      >
                        <RefreshCw className="h-2.5 w-2.5" />
                        Load
                      </button>
                      {imgSrc && (
                        <button
                          type="button"
                          onClick={() => void handleDownloadVersion(ver, isCutout)}
                          disabled={exportingId !== null}
                          title={
                            isCutout ? "Download transparent PNG for 3D software" : "Download image"
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-[#242E44] bg-[#131926] px-2 py-1 text-[10px] font-medium text-slate-300 hover:border-emerald-400/60 hover:text-emerald-200 transition-colors"
                        >
                          <Download className="h-2.5 w-2.5" />
                          {isCutout ? "PNG" : "Save"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Shared Modal: Full-Size Look Version Inspector (2-column desktop layout) */}
      <Modal
        open={Boolean(inspectedVersion)}
        onClose={() => setInspectVersionId(null)}
        title={
          inspectedVersion
            ? `${character.name || "Character"} — ${inspectedVersion.version} (${inspectedVersion.label || "Look Study"})`
            : "Look Version"
        }
        subtitle={
          inspectedVersion
            ? `${inspectedVersion.model || inspectedVersion.source} · Saved ${new Date(inspectedVersion.createdAt).toLocaleDateString()}`
            : undefined
        }
        size="xl"
        footer={
          inspectedVersion ? (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <InlineConfirm
                label="Delete Version"
                confirmLabel="Confirm Delete"
                onConfirm={() => handleDeleteVersion(inspectedVersion)}
              />
              <div className="flex flex-wrap items-center gap-2">
                {inspectedImageSrc && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleDownloadVersion(inspectedVersion, false)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#28344E] bg-[#141B2D] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download Image
                    </button>
                    {inspectedSpecSnap?.backgroundMode !== "world_scene" && (
                      <button
                        type="button"
                        onClick={() => void handleDownloadVersion(inspectedVersion, true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        <Scissors className="h-3.5 w-3.5" />
                        Transparent PNG (3D)
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    handleLoadSpecsFromVersion(inspectedVersion);
                    setInspectVersionId(null);
                  }}
                  className="rounded-lg border border-[#28344E] bg-[#141B2D] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-400"
                >
                  Load Specs
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addVersionToRemix(inspectedVersion);
                    setInspectVersionId(null);
                  }}
                  className="rounded-lg border border-indigo-500/40 bg-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30"
                >
                  + Add to Remix
                </button>
                {inspectedImageSrc && activeVersion?.id !== inspectedVersion.id && (
                  <button
                    type="button"
                    onClick={() => handleSetActiveVersion(inspectedVersion.id)}
                    className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Set Active
                  </button>
                )}
              </div>
            </div>
          ) : null
        }
      >
        {inspectedVersion && inspectedSpecSnap && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Left Full-Body Zoomable Preview */}
            <div className="md:col-span-5">
              {inspectedImageSrc ? (
                <ZoomableImage
                  src={inspectedImageSrc}
                  alt={`${character.name} ${inspectedVersion.version}`}
                  className="aspect-[3/4] w-full border border-[#242F47] p-1.5"
                />
              ) : (
                <div className="aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#242F47] bg-[#070A11] flex items-center justify-center p-6 text-center text-xs text-slate-400">
                  Saved prompt blueprint (no image attached).
                </div>
              )}
            </div>

            {/* Right Metadata, Notes & Lineage */}
            <div className="md:col-span-7 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Version Label
                  </label>
                  <input
                    type="text"
                    value={inspectedVersion.label}
                    onChange={(e) =>
                      handleUpdateVersionMeta(inspectedVersion.id, { label: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#242E44] bg-[#0B0F18] px-3 py-1.5 text-xs text-slate-100 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Sheet Configuration
                  </label>
                  <div className="flex flex-wrap gap-1 rounded-lg border border-[#1E263A] bg-[#0B0F18] px-2.5 py-1.5 text-[11px] text-slate-300">
                    <span>{LOOK_FRAMING_META[inspectedSpecSnap.framing].shortLabel}</span>
                    <span>·</span>
                    <span>{LOOK_CAMERA_VIEW_META[inspectedSpecSnap.cameraView].shortLabel}</span>
                    <span>·</span>
                    <span>{LOOK_POSE_META[inspectedSpecSnap.pose].shortLabel}</span>
                    <span>·</span>
                    <span>{LOOK_BACKGROUND_META[inspectedSpecSnap.backgroundMode].shortLabel}</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Writer Notes (What worked in {inspectedVersion.version}?)
                </label>
                <textarea
                  rows={2}
                  value={inspectedVersion.notes}
                  onChange={(e) =>
                    handleUpdateVersionMeta(inspectedVersion.id, { notes: e.target.value })
                  }
                  placeholder="e.g. Love the proportions and dirty grey shirt, boots are spot-on..."
                  className="w-full resize-none rounded-lg border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              {inspectedVersion.remixRefs.length > 0 && (
                <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 p-3 space-y-1">
                  <div className="text-[11px] font-semibold text-indigo-300">
                    Version &amp; Turnaround Lineage
                  </div>
                  {inspectedVersion.remixRefs.map((ref) => (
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
                  Compiled Prompt Snapshot
                </label>
                <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#1E263A] bg-[#090C14] p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                  {inspectedVersion.promptUsed}
                </pre>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
