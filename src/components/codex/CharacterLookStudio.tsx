"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Box,
  Check,
  Copy,
  Dices,
  Download,
  Globe,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Paintbrush,
  PauseCircle,
  PawPrint,
  Pin,
  RotateCw,
  Shirt,
  Sparkles,
  Upload,
  User,
  Wand2,
  X,
} from "lucide-react";
import { StageRenderOverlay } from "@/components/codex/StageRenderOverlay";
import { formatUsd, getModelPricing, type ApiUsageEvent } from "@/lib/api-usage";
import {
  API_USAGE_UPDATED_EVENT,
  loadApiUsagePrefs,
  recordClientUsageEvent,
} from "@/lib/api-usage-client";
import { GENDER_OPTIONS, REMIX_ELEMENT_PRESETS } from "@/lib/constants";
import {
  buildCharacterLookPrompt,
  computeNextLookVersion,
  createEmptyLookSpec,
  formatCameraViewShortLabel,
  LOOK_ART_STYLE_META,
  LOOK_BACKGROUND_META,
  LOOK_CAMERA_VIEW_META,
  LOOK_FRAMING_META,
  LOOK_POSE_META,
} from "@/lib/enneagram";
import {
  compressPortraitDataUrl,
  exportTransparentPngDataUrl,
  loadLookImage,
  saveLookImage,
} from "@/lib/image-store";
import {
  generateRandomCharacterPatch,
  generateRandomLookSpec,
  isCreatureGender,
  RANDOM_AGE_GROUP_OPTIONS,
  type RandomAgeGroup,
  type RandomRollTarget,
} from "@/lib/random-character";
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

export interface LookStudioRenderState {
  generating: boolean;
  generatingStatus: string;
  buttonLabel: string;
  imageGenPaused: boolean;
}

interface CharacterLookStudioProps {
  story: StoryProject;
  character: CharacterProfile;
  remixRefs: LookRemixReference[];
  onChangeRemixRefs: (
    updater: LookRemixReference[] | ((prev: LookRemixReference[]) => LookRemixReference[]),
  ) => void;
  onUpdateCharacter: (characterId: string, patch: Partial<CharacterProfile>) => void;
  onJumpToWorld?: () => void;
  onOpenApiUsage?: () => void;
  onRegisterRenderAction?: (fn: (() => void) | null) => void;
  onRenderStateChange?: (state: LookStudioRenderState) => void;
  rollAgeGroup?: RandomAgeGroup;
  onChangeRollAgeGroup?: (age: RandomAgeGroup) => void;
  stageOpenOnDesktop?: boolean;
  analyzingCastAnchor?: boolean;
  suggestedCastAnchor?: { character: CharacterProfile; version: CharacterLookVersion } | null;
  onPinCastStyleAnchor?: (
    targetChar: CharacterProfile,
    version: CharacterLookVersion,
  ) => Promise<void> | void;
  onClearCastStyleAnchor?: () => void;
  markupGuideDataUrl?: string | null;
  markupDrawMode?: boolean;
  onToggleMarkupDrawMode?: () => void;
  onClearMarkupGuide?: () => void;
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

export function CharacterLookStudio({
  story,
  character,
  remixRefs,
  onChangeRemixRefs,
  onUpdateCharacter,
  onJumpToWorld,
  onOpenApiUsage,
  onRegisterRenderAction,
  onRenderStateChange,
  rollAgeGroup = "adult",
  onChangeRollAgeGroup,
  stageOpenOnDesktop = false,
  analyzingCastAnchor = false,
  suggestedCastAnchor = null,
  onPinCastStyleAnchor,
  onClearCastStyleAnchor,
  markupGuideDataUrl = null,
  markupDrawMode = false,
  onToggleMarkupDrawMode,
  onClearMarkupGuide,
}: CharacterLookStudioProps) {
  const spec = useMemo(() => normalizeSpec(character.lookSpec), [character.lookSpec]);
  const versions = useMemo(() => character.lookVersions ?? [], [character.lookVersions]);
  const world = story.world ?? createEmptyWorld();
  const worldReady = isWorldConfigured(world);
  const worldPreset = WORLD_PRESETS[world.settingPreset] ?? WORLD_PRESETS.custom;
  const worldStyle: LookArtStyle = world.visualStyle ?? worldPreset.recommendedArtStyle;
  const worldStyleMeta = LOOK_ART_STYLE_META[worldStyle] ?? LOOK_ART_STYLE_META.cinematic_portrait;
  const isCreature = isCreatureGender(character.gender);
  const worldConflicts = useMemo(
    () => (isCreature ? [] : detectWorldLookConflicts(world, spec)),
    [isCreature, world, spec],
  );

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
  const [generating, setGenerating] = useState(false);
  const [generatingStatus, setGeneratingStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [imageGenPaused, setImageGenPaused] = useState(false);
  const [useWorldStyleRef, setUseWorldStyleRef] = useState(true);
  const [useCastStyleAnchor, setUseCastStyleAnchor] = useState(true);
  const [showOverrideInput, setShowOverrideInput] = useState(
    Boolean(spec.worldConflictOverride?.trim()),
  );

  const hasCastAnchorForOther = Boolean(
    world.castStyleAnchorDataUrl && world.castStyleAnchorCharacterId !== character.id,
  );
  const castAnchorActiveForFresh = hasCastAnchorForOther && useCastStyleAnchor;
  const isBlendedWorldStyleRef = world.styleReferenceBlend === "blend";
  const castAnchorShortName = useMemo(() => {
    const raw = (world.castStyleAnchorName || "Cast Anchor").trim();
    return raw.replace(/\s*\(v\d+\.\d+\)\s*$/i, "").trim() || "Cast Anchor";
  }, [world.castStyleAnchorName]);

  // Full-resolution cache from IndexedDB for versions of this character
  const [fullImages, setFullImages] = useState<Record<string, string>>({});
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDirectEditText("");
    setBaseAnchorId("");
    setError(null);
  }, [character.id]);

  // Sync Text-Only Mode (AI image pause) from API Usage preferences
  useEffect(() => {
    const syncPrefs = () => setImageGenPaused(loadApiUsagePrefs().imageGenPaused);
    syncPrefs();
    window.addEventListener(API_USAGE_UPDATED_EVENT, syncPrefs);
    return () => window.removeEventListener(API_USAGE_UPDATED_EVENT, syncPrefs);
  }, []);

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

  const activeImageSrc = activeVersion
    ? (fullImages[activeVersion.id] ?? activeVersion.thumbnailDataUrl)
    : null;

  const imageVersions = useMemo(
    () => versions.filter((v) => Boolean(v.thumbnailDataUrl || fullImages[v.id])),
    [versions, fullImages],
  );

  const baseVersion = useMemo(() => {
    if (baseAnchorId) {
      const explicit = imageVersions.find((v) => v.id === baseAnchorId);
      if (explicit) return explicit;
    }
    return activeVersion;
  }, [baseAnchorId, imageVersions, activeVersion]);

  const lockedWardrobeVersion = useMemo(() => {
    if (!character.lockedWardrobeVersionId) return null;
    return imageVersions.find((v) => v.id === character.lockedWardrobeVersionId) ?? null;
  }, [character.lockedWardrobeVersionId, imageVersions]);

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
        customStyleReference:
          useWorldStyleRef && world.styleReferenceDataUrl && renderMode === "fresh"
            ? {
                name: world.styleReferenceName,
                notes: world.styleReferenceNotes,
                blendMode: world.styleReferenceBlend ?? "override",
              }
            : null,
        castStyleAnchor:
          castAnchorActiveForFresh && renderMode === "fresh"
            ? {
                name: world.castStyleAnchorName,
                notes: world.castStyleAnchorNotes,
                isRestyle: false,
              }
            : null,
        lockedWardrobe:
          lockedWardrobeVersion && renderMode === "fresh" && !directEditText.trim()
            ? { versionLabel: lockedWardrobeVersion.version }
            : null,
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
      useWorldStyleRef,
      castAnchorActiveForFresh,
      lockedWardrobeVersion,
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

  function handleRandomizeLook() {
    const nextLook = generateRandomLookSpec(spec, character.gender ?? "", world, rollAgeGroup);
    onUpdateCharacter(character.id, { lookSpec: nextLook });
    setRenderMode("fresh");
  }

  function handleRandomizeByTarget(target: RandomRollTarget) {
    const patch = generateRandomCharacterPatch(character, world, target, rollAgeGroup);
    onUpdateCharacter(character.id, patch);
    setRenderMode("fresh");
  }

  const is3dPresetActive =
    spec.framing === "full_body" &&
    (spec.pose === "t_pose" || spec.pose === "a_pose") &&
    spec.backgroundMode === "no_background";

  function updateRemixTakeWhat(versionId: string, takeWhat: string) {
    onChangeRemixRefs((prev) =>
      prev.map((r) => (r.versionId === versionId ? { ...r, takeWhat } : r)),
    );
  }

  function appendRemixPreset(versionId: string, preset: string) {
    onChangeRemixRefs((prev) =>
      prev.map((r) => {
        if (r.versionId !== versionId) return r;
        const current = r.takeWhat.trim();
        if (current.toLowerCase().includes(preset.toLowerCase())) return r;
        return { ...r, takeWhat: current ? `${current}, ${preset}` : preset };
      }),
    );
  }

  function removeRemixRef(versionId: string) {
    onChangeRemixRefs((prev) => prev.filter((r) => r.versionId !== versionId));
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

    const viewShort = formatCameraViewShortLabel(params.specUsed.cameraView, character.role);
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
    restyleToCastAnchor?: boolean;
    customLabel?: string;
    makeActive?: boolean;
  }) {
    if (imageGenPaused) {
      setError("AI image generation is paused (Text-Only Mode). Resume it in API Usage to render.");
      return;
    }
    setGenerating(true);
    setError(null);

    const effectiveSpec: CharacterLookSpec = {
      ...spec,
      ...(options?.specOverride ?? {}),
    };
    const editNote = (options?.editInstruction ?? "").trim();
    const isRestyle = Boolean(options?.restyleToCastAnchor && world.castStyleAnchorDataUrl);
    const useMarkupGuide = Boolean(
      markupGuideDataUrl && (options?.useActiveAsBase || Boolean(editNote)),
    );
    const targetBase = useMarkupGuide
      ? (activeVersion ?? baseVersion)
      : (baseVersion ?? activeVersion);
    const attachBase =
      Boolean(targetBase) &&
      (options?.useActiveAsBase ??
        (renderMode === "refine" || Boolean(editNote) || isRestyle || useMarkupGuide));

    const statusTag = options?.customLabel || nextVersion.version;
    setGeneratingStatus(
      isRestyle ? `Matching ${castAnchorShortName}'s style...` : `Rendering ${statusTag}...`,
    );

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

      let wardrobeReference: {
        versionId: string;
        versionLabel: string;
        imageDataUrl: string | null;
      } | null = null;

      if (!baseReference && lockedWardrobeVersion) {
        const outfitImg = await resolveVersionImage(lockedWardrobeVersion);
        if (outfitImg) {
          wardrobeReference = {
            versionId: lockedWardrobeVersion.id,
            versionLabel: lockedWardrobeVersion.version,
            imageDataUrl: outfitImg,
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

      const attachCastAnchorImage = Boolean(
        world.castStyleAnchorDataUrl && (isRestyle || (!baseReference && castAnchorActiveForFresh)),
      );

      const castStyleAnchorPayload =
        attachCastAnchorImage ||
        (world.castStyleAnchorDataUrl && world.castStyleAnchorNotes?.trim())
          ? {
              name: world.castStyleAnchorName ?? "",
              notes: world.castStyleAnchorNotes ?? "",
              imageDataUrl: attachCastAnchorImage ? (world.castStyleAnchorDataUrl ?? null) : null,
              isRestyle,
            }
          : null;

      const effectiveViewShort = formatCameraViewShortLabel(
        effectiveSpec.cameraView,
        character.role,
      );
      const operationLabel = options?.customLabel
        ? options.customLabel
        : isRestyle
          ? `Restyle -> ${castAnchorShortName}`
          : editNote
            ? "Direct Update"
            : remixRefs.length > 0
              ? `Remix (${remixRefs.length} refs)`
              : attachBase
                ? `Refine (${effectiveViewShort})`
                : wardrobeReference
                  ? `Fresh (${effectiveViewShort} · Outfit ${wardrobeReference.versionLabel})`
                  : attachCastAnchorImage
                    ? `Fresh (${effectiveViewShort} · Cast Anchor)`
                    : `Clean Fresh (${effectiveViewShort})`;

      // When Cast Style Anchor image is locking the cast pipeline, send World Style Ref notes text ONLY
      // (zero extra image tokens and no scene-vs-studio style conflict). Otherwise send World Style Ref
      // image on fresh passes and notes-only on baseReference turnarounds/edits.
      const worldStyleReference =
        useWorldStyleRef && world.styleReferenceDataUrl
          ? {
              name: world.styleReferenceName ?? "",
              notes: world.styleReferenceNotes ?? "",
              imageDataUrl:
                baseReference || attachCastAnchorImage ? null : world.styleReferenceDataUrl,
              blendMode: world.styleReferenceBlend ?? "override",
            }
          : null;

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
          operationLabel,
          worldStyleReference,
          castStyleAnchor: castStyleAnchorPayload,
          baseReference,
          wardrobeReference,
          markupGuideImageDataUrl: useMarkupGuide && baseReference ? markupGuideDataUrl : null,
        }),
      });

      const rawText = await response.text();
      let payload: {
        imageDataUrl?: string;
        promptUsed?: string;
        model?: string;
        modelNote?: string;
        error?: string;
        usageEvent?: ApiUsageEvent;
      } = {};
      try {
        payload = rawText ? (JSON.parse(rawText) as typeof payload) : {};
      } catch {
        setError(
          `Server returned HTTP ${response.status} (unexpected non-JSON response). Restart pnpm dev and retry.`,
        );
        return;
      }

      if (payload.usageEvent) {
        recordClientUsageEvent(payload.usageEvent);
      }

      if (!response.ok || !payload.imageDataUrl) {
        setError(payload.error ?? `Could not generate character render (HTTP ${response.status}).`);
        return;
      }

      const lineageRefs: LookRemixReference[] = [
        ...(baseReference
          ? [
              {
                versionId: baseReference.versionId,
                versionLabel: baseReference.versionLabel,
                takeWhat: isRestyle
                  ? `Restyled to match ${world.castStyleAnchorName || "Cast Anchor"}${editNote ? ` + ${editNote}` : ""}`
                  : editNote
                    ? `Direct update: ${editNote}`
                    : `Turnaround (${LOOK_CAMERA_VIEW_META[effectiveSpec.cameraView].shortLabel} · ${LOOK_POSE_META[effectiveSpec.pose].shortLabel})`,
              },
            ]
          : wardrobeReference
            ? [
                {
                  versionId: wardrobeReference.versionId,
                  versionLabel: wardrobeReference.versionLabel,
                  takeWhat: `Locked outfit from ${wardrobeReference.versionLabel} (${effectiveViewShort})`,
                },
              ]
            : []),
        ...remixRefs.filter(
          (r) =>
            r.versionId !== baseReference?.versionId &&
            r.versionId !== wardrobeReference?.versionId,
        ),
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
      if (useMarkupGuide && onClearMarkupGuide) {
        onClearMarkupGuide();
      }
    } catch (err: unknown) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setError(
        `Could not reach /api/character-look${detail}. Make sure your dev server (pnpm dev) is running and restart it if it was interrupted.`,
      );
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

    if (!baseAnchorId) {
      setBaseAnchorId(anchor.id);
    }

    const poseToUse = poseOverride ?? spec.pose;
    const viewLabel = LOOK_CAMERA_VIEW_META[view].shortLabel;
    const poseLabel = poseToUse !== "natural" ? ` (${LOOK_POSE_META[poseToUse].shortLabel})` : "";
    const bgLabel = spec.backgroundMode === "no_background" ? " · No BG" : "";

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
    const outputUrl = transparent ? await exportTransparentPngDataUrl(src) : src;
    const snap = normalizeSpec(version.specSnapshot);
    const baseName = sanitizeFilename(character.name || "character");
    const suffix = `${version.version}-${snap.cameraView}-${snap.pose}${transparent ? "-transparent" : ""}`;
    const ext = outputUrl.startsWith("data:image/png") ? "png" : "jpg";
    const link = document.createElement("a");
    link.href = outputUrl;
    link.download = `${baseName}-${suffix}.${ext}`;
    link.click();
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
  const hasRenderedImage = Boolean(activeImageSrc);
  const activeViewLabel = formatCameraViewShortLabel(spec.cameraView, character.role);
  const primaryRenderLabel =
    remixRefs.length > 0
      ? `Render Remix ${nextVersion.version}`
      : renderMode === "fresh"
        ? lockedWardrobeVersion
          ? `Fresh ${activeViewLabel} · Outfit ${lockedWardrobeVersion.version} -> ${nextVersion.version}`
          : `Clean Fresh ${activeViewLabel} ${nextVersion.version}`
        : `Refine ${baseVersion?.version ?? ""} (${activeViewLabel}) -> ${nextVersion.version}`;

  // Expose live render trigger & status to the left Character Stage for the initial v1.0 kick-off
  const latestRunRenderRef = useRef<() => void>(() => {});
  latestRunRenderRef.current = () => {
    void runAiRender();
  };

  useEffect(() => {
    if (!onRegisterRenderAction) return;
    onRegisterRenderAction(() => latestRunRenderRef.current());
    return () => onRegisterRenderAction(null);
  }, [onRegisterRenderAction]);

  useEffect(() => {
    onRenderStateChange?.({
      generating,
      generatingStatus,
      buttonLabel: primaryRenderLabel,
      imageGenPaused,
    });
  }, [onRenderStateChange, generating, generatingStatus, primaryRenderLabel, imageGenPaused]);

  return (
    <section id="codex-look" className="flex h-full min-h-0 flex-col overflow-hidden">
      {/* Main Studio Controls (tightened vertical rhythm so new characters fit cleanly without scrolling) */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 pt-2.5 pb-2">
        <div className="w-full max-w-5xl rounded-2xl border border-[#222B3F] bg-[#101522] p-3 sm:p-3.5 space-y-2.5">
          {/* Compact Studio Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {aiStatus.checked && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    aiStatus.configured
                      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-600/40 bg-slate-800/60 text-slate-400"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      aiStatus.configured ? "bg-emerald-400" : "bg-slate-500"
                    }`}
                  />
                  {aiStatus.configured ? `AI Ready · ${aiStatus.model}` : "Blueprint / Upload Mode"}
                </span>
              )}
              {aiStatus.checked && aiStatus.configured && onOpenApiUsage && (
                <button
                  type="button"
                  onClick={onOpenApiUsage}
                  title="Open Gemini API Usage & Cost Analysis"
                  className="inline-flex items-center gap-1 rounded-full border border-[#263149] bg-[#141A29] px-2.5 py-0.5 font-mono text-[10px] font-medium text-slate-300 hover:border-indigo-400/60 hover:text-indigo-200 transition-colors"
                >
                  <Activity className="h-3 w-3 text-indigo-400" />~
                  {formatUsd(getModelPricing(aiStatus.model).typicalUnitCostUsd)}/img · Usage
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={apply3dModelingPreset}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#263149] bg-[#141A29] px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-indigo-400/60 hover:text-white transition-colors"
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#263149] bg-[#141A29] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-sky-400/60 transition-colors"
              >
                <Upload className="h-3.5 w-3.5 text-sky-400" />
                Upload
              </button>
            </div>
          </div>

          {/* Text-Only Mode Banner (when user paused AI image calls in API Usage) */}
          {imageGenPaused && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-950/25 px-3.5 py-2 text-xs text-amber-100">
              <span className="inline-flex items-center gap-2">
                <PauseCircle className="h-4 w-4 text-amber-300 shrink-0" />
                <span>
                  <strong>Text-Only Mode Active</strong> — AI image generation is paused. You can
                  still craft text descriptions, save look blueprints, copy prompts, or upload art.
                </span>
              </span>
              {onOpenApiUsage && (
                <button
                  type="button"
                  onClick={onOpenApiUsage}
                  className="rounded-lg border border-amber-400/45 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30 transition-colors shrink-0"
                >
                  Manage in API Usage
                </button>
              )}
            </div>
          )}

          {/* Active World Alignment Banner */}
          {worldReady ? (
            <div
              style={{
                borderColor: `${worldPreset.accent}40`,
                backgroundColor: `${worldPreset.accent}10`,
              }}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <Globe className="h-3.5 w-3.5 shrink-0" style={{ color: worldPreset.accent }} />
                <span className="font-semibold text-slate-100">World: {worldPreset.label}</span>
                <span className="rounded bg-black/30 border border-white/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-200">
                  Style: {worldStyleMeta.shortLabel}
                </span>
                {world.castStyleAnchorDataUrl ? (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100">
                    <button
                      type="button"
                      onClick={() => {
                        if (hasCastAnchorForOther) {
                          setUseCastStyleAnchor((prev) => !prev);
                        }
                      }}
                      title={
                        !hasCastAnchorForOther
                          ? "This character is your story's Cast Style Anchor — other characters match their exact look"
                          : useCastStyleAnchor
                            ? "Cast Style Anchor is LOCKED for this character — click to mute for this render"
                            : "Cast Style Anchor is muted for this character — click to re-enable"
                      }
                      className={`inline-flex items-center gap-1.5 transition-opacity ${
                        hasCastAnchorForOther && !useCastStyleAnchor
                          ? "opacity-55 line-through"
                          : ""
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={world.castStyleAnchorDataUrl}
                        alt={world.castStyleAnchorName || "Cast anchor"}
                        className="h-3.5 w-3.5 rounded-sm object-cover object-top"
                      />
                      <Pin className="h-2.5 w-2.5 text-amber-300" />
                      <span>
                        Cast Anchor: {world.castStyleAnchorName || "Pinned"}
                        {analyzingCastAnchor ? " · Calibrating..." : ""}
                      </span>
                    </button>
                    {onClearCastStyleAnchor && (
                      <button
                        type="button"
                        onClick={onClearCastStyleAnchor}
                        title="Unpin Cast Style Anchor"
                        className="ml-0.5 rounded p-0.5 text-amber-200/80 hover:bg-black/30 hover:text-white"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </span>
                ) : (
                  suggestedCastAnchor &&
                  onPinCastStyleAnchor && (
                    <button
                      type="button"
                      onClick={() =>
                        void onPinCastStyleAnchor(
                          suggestedCastAnchor.character,
                          suggestedCastAnchor.version,
                        )
                      }
                      title={`Lock every character in this story to ${suggestedCastAnchor.character.name || "this character"}'s exact visual style`}
                      className="inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-100 hover:bg-amber-500/25 transition-colors"
                    >
                      <Pin className="h-2.5 w-2.5 text-amber-300" />
                      Lock Cast Style to {suggestedCastAnchor.character.name || "Rendered Cast"}
                    </button>
                  )
                )}
                {world.styleReferenceDataUrl && (
                  <button
                    type="button"
                    onClick={() => setUseWorldStyleRef((prev) => !prev)}
                    title={
                      castAnchorActiveForFresh
                        ? "Cast Style Anchor leads fresh renders; World Style DNA still informs palette & world tone"
                        : useWorldStyleRef
                          ? "World Style Reference image is active for fresh renders — click to mute for this character"
                          : "World Style Reference image is muted — click to re-enable"
                    }
                    className={`inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                      useWorldStyleRef
                        ? castAnchorActiveForFresh
                          ? "border-indigo-400/30 bg-indigo-500/10 text-indigo-200/80"
                          : "border-indigo-400/50 bg-indigo-500/20 text-indigo-100"
                        : "border-white/10 bg-black/25 text-slate-400 line-through"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={world.styleReferenceDataUrl}
                      alt={world.styleReferenceName || "Style ref"}
                      className="h-3.5 w-3.5 rounded-sm object-cover"
                    />
                    {isBlendedWorldStyleRef
                      ? `Blend: ${LOOK_ART_STYLE_META[spec.artStyle].shortLabel} + ${world.styleReferenceName || "Custom"}`
                      : `Ref: ${world.styleReferenceName || "Custom"}`}
                  </button>
                )}
                {lockedWardrobeVersion && (
                  <span
                    title={`Outfit locked to ${lockedWardrobeVersion.version} — Clean Fresh passes keep this exact wardrobe while freely rotating into your chosen 3/4 stance or pose`}
                    className="inline-flex items-center gap-1 rounded-md border border-fuchsia-400/55 bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-100"
                  >
                    {lockedWardrobeVersion.thumbnailDataUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={lockedWardrobeVersion.thumbnailDataUrl}
                        alt={lockedWardrobeVersion.version}
                        className="h-3.5 w-3.5 rounded-sm object-cover object-center"
                      />
                    )}
                    <Lock className="h-2.5 w-2.5 text-fuchsia-300" />
                    Outfit: {lockedWardrobeVersion.version}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCharacter(character.id, { lockedWardrobeVersionId: null })
                      }
                      title="Unlock outfit"
                      className="ml-0.5 rounded p-0.5 text-fuchsia-200/80 hover:bg-black/30 hover:text-white"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                )}
                {world.fashionReferenceNotes?.trim() && (
                  <button
                    type="button"
                    onClick={onJumpToWorld}
                    title={`World Fashion Direction active (wardrobe only — preserves your art style): ${world.fashionReferenceNotes.trim()}`}
                    className="inline-flex items-center gap-1 rounded-md border border-fuchsia-400/45 bg-fuchsia-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 transition-colors"
                  >
                    <Shirt className="h-2.5 w-2.5 text-fuchsia-300" />
                    Fashion: {world.fashionReferenceName || "Custom"}
                  </button>
                )}
                {(world.name || world.planetOrRealm || world.timePeriod) && (
                  <span className="text-slate-300 truncate">
                    ·{" "}
                    {[world.name, world.planetOrRealm, world.timePeriod]
                      .filter(Boolean)
                      .slice(0, 2)
                      .join(" · ")}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {spec.artStyle !== worldStyle && (
                  <button
                    type="button"
                    onClick={() => updateSpec({ artStyle: worldStyle })}
                    className="rounded-lg border border-white/15 bg-black/25 px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:bg-black/40 transition-colors"
                  >
                    Match World ({worldStyleMeta.shortLabel})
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
                  Set your story&apos;s <strong className="text-slate-200">World</strong> to unlock
                  curated attire picks &amp; conflict checks.
                </span>
                <button
                  type="button"
                  onClick={onJumpToWorld}
                  className="text-xs font-semibold text-emerald-300 hover:text-emerald-200 shrink-0"
                >
                  World Designer -&gt;
                </button>
              </div>
            )
          )}

          {/* Main Studio Body */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Inline Active Preview + Compact Filmstrip (shown ONLY on < xl OR when left Character Stage is collapsed) */}
            <div
              className={`${stageOpenOnDesktop ? "xl:hidden" : "xl:col-span-4"} flex flex-col gap-2.5`}
            >
              <div className="relative aspect-[3/4] max-h-[58dvh] w-full overflow-hidden rounded-2xl border border-[#242F47] bg-[#070A11] flex items-center justify-center">
                <StageRenderOverlay generating={generating} statusText={generatingStatus} />
                {activeImageSrc ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeImageSrc}
                      alt={`${character.name} active look (${activeVersion?.version})`}
                      className={`h-full w-full object-contain transition-opacity duration-300 ${
                        generating ? "opacity-65" : "opacity-100"
                      }`}
                    />
                    {activeVersion && (
                      <div className="absolute top-2 right-2 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void handleDownloadVersion(
                              activeVersion,
                              activeSpecSnap?.backgroundMode === "no_background",
                            )
                          }
                          title="Download image"
                          className="rounded-lg bg-black/70 p-1.5 text-slate-200 hover:bg-emerald-600 hover:text-white transition-colors"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="p-6 text-center space-y-2">
                    <ImagePlus className="mx-auto h-6 w-6 text-slate-500" />
                    <p className="text-xs text-slate-400">
                      No render yet — craft or randomize a look.
                    </p>
                  </div>
                )}
              </div>

              {versions.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {[...versions].reverse().map((ver) => (
                    <button
                      key={ver.id}
                      type="button"
                      onClick={() =>
                        onUpdateCharacter(character.id, { activeLookVersionId: ver.id })
                      }
                      className={`relative h-12 w-9 shrink-0 overflow-hidden rounded-md border bg-[#070A11] ${
                        activeVersion?.id === ver.id
                          ? "border-indigo-400"
                          : "border-[#232D42] opacity-75"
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
                        <span className="font-mono text-[8px] text-slate-500">BP</span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 bg-black/80 text-center font-mono text-[8px] text-white">
                        {ver.version}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Look Controls Column */}
            <div
              className={`${
                stageOpenOnDesktop ? "xl:col-span-12" : "xl:col-span-8"
              } flex flex-col space-y-3.5`}
            >
              {/* Direct Update + 3D Turnaround Action Strip (when an active render exists) */}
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
                        {onToggleMarkupDrawMode && (
                          <button
                            type="button"
                            onClick={onToggleMarkupDrawMode}
                            title="Paint a bright green placement guide directly on the character stage (with Face Zoom!) for 100% accurate scar/birthmark/prop placement"
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                              markupDrawMode
                                ? "border-emerald-400 bg-emerald-500/30 text-emerald-100"
                                : markupGuideDataUrl
                                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                                  : "border-[#2C3754] bg-[#0B0F18] text-slate-300 hover:border-emerald-400/50 hover:text-emerald-200"
                            }`}
                          >
                            <Paintbrush className="h-2.5 w-2.5 text-emerald-300" />
                            {markupDrawMode
                              ? "Drawing..."
                              : markupGuideDataUrl
                                ? "Green Guide ✓"
                                : "Draw Guide"}
                          </button>
                        )}
                        {markupGuideDataUrl && onClearMarkupGuide && (
                          <button
                            type="button"
                            onClick={onClearMarkupGuide}
                            title="Clear painted green guide"
                            className="rounded p-0.5 text-emerald-300/80 hover:bg-black/30 hover:text-white"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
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
                      placeholder={
                        markupGuideDataUrl
                          ? 'Describe what goes along your green guide (e.g. "Move the dark birthmark to follow the green guide line cleanly")'
                          : 'e.g. "Move the birthmark from her right hairline down to her left jaw" — or click Draw Guide to paint the exact path'
                      }
                      className="w-full resize-none rounded-lg border border-[#28334D] bg-[#0B0F18] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="submit"
                        disabled={!directEditText.trim() || generating || imageGenPaused}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40 transition-colors"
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
                      {hasCastAnchorForOther && (
                        <button
                          type="button"
                          disabled={generating || imageGenPaused}
                          onClick={() =>
                            void runAiRender({
                              useActiveAsBase: true,
                              restyleToCastAnchor: true,
                              editInstruction: directEditText.trim(),
                              specOverride: {
                                framing: "full_body",
                                cameraView: spec.cameraView,
                                backgroundMode: "no_background",
                              },
                              customLabel: `Style: ${castAnchorShortName}`,
                              makeActive: true,
                            })
                          }
                          title={`Keep ${character.name || "this character"}'s face & outfit from ${baseVersion?.version ?? activeVersion.version}, and repaint them into ${castAnchorShortName}'s exact rendering style & studio lighting`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2.5 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/30 disabled:opacity-40 transition-colors shrink-0"
                        >
                          <Pin className="h-3.5 w-3.5 text-amber-300" />
                          Restyle -&gt; {castAnchorShortName}
                        </button>
                      )}
                    </div>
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
                        disabled={generating || imageGenPaused}
                        onClick={() => void handleQuickTurnaround("front", "t_pose")}
                        className="rounded-lg border border-emerald-500/35 bg-[#0B0F18] px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/15 disabled:opacity-40 transition-colors"
                      >
                        Front (T-Pose)
                      </button>
                      <button
                        type="button"
                        disabled={generating || imageGenPaused}
                        onClick={() => void handleQuickTurnaround("back")}
                        className="rounded-lg border border-[#263149] bg-[#0B0F18] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 disabled:opacity-40 transition-colors"
                      >
                        Back View (180°)
                      </button>
                      <button
                        type="button"
                        disabled={generating || imageGenPaused}
                        onClick={() => void handleQuickTurnaround("side_left")}
                        className="rounded-lg border border-[#263149] bg-[#0B0F18] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 disabled:opacity-40 transition-colors"
                      >
                        Left Side (90°)
                      </button>
                      <button
                        type="button"
                        disabled={generating || imageGenPaused}
                        onClick={() => void handleQuickTurnaround("side_right")}
                        className="rounded-lg border border-[#263149] bg-[#0B0F18] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200 disabled:opacity-40 transition-colors"
                      >
                        Right Side (90°)
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-snug">
                      Branches 1 hop from {baseVersion?.version ?? activeVersion.version}. Use{" "}
                      <strong className="text-slate-200">+ Remix</strong> under the stage to blend
                      multiple versions.
                    </p>
                  </div>
                </div>
              )}

              {/* Generation-Decay Guardrail Notice */}
              {baseVersion && baseChainDepth >= 3 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-950/25 px-3.5 py-2 text-[11px] text-amber-100">
                  <span>
                    <strong>Quality Tip:</strong>{" "}
                    <span className="font-mono text-amber-200">{baseVersion.version}</span> is{" "}
                    {baseChainDepth} edits deep — run a <strong>Clean Fresh Pass</strong> for crisp
                    HD detail or pick an earlier sharp base.
                  </span>
                  <button
                    type="button"
                    disabled={generating || imageGenPaused}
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

              {/* Subject / Gender + Style + Random Inspiration + Framing / View / Pose / Background */}
              <div className="rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3 space-y-2">
                {/* Subject / Gender Selector (moved directly into Look Studio) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#1A2132]">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Subject / Gender
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {GENDER_OPTIONS.map((option) => {
                        const active =
                          (character.gender ?? "").trim().toLowerCase() === option.toLowerCase();
                        const isCreatureOpt = option === "Creature";
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => onUpdateCharacter(character.id, { gender: option })}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                              active
                                ? isCreatureOpt
                                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100"
                                  : "border-sky-400/60 bg-sky-500/20 text-sky-100"
                                : "border-[#232D42] bg-[#101522] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
                            }`}
                          >
                            {isCreatureOpt && <PawPrint className="h-3 w-3 text-emerald-400" />}
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <input
                    type="text"
                    aria-label="Custom gender or species"
                    value={character.gender ?? ""}
                    onChange={(e) => onUpdateCharacter(character.id, { gender: e.target.value })}
                    placeholder="Custom gender or species..."
                    className="w-full sm:w-48 rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Visual Rendering Style
                    </label>
                    {world.styleReferenceDataUrl && useWorldStyleRef && (
                      <span className="text-[10px] font-medium text-indigo-300">
                        {isBlendedWorldStyleRef
                          ? `Blending ${LOOK_ART_STYLE_META[spec.artStyle].shortLabel} + "${world.styleReferenceName || "Custom"}" (click any preset to adjust blend)`
                          : `Active: World Ref "${world.styleReferenceName || "Custom"}" (overrides presets — click any preset below to switch)`}
                      </span>
                    )}
                  </div>
                  <div
                    className={`flex flex-wrap gap-1.5 transition-opacity ${
                      world.styleReferenceDataUrl && useWorldStyleRef && !isBlendedWorldStyleRef
                        ? "opacity-50 hover:opacity-100"
                        : ""
                    }`}
                  >
                    {(Object.keys(LOOK_ART_STYLE_META) as LookArtStyle[]).map((styleKey) => {
                      const meta = LOOK_ART_STYLE_META[styleKey];
                      const active =
                        (!(world.styleReferenceDataUrl && useWorldStyleRef) ||
                          isBlendedWorldStyleRef) &&
                        spec.artStyle === styleKey;
                      return (
                        <button
                          key={styleKey}
                          type="button"
                          title={meta.tagline}
                          onClick={() => {
                            if (
                              world.styleReferenceDataUrl &&
                              useWorldStyleRef &&
                              !isBlendedWorldStyleRef
                            ) {
                              setUseWorldStyleRef(false);
                            }
                            updateSpec({ artStyle: styleKey });
                          }}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? "border-sky-400/60 bg-sky-500/20 text-sky-100"
                              : "border-[#232D42] bg-[#101522] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
                          }`}
                        >
                          {meta.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  {/* World-Aware Random Roll Strip directly under Visual Rendering Style */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-500/20 bg-indigo-500/8 px-3 py-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                      <Dices className="h-3.5 w-3.5 text-indigo-300 shrink-0" />
                      <div
                        role="group"
                        aria-label="Age group for random rolls"
                        className="inline-flex items-center rounded-md border border-[#28344E] bg-[#0F1422] p-0.5"
                      >
                        {RANDOM_AGE_GROUP_OPTIONS.map((opt) => {
                          const active = rollAgeGroup === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onChangeRollAgeGroup?.(opt.id)}
                              className={`rounded px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                active
                                  ? "bg-indigo-500/30 text-indigo-100"
                                  : "text-slate-400 hover:text-slate-200"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      <span className="hidden xl:inline text-[11px] text-slate-400">
                        {worldReady ? worldPreset.shortLabel : "Random"}:
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRandomizeByTarget("female")}
                        className="inline-flex items-center gap-1 rounded-lg border border-pink-400/35 bg-pink-500/15 px-2.5 py-1 text-[11px] font-semibold text-pink-100 hover:bg-pink-500/25 transition-colors"
                      >
                        <User className="h-3 w-3 text-pink-300" />
                        Random Female
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRandomizeByTarget("male")}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-100 hover:bg-sky-500/25 transition-colors"
                      >
                        <User className="h-3 w-3 text-sky-300" />
                        Random Male
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRandomizeByTarget("creature")}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/25 transition-colors"
                      >
                        <PawPrint className="h-3 w-3 text-emerald-300" />
                        Random Creature
                      </button>
                      <button
                        type="button"
                        onClick={handleRandomizeLook}
                        title="Reroll visual details while keeping current name & gender"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#2A3550] bg-[#131928] px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-indigo-400/60 hover:text-white transition-colors"
                      >
                        <Dices className="h-3 w-3 text-indigo-300" />
                        Look Only
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-[#1A2132]">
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

              {/* Appearance Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    {isCreature ? "Life Stage / Scale" : "Age Range"}
                  </label>
                  <input
                    type="text"
                    value={spec.ageRange}
                    onChange={(e) => updateSpec({ ageRange: e.target.value })}
                    placeholder={
                      isCreature
                        ? "e.g. Mature alpha (~5ft at shoulder), ancient elder..."
                        : "e.g. Late 20s, weathered early 50s..."
                    }
                    className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    {isCreature ? "Anatomy, Scale & Silhouette" : "Build, Height & Posture"}
                  </label>
                  <input
                    type="text"
                    value={spec.buildAndHeight}
                    onChange={(e) => updateSpec({ buildAndHeight: e.target.value })}
                    placeholder={
                      isCreature
                        ? "e.g. Quadrupedal hunter with bony dorsal ridges, 6-limbed..."
                        : "e.g. Wiry and tall, guarded shoulders..."
                    }
                    className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    {isCreature ? "Head, Eyes & Sensory Features" : "Face, Eyes & Expression"}
                  </label>
                  <input
                    type="text"
                    value={spec.faceAndFeatures}
                    onChange={(e) => updateSpec({ faceAndFeatures: e.target.value })}
                    placeholder={
                      isCreature
                        ? "e.g. Sunken amber eyes, cracked keratin snout, mandibles..."
                        : "e.g. Sharp jaw, amber eyes, faint scar..."
                    }
                    className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    {isCreature ? "Hide, Fur, Scales or Carapace" : "Hair"}
                  </label>
                  <input
                    type="text"
                    value={spec.hair}
                    onChange={(e) => updateSpec({ hair: e.target.value })}
                    placeholder={
                      isCreature
                        ? "e.g. Ash-grey bristles, obsidian scales, moss-draped bark..."
                        : "e.g. Dark auburn loose twist, silver temples..."
                    }
                    className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-medium text-slate-400">
                      {isCreature
                        ? "Natural Armor, Harness & Markings"
                        : "Wardrobe, Footwear & Silhouette"}
                    </label>
                    {lockedWardrobeVersion ? (
                      <span className="inline-flex items-center gap-1 rounded bg-fuchsia-500/20 border border-fuchsia-400/45 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-200">
                        <Lock className="h-2.5 w-2.5" />
                        Locked verbatim to {lockedWardrobeVersion.version} (text paused)
                      </span>
                    ) : (
                      worldReady &&
                      !isCreature && (
                        <span className="text-[10px] text-slate-500">
                          Curated for{" "}
                          {(world.fashionCuratedWardrobe?.length ?? 0) > 0
                            ? world.fashionReferenceName || "World Fashion"
                            : worldPreset.shortLabel}{" "}
                          — click to apply
                        </span>
                      )
                    )}
                  </div>
                  <input
                    type="text"
                    value={spec.clothingStyle}
                    onChange={(e) => updateSpec({ clothingStyle: e.target.value })}
                    placeholder={
                      isCreature
                        ? "e.g. Calcified hide plates, broken rusted chain collar, glowing markings..."
                        : worldReady
                          ? `e.g. ${world.fashionCuratedWardrobe?.[0] ?? worldPreset.curatedWardrobe[0] ?? "Weathered travel coat & boots"}...`
                          : "e.g. Dirty light-grey henley, worn cargo trousers, scuffed leather boots..."
                    }
                    className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                  {worldReady &&
                    !isCreature &&
                    ((world.fashionCuratedWardrobe?.length ?? 0) > 0 ||
                      worldPreset.curatedWardrobe.length > 0) && (
                      <div className="flex flex-wrap gap-1">
                        {(world.fashionCuratedWardrobe ?? []).map((item) => {
                          const included = spec.clothingStyle
                            .toLowerCase()
                            .includes(item.toLowerCase());
                          return (
                            <button
                              key={`fashion-${item}`}
                              type="button"
                              onClick={() => appendSpecValue("clothingStyle", item)}
                              className={`rounded-md border px-2 py-0.5 text-[10px] transition-colors text-left ${
                                included
                                  ? "border-fuchsia-400/60 bg-fuchsia-500/25 text-fuchsia-100"
                                  : "border-fuchsia-400/35 bg-fuchsia-500/10 text-fuchsia-200 hover:border-fuchsia-400/60 hover:bg-fuchsia-500/20"
                              }`}
                            >
                              + {item}
                            </button>
                          );
                        })}
                        {(world.fashionCuratedWardrobe?.length ?? 0) === 0 &&
                          worldPreset.curatedWardrobe.map((item) => {
                            const included = spec.clothingStyle
                              .toLowerCase()
                              .includes(item.toLowerCase());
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
                        ? `e.g. ${world.fashionCuratedProps?.[0] ?? worldPreset.curatedProps[0] ?? "Signature prop"}...`
                        : "e.g. Brass caliper, ink-stained fingers, signet ring..."
                    }
                    className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                  {worldReady &&
                    ((world.fashionCuratedProps?.length ?? 0) > 0 ||
                      worldPreset.curatedProps.length > 0) && (
                      <div className="flex flex-wrap gap-1">
                        {(world.fashionCuratedProps?.length ?? 0) > 0
                          ? (world.fashionCuratedProps ?? []).slice(0, 5).map((item) => (
                              <button
                                key={`fprop-${item}`}
                                type="button"
                                onClick={() => appendSpecValue("distinctiveDetails", item)}
                                className="rounded-md border border-fuchsia-400/35 bg-fuchsia-500/10 px-2 py-0.5 text-[10px] text-fuchsia-200 hover:border-fuchsia-400/60 hover:bg-fuchsia-500/20 transition-colors text-left"
                              >
                                + {item}
                              </button>
                            ))
                          : worldPreset.curatedProps.slice(0, 4).map((item) => (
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
                      <span className="text-[10px] text-slate-500">(Neutral when No BG)</span>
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
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          {conflict.reason}
                        </p>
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

              {/* Cross-Version Remix Recipe Tray (fed by "+ Remix" on the Character Stage) */}
              {remixRefs.length > 0 && (
                <div className="rounded-xl border border-indigo-500/35 bg-indigo-950/25 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-200">
                      <Layers className="h-3.5 w-3.5 text-indigo-400" />
                      Cross-Version Remix Recipe ({remixRefs.length}/4)
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeRemixRefs([])}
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
                                className="h-9 w-7 rounded object-contain border border-[#2E3B56] bg-[#070A11]"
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
            </div>
          </div>
        </div>
      </div>

      {/* Permanently Docked Non-Scrolling Render Footer:
          - For brand-new characters on desktop (xl+ with stage open), the initial kick-off render button lives on the left Stage,
            so this bar stays super slim (Save Blueprint + optional error notice) or shows full Render button on smaller screens / when stage is collapsed.
          - Once the character has 1+ renders, the full Render Action Bar stays pinned here — ALWAYS accessible with ZERO scrolling. */}
      <div className="shrink-0 border-t border-[#1E2638] bg-[#0C101A]/95 backdrop-blur px-4 sm:px-5 py-2.5">
        <div className="w-full max-w-5xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {hasRenderedImage || !stageOpenOnDesktop ? (
              <>
                <div className="inline-flex items-center rounded-lg border border-[#263149] bg-[#121725] p-0.5">
                  <button
                    type="button"
                    onClick={() => setBumpMode("minor")}
                    className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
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
                    className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
                      bumpMode === "major"
                        ? "bg-sky-500/25 text-sky-200"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    New Dir ({computeNextLookVersion(versions, "major").version})
                  </button>
                </div>

                <input
                  type="text"
                  value={versionLabel}
                  onChange={(e) => setVersionLabel(e.target.value)}
                  placeholder={`Label for ${nextVersion.version} (optional)...`}
                  className="flex-1 min-w-[130px] rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />

                {baseVersion && activeImageSrc && (
                  <div className="inline-flex items-center rounded-lg border border-[#263149] bg-[#121725] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setRenderMode("fresh")}
                      title="Generates a brand-new HD pass from your specs — zero inherited blur"
                      className={`rounded-md px-2 py-1 font-medium transition-colors ${
                        renderMode === "fresh"
                          ? "bg-emerald-500/20 text-emerald-200"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Clean Fresh
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenderMode("refine")}
                      title={`Uses ${baseVersion.version} as visual reference to preserve likeness`}
                      className={`rounded-md px-2 py-1 font-medium transition-colors ${
                        renderMode === "refine"
                          ? "bg-indigo-500/25 text-indigo-200"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      Refine {baseVersion.version}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleSaveBlueprint()}
                  disabled={generating}
                  title="Save the current look attributes and compiled prompt without calling the AI API"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#28344E] bg-[#141B2D] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-400/60 transition-colors"
                >
                  Save Blueprint
                </button>

                <button
                  type="button"
                  disabled={generating || imageGenPaused}
                  onClick={() => void runAiRender()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:from-indigo-500 hover:to-sky-500 disabled:opacity-50 transition-all shadow-md shadow-indigo-950/50"
                >
                  {imageGenPaused ? (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" />
                      AI Images Paused
                    </>
                  ) : generating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {generatingStatus || `Rendering ${nextVersion.version}...`}
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-3.5 w-3.5" />
                      {primaryRenderLabel}
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <span className="hidden xl:inline text-[11px] text-slate-400">
                  Ready for <strong className="text-slate-200">v1.0</strong> — launch your first
                  render directly on the <strong className="text-sky-300">Character Stage</strong>{" "}
                  to the left, or save a text-only blueprint here.
                </span>
                <div className="flex flex-1 xl:flex-initial items-center justify-end gap-2">
                  <input
                    type="text"
                    value={versionLabel}
                    onChange={(e) => setVersionLabel(e.target.value)}
                    placeholder="Label for v1.0 (optional)..."
                    className="w-44 rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveBlueprint()}
                    disabled={generating}
                    title="Save the current look attributes and compiled prompt without calling the AI API"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#28344E] bg-[#141B2D] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-400/60 transition-colors"
                  >
                    Save Blueprint
                  </button>
                  <button
                    type="button"
                    disabled={generating || imageGenPaused}
                    onClick={() => void runAiRender()}
                    className="xl:hidden inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:from-indigo-500 hover:to-sky-500 disabled:opacity-50 transition-all shadow-md shadow-indigo-950/50"
                  >
                    {imageGenPaused ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" />
                        Paused
                      </>
                    ) : generating ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Rendering...
                      </>
                    ) : (
                      <>
                        <Wand2 className="h-3.5 w-3.5" />
                        {primaryRenderLabel}
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>

          {!aiStatus.configured && aiStatus.checked && (
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Add{" "}
              <code className="rounded bg-[#131926] px-1 py-0.5 font-mono text-[10px] text-sky-300">
                GEMINI_API_KEY
              </code>{" "}
              to{" "}
              <code className="rounded bg-[#131926] px-1 py-0.5 font-mono text-[10px] text-sky-300">
                .env.local
              </code>{" "}
              and restart the dev server to generate AI looks.
            </p>
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-950/40 px-3 py-1.5 text-xs text-rose-200">
              {error}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
