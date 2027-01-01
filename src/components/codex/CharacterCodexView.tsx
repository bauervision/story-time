"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  Link2,
  MapPin,
  Palette,
  Pin,
  Plus,
  Quote,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { CharacterAvatar } from "@/components/codex/CharacterAvatar";
import {
  CharacterLookStudio,
  type LookStudioRenderState,
} from "@/components/codex/CharacterLookStudio";
import { CharacterStagePanel } from "@/components/codex/CharacterStagePanel";
import { EnneagramPanel } from "@/components/codex/EnneagramPanel";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import type { ApiUsageEvent } from "@/lib/api-usage";
import { recordClientUsageEvent } from "@/lib/api-usage-client";
import {
  ARCHETYPE_PRESETS,
  BEAT_TYPE_META,
  CHARACTER_COLORS,
  CHARACTER_ROLE_LABELS,
} from "@/lib/constants";
import { createEmptyLookSpec, formatEnneagramBadge, formatEnneagramName } from "@/lib/enneagram";
import { orderNodesTopologically } from "@/lib/graph";
import { compressStyleReferenceDataUrl, loadLookImage } from "@/lib/image-store";
import {
  generateRandomCharacterPatch,
  type RandomAgeGroup,
  type RandomRollTarget,
} from "@/lib/random-character";
import { isWorldConfigured, WORLD_PRESETS } from "@/lib/world";
import { findCharacterHomeRegions } from "@/lib/world-map";
import type {
  CharacterLookVersion,
  CharacterProfile,
  CharacterRelationship,
  CharacterRole,
  LookRemixReference,
  StoryProject,
  StoryWorld,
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
  onJumpToWorld?: () => void;
  onUpdateWorld?: (patch: Partial<StoryWorld>) => void;
  onJumpToMapRegion?: (mapNodeId?: string, regionId?: string) => void;
  onOpenExampleStory?: () => void;
  onOpenApiUsage?: () => void;
}

type CodexTab = "look" | "identity" | "guardrails";

export function CharacterCodexView({
  story,
  selectedCharacterId,
  onSelectCharacter,
  onAddCharacter,
  onUpdateCharacter,
  onDeleteCharacter,
  onLaunchCheck,
  onJumpToNode,
  onJumpToWorld,
  onUpdateWorld,
  onJumpToMapRegion,
  onOpenExampleStory,
  onOpenApiUsage,
}: CharacterCodexViewProps) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<CodexTab>("look");
  const [newTrait, setNewTrait] = useState("");
  const [relTargetId, setRelTargetId] = useState("");
  const [relLabel, setRelLabel] = useState("");
  const [relDynamic, setRelDynamic] = useState("");
  const [mobileShowDetail, setMobileShowDetail] = useState(Boolean(selectedCharacterId));
  const [stageCollapsed, setStageCollapsed] = useState(false);
  const [remixRefs, setRemixRefs] = useState<LookRemixReference[]>([]);
  const [rollAgeGroup, setRollAgeGroup] = useState<RandomAgeGroup>("adult");
  const [analyzingCastAnchor, setAnalyzingCastAnchor] = useState(false);
  const [markupDrawMode, setMarkupDrawMode] = useState(false);
  const [markupGuideDataUrl, setMarkupGuideDataUrl] = useState<string | null>(null);
  const stageRenderActionRef = useRef<(() => void) | null>(null);
  const [stageRenderStatus, setStageRenderStatus] = useState<LookStudioRenderState>({
    generating: false,
    generatingStatus: "",
    buttonLabel: "Clean Fresh Front v1.0",
    imageGenPaused: false,
  });

  const handleRegisterRenderAction = useCallback((fn: (() => void) | null) => {
    stageRenderActionRef.current = fn;
  }, []);

  const handleTriggerFirstRender = useCallback(() => {
    if (stageRenderActionRef.current) {
      stageRenderActionRef.current();
      return;
    }
    setActiveTab("look");
  }, []);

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
        (c.gender ?? "").toLowerCase().includes(q) ||
        (formatEnneagramName(c.enneagram) ?? "").toLowerCase().includes(q) ||
        (formatEnneagramBadge(c.enneagram) ?? "").toLowerCase().includes(q) ||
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

  // Clear cross-version remix tray & markup guide when switching characters or active version
  useEffect(() => {
    setRemixRefs([]);
    setMarkupDrawMode(false);
    setMarkupGuideDataUrl(null);
  }, [activeCharacter?.id]);

  useEffect(() => {
    setMarkupDrawMode(false);
    setMarkupGuideDataUrl(null);
  }, [activeCharacter?.activeLookVersionId]);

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
    setActiveTab("look");
    setMobileShowDetail(true);
  }

  function applyArchetypePreset(preset: string) {
    if (!activeCharacter) return;
    const current = activeCharacter.archetype.trim();
    if (!current) {
      onUpdateCharacter(activeCharacter.id, { archetype: preset });
      return;
    }
    if (current.toLowerCase().startsWith(preset.toLowerCase())) return;
    const existingParts = current.split(" — ");
    const hook = existingParts.length > 1 ? existingParts.slice(1).join(" — ") : "";
    onUpdateCharacter(activeCharacter.id, {
      archetype: hook ? `${preset} — ${hook}` : preset,
    });
  }

  function handleToggleRemixVersion(version: CharacterLookVersion) {
    setRemixRefs((prev) => {
      if (prev.some((r) => r.versionId === version.id)) {
        return prev.filter((r) => r.versionId !== version.id);
      }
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
    setActiveTab("look");
  }

  function handleLoadSpecsFromVersion(version: CharacterLookVersion) {
    if (!activeCharacter) return;
    onUpdateCharacter(activeCharacter.id, {
      lookSpec: {
        ...createEmptyLookSpec(),
        ...version.specSnapshot,
      },
    });
    setActiveTab("look");
  }

  function handleUpdateVersionMeta(versionId: string, patch: Partial<CharacterLookVersion>) {
    if (!activeCharacter) return;
    onUpdateCharacter(activeCharacter.id, {
      lookVersions: (activeCharacter.lookVersions ?? []).map((v) =>
        v.id === versionId ? { ...v, ...patch } : v,
      ),
    });
  }

  function handleDeleteVersion(deleted: CharacterLookVersion) {
    if (!activeCharacter) return;
    const remaining = (activeCharacter.lookVersions ?? []).filter((v) => v.id !== deleted.id);
    const nextActive =
      activeCharacter.activeLookVersionId === deleted.id
        ? ([...remaining].reverse().find((v) => v.thumbnailDataUrl)?.id ?? null)
        : activeCharacter.activeLookVersionId;
    onUpdateCharacter(activeCharacter.id, {
      lookVersions: remaining,
      activeLookVersionId: nextActive,
      ...(activeCharacter.lockedWardrobeVersionId === deleted.id
        ? { lockedWardrobeVersionId: null }
        : {}),
    });
    setRemixRefs((prev) => prev.filter((r) => r.versionId !== deleted.id));
  }

  const enneaName = activeCharacter ? formatEnneagramName(activeCharacter.enneagram) : null;
  const enneaBadge = activeCharacter ? formatEnneagramBadge(activeCharacter.enneagram) : null;
  const activeHomeRegions = useMemo(
    () => (activeCharacter ? findCharacterHomeRegions(story.worldMap, activeCharacter.id) : []),
    [story.worldMap, activeCharacter],
  );

  // Suggest an existing rendered cast member as Cast Style Anchor if none is pinned yet
  const suggestedCastAnchor = useMemo(() => {
    if (story.world?.castStyleAnchorDataUrl || !activeCharacter) return null;
    for (const candidate of story.characters) {
      if (candidate.id === activeCharacter.id) continue;
      const versions = candidate.lookVersions ?? [];
      const activeVer =
        versions.find((v) => v.id === candidate.activeLookVersionId && v.thumbnailDataUrl) ??
        [...versions].reverse().find((v) => Boolean(v.thumbnailDataUrl));
      if (activeVer) {
        return { character: candidate, version: activeVer };
      }
    }
    return null;
  }, [story.world?.castStyleAnchorDataUrl, story.characters, activeCharacter]);

  const handlePinCastStyleAnchor = useCallback(
    async (targetChar: CharacterProfile, version: CharacterLookVersion) => {
      if (!onUpdateWorld) return;
      const fullRes = version.imageStorageKey ? await loadLookImage(version.imageStorageKey) : null;
      const rawSrc = fullRes ?? version.thumbnailDataUrl;
      if (!rawSrc) return;

      const compressed = await compressStyleReferenceDataUrl(rawSrc);
      const anchorName = `${targetChar.name || "Character"} (${version.version})`;

      onUpdateWorld({
        castStyleAnchorCharacterId: targetChar.id,
        castStyleAnchorVersionId: version.id,
        castStyleAnchorName: anchorName,
        castStyleAnchorDataUrl: compressed,
        castStyleAnchorNotes: "",
      });

      // Silently calibrate exact Rendering Pipeline DNA from the pinned anchor
      setAnalyzingCastAnchor(true);
      try {
        const res = await fetch("/api/world-style-analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageDataUrl: compressed,
            storyTitle: story.title,
            mode: "cast_anchor",
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          analysis?: { styleDescription?: string };
          styleDescription?: string;
          usageEvent?: ApiUsageEvent;
        };
        if (data.usageEvent) {
          recordClientUsageEvent(data.usageEvent);
        }
        const extractedNotes =
          data.analysis?.styleDescription?.trim() || data.styleDescription?.trim() || "";
        if (res.ok && extractedNotes) {
          onUpdateWorld({
            castStyleAnchorNotes: extractedNotes,
          });
        }
      } catch {
        // Non-blocking: visual anchor image still works even if DNA analysis fails/offline.
      } finally {
        setAnalyzingCastAnchor(false);
      }
    },
    [onUpdateWorld, story.title],
  );

  const handleClearCastStyleAnchor = useCallback(() => {
    if (!onUpdateWorld) return;
    onUpdateWorld({
      castStyleAnchorCharacterId: null,
      castStyleAnchorVersionId: null,
      castStyleAnchorName: "",
      castStyleAnchorNotes: "",
      castStyleAnchorDataUrl: null,
    });
  }, [onUpdateWorld]);

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Left Character Roster */}
      <aside
        className={`${
          mobileShowDetail && activeCharacter ? "hidden lg:flex" : "flex"
        } h-full w-full lg:w-[256px] shrink-0 flex-col border-r border-[#1E2638] bg-[#0D111A]`}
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
              placeholder="Filter name, Enneagram, trait..."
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
              const enneaLabel = formatEnneagramName(char.enneagram);
              const enneaDetail = formatEnneagramBadge(char.enneagram);
              const lookCount = char.lookVersions?.length ?? 0;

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
                  className={`w-full rounded-xl border p-3 text-left transition-colors active:scale-[0.99] ${
                    selected
                      ? "text-slate-100"
                      : "border-[#1D2537] bg-[#111623] text-slate-300 hover:border-[#2C3752] hover:bg-[#151C2D]"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <CharacterAvatar character={char} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">
                          {char.name || "Unnamed"}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {beatCount}b
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {char.archetype || CHARACTER_ROLE_LABELS[char.role]}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        {enneaLabel && (
                          <span
                            title={
                              enneaDetail ? `Enneagram ${enneaLabel} (${enneaDetail})` : enneaLabel
                            }
                            className="rounded bg-indigo-500/20 border border-indigo-400/30 px-1.5 py-0.5 text-[11px] font-medium text-indigo-200"
                          >
                            {enneaLabel}
                          </span>
                        )}
                        {char.gender && (
                          <span className="rounded bg-[#0A0E17] px-1.5 py-0.5 text-[10px] text-slate-400">
                            {char.gender}
                          </span>
                        )}
                        {lookCount > 0 && (
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                            {lookCount} {lookCount === 1 ? "look" : "looks"}
                          </span>
                        )}
                        {story.world?.castStyleAnchorCharacterId === char.id &&
                          story.world?.castStyleAnchorDataUrl && (
                            <span
                              title="Pinned as Cast Style Anchor — other characters match this character's exact visual rendering style"
                              className="inline-flex items-center gap-0.5 rounded border border-amber-400/45 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200"
                            >
                              <Pin className="h-2.5 w-2.5" />
                              Style Anchor
                            </span>
                          )}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Center-Left Full-Height Character Stage (xl+ desktop) */}
      {activeCharacter && (
        <CharacterStagePanel
          character={activeCharacter}
          collapsed={stageCollapsed}
          isOnLookTab={activeTab === "look"}
          remixVersionIds={remixRefs.map((r) => r.versionId)}
          onToggleCollapse={() => setStageCollapsed((prev) => !prev)}
          onSelectActiveVersion={(versionId) =>
            onUpdateCharacter(activeCharacter.id, { activeLookVersionId: versionId })
          }
          onToggleRemixVersion={handleToggleRemixVersion}
          onLoadSpecsFromVersion={handleLoadSpecsFromVersion}
          onUpdateVersionMeta={handleUpdateVersionMeta}
          onDeleteVersion={handleDeleteVersion}
          worldShortLabel={
            isWorldConfigured(story.world) && story.world?.settingPreset !== "custom"
              ? WORLD_PRESETS[story.world?.settingPreset ?? "custom"]?.shortLabel
              : undefined
          }
          worldStyleRefName={
            story.world?.styleReferenceDataUrl
              ? story.world.styleReferenceBlend === "blend"
                ? `Blend + ${story.world.styleReferenceName || "Custom"}`
                : story.world.styleReferenceName || "Custom Style"
              : undefined
          }
          castStyleAnchorVersionId={story.world?.castStyleAnchorVersionId ?? null}
          castStyleAnchorName={
            story.world?.castStyleAnchorDataUrl
              ? story.world.castStyleAnchorName || "Cast Anchor"
              : undefined
          }
          castStyleAnchorIsOther={Boolean(
            story.world?.castStyleAnchorDataUrl &&
            story.world.castStyleAnchorCharacterId !== activeCharacter.id,
          )}
          analyzingCastAnchor={analyzingCastAnchor}
          suggestedCastAnchorLabel={
            suggestedCastAnchor ? suggestedCastAnchor.character.name || "Cast Member" : undefined
          }
          onPinAsCastStyleAnchor={
            onUpdateWorld
              ? (ver) => {
                  void handlePinCastStyleAnchor(activeCharacter, ver);
                }
              : undefined
          }
          onClearCastStyleAnchor={onUpdateWorld ? handleClearCastStyleAnchor : undefined}
          onPinSuggestedCastAnchor={
            suggestedCastAnchor && onUpdateWorld
              ? () => {
                  void handlePinCastStyleAnchor(
                    suggestedCastAnchor.character,
                    suggestedCastAnchor.version,
                  );
                }
              : undefined
          }
          lockedWardrobeVersionId={activeCharacter.lockedWardrobeVersionId ?? null}
          onToggleLockWardrobe={(ver) =>
            onUpdateCharacter(activeCharacter.id, {
              lockedWardrobeVersionId:
                activeCharacter.lockedWardrobeVersionId === ver.id ? null : ver.id,
            })
          }
          markupDrawMode={markupDrawMode}
          hasMarkupGuide={Boolean(markupGuideDataUrl)}
          onToggleMarkupDrawMode={() => {
            setMarkupDrawMode((prev) => !prev);
            setActiveTab("look");
          }}
          onChangeMarkupGuide={setMarkupGuideDataUrl}
          stageRenderStatus={stageRenderStatus}
          rollAgeGroup={rollAgeGroup}
          onChangeRollAgeGroup={setRollAgeGroup}
          onUpdateLookSpec={(patch) =>
            onUpdateCharacter(activeCharacter.id, {
              lookSpec: {
                ...createEmptyLookSpec(),
                ...activeCharacter.lookSpec,
                ...patch,
              },
            })
          }
          onUpdateCharacterMeta={(patch) => onUpdateCharacter(activeCharacter.id, patch)}
          onRandomizeCharacter={(target: RandomRollTarget) =>
            onUpdateCharacter(
              activeCharacter.id,
              generateRandomCharacterPatch(activeCharacter, story.world, target, rollAgeGroup),
            )
          }
          onTriggerFirstRender={handleTriggerFirstRender}
          onJumpToLookStudio={() => setActiveTab("look")}
        />
      )}

      {/* Right Pane: Tabbed Character Studio (Header + Tabs pinned, active tab body scrolls only when needed) */}
      <div
        className={`${
          !mobileShowDetail && activeCharacter ? "hidden lg:flex" : "flex"
        } flex-1 min-w-0 h-full flex-col overflow-hidden bg-[#090B10]`}
      >
        {!activeCharacter ? (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <div className="max-w-md space-y-3">
              <h3 className="text-lg font-semibold text-slate-100">Craft Your Story Codex</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Start visually in Look Studio (or roll a random character for inspiration), then
                flesh out their Enneagram psychology, guardrails, and story arc.
              </p>
              <button
                type="button"
                onClick={handleCreateCharacter}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                <UserPlus className="h-4 w-4" />
                Create First Character
              </button>
              {onOpenExampleStory && !story.isExample && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onOpenExampleStory}
                    className="text-xs font-medium text-amber-300/90 hover:text-amber-200 transition-colors"
                  >
                    Or peek at the example cast in &ldquo;The Glass Meridian&rdquo; -&gt;
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Pinned Compact Character Header + 3 Studio Tabs */}
            <div className="shrink-0 border-b border-[#1E2638] bg-[#0C1018] px-4 sm:px-5 pt-3 pb-2.5 space-y-2.5">
              {/* Mobile Back Row */}
              <div className="flex items-center justify-between lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileShowDetail(false)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#242E44] bg-[#121724] px-3 py-1.5 text-xs font-semibold text-slate-200"
                >
                  <ChevronLeft className="h-4 w-4" />
                  All Characters
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchCheck(activeCharacter.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/20 px-3 py-1.5 text-xs font-semibold text-indigo-200"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Test Reaction
                </button>
              </div>

              {/* Compact Name + Color + Quick Actions Row */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 flex-1 min-w-[180px]">
                  <CharacterAvatar character={activeCharacter} size="sm" />
                  <input
                    type="text"
                    value={activeCharacter.name}
                    onChange={(e) =>
                      onUpdateCharacter(activeCharacter.id, { name: e.target.value })
                    }
                    placeholder="Character name..."
                    className="w-full max-w-xs bg-transparent text-base sm:text-lg font-bold text-slate-100 placeholder:text-slate-600 focus:outline-none"
                  />
                  <div className="hidden sm:flex items-center gap-1.5">
                    <span className="rounded-md border border-[#242E44] bg-[#121725] px-2 py-0.5 text-[10px] font-medium text-slate-300">
                      {CHARACTER_ROLE_LABELS[activeCharacter.role]}
                    </span>
                    {enneaName && (
                      <span
                        title={enneaBadge ? `Enneagram ${enneaName} (${enneaBadge})` : enneaName}
                        className="rounded-md border border-indigo-400/35 bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-200"
                      >
                        {enneaName}
                      </span>
                    )}
                    {activeCharacter.gender && (
                      <span className="rounded-md border border-[#242E44] bg-[#121725] px-2 py-0.5 text-[10px] text-slate-400">
                        {activeCharacter.gender}
                      </span>
                    )}
                    {activeHomeRegions.length > 0 && onJumpToMapRegion && (
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToMapRegion(
                            activeHomeRegions[0]!.mapNode.id,
                            activeHomeRegions[0]!.region.id,
                          )
                        }
                        title="View character's homeland on the World Map"
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                      >
                        <MapPin className="h-2.5 w-2.5" />
                        {activeHomeRegions[0]!.region.name}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="hidden sm:flex items-center gap-1 rounded-lg border border-[#242E44] bg-[#0B0F18] px-2 py-1">
                    {CHARACTER_COLORS.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={swatch.name}
                        aria-label={`Set accent color ${swatch.name}`}
                        onClick={() => onUpdateCharacter(activeCharacter.id, { color: swatch.hex })}
                        className={`h-3.5 w-3.5 rounded-full transition-transform ${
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
                    className="hidden lg:inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/20 px-2.5 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/30 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Test Reaction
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

              {/* 3 Focused Character Tabs (Look Studio FIRST!) */}
              <div
                role="tablist"
                aria-label="Character development sections"
                className="inline-flex w-full sm:w-auto items-center gap-1 rounded-xl border border-[#1E2638] bg-[#111624] p-1"
              >
                {(
                  [
                    {
                      id: "look" as const,
                      label: "Look Studio",
                      icon: Palette,
                      badge: remixRefs.length > 0 ? `${remixRefs.length} remix` : undefined,
                    },
                    {
                      id: "identity" as const,
                      label: "Identity & Personality",
                      icon: UserCheck,
                      badge: enneaName ?? undefined,
                    },
                    {
                      id: "guardrails" as const,
                      label: "Guardrails, Arc & Links",
                      icon: ShieldAlert,
                      badge:
                        activeCharacter.relationships.length + characterAppearances.length > 0
                          ? String(
                              activeCharacter.relationships.length + characterAppearances.length,
                            )
                          : undefined,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-indigo-500/20 text-indigo-100 border border-indigo-400/40"
                          : "border border-transparent text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                      {tab.badge && (
                        <span className="hidden md:inline rounded bg-[#0A0E17] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Tab Content Area */}
            {activeTab === "look" ? (
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                <CharacterLookStudio
                  story={story}
                  character={activeCharacter}
                  remixRefs={remixRefs}
                  onChangeRemixRefs={setRemixRefs}
                  onUpdateCharacter={onUpdateCharacter}
                  onJumpToWorld={onJumpToWorld}
                  onOpenApiUsage={onOpenApiUsage}
                  onRegisterRenderAction={handleRegisterRenderAction}
                  onRenderStateChange={setStageRenderStatus}
                  rollAgeGroup={rollAgeGroup}
                  onChangeRollAgeGroup={setRollAgeGroup}
                  stageOpenOnDesktop={!stageCollapsed}
                  analyzingCastAnchor={analyzingCastAnchor}
                  suggestedCastAnchor={suggestedCastAnchor}
                  onPinCastStyleAnchor={onUpdateWorld ? handlePinCastStyleAnchor : undefined}
                  onClearCastStyleAnchor={onUpdateWorld ? handleClearCastStyleAnchor : undefined}
                  markupGuideDataUrl={markupGuideDataUrl}
                  markupDrawMode={markupDrawMode}
                  onToggleMarkupDrawMode={() => {
                    if (stageCollapsed) setStageCollapsed(false);
                    setMarkupDrawMode((prev) => !prev);
                  }}
                  onClearMarkupGuide={() => {
                    setMarkupDrawMode(false);
                    setMarkupGuideDataUrl(null);
                  }}
                />
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
                <div className="w-full max-w-5xl space-y-4 pb-6">
                  {/* TAB 2: CHARACTER IDENTITY & ENNEAGRAM PERSONALITY */}
                  {activeTab === "identity" && (
                    <>
                      <section className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                            Character Identity Foundation
                          </h3>
                          <span className="text-[11px] text-slate-500">
                            Shapes AI Look Studio &amp; Character Check
                          </span>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                          {/* Archetype */}
                          <div className="lg:col-span-8 space-y-2">
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                              Archetype &amp; Character Hook
                            </label>
                            <input
                              type="text"
                              value={activeCharacter.archetype}
                              onChange={(e) =>
                                onUpdateCharacter(activeCharacter.id, { archetype: e.target.value })
                              }
                              placeholder="e.g. Reluctant Hero — Meticulous cartographer torn between loyalty and truth"
                              className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                            />
                            <div className="flex flex-wrap gap-1">
                              {ARCHETYPE_PRESETS.map((preset) => {
                                const matched = activeCharacter.archetype
                                  .toLowerCase()
                                  .includes(preset.toLowerCase());
                                return (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() => applyArchetypePreset(preset)}
                                    className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                                      matched
                                        ? "border-indigo-400/50 bg-indigo-500/20 text-indigo-200"
                                        : "border-[#20293D] bg-[#0B0F18] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
                                    }`}
                                  >
                                    {preset}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Story Role */}
                          <div className="lg:col-span-4 space-y-2">
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                              Story Role
                            </label>
                            <select
                              aria-label="Character role"
                              value={activeCharacter.role}
                              onChange={(e) =>
                                onUpdateCharacter(activeCharacter.id, {
                                  role: e.target.value as CharacterRole,
                                })
                              }
                              className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs font-medium text-slate-100 focus:border-indigo-400 focus:outline-none"
                            >
                              {(Object.keys(CHARACTER_ROLE_LABELS) as CharacterRole[]).map(
                                (role) => (
                                  <option key={role} value={role}>
                                    {CHARACTER_ROLE_LABELS[role]}
                                  </option>
                                ),
                              )}
                            </select>
                            <p className="text-[10px] text-slate-500 leading-relaxed">
                              Defines their narrative gravity across Plot Flow and Character Checks.
                              Gender &amp; creature type live in Look Studio.
                            </p>
                          </div>
                        </div>
                      </section>

                      <EnneagramPanel
                        character={activeCharacter}
                        onUpdateCharacter={onUpdateCharacter}
                      />
                    </>
                  )}

                  {/* TAB 3: GUARDRAILS, ARC & LINKS */}
                  {activeTab === "guardrails" && (
                    <>
                      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Column 1: Core Drives & Traits */}
                        <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-4">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                            Core Drives &amp; Surface Traits
                          </h3>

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
                              Temperament &amp; Default Demeanor
                            </label>
                            <textarea
                              rows={2}
                              value={activeCharacter.temperament}
                              onChange={(e) =>
                                onUpdateCharacter(activeCharacter.id, {
                                  temperament: e.target.value,
                                })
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
                                  onUpdateCharacter(activeCharacter.id, {
                                    coreDesire: e.target.value,
                                  })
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
                                  onUpdateCharacter(activeCharacter.id, {
                                    deepFear: e.target.value,
                                  })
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
                                onUpdateCharacter(activeCharacter.id, {
                                  moralCompass: e.target.value,
                                })
                              }
                              placeholder="What rule do they justify their actions by?"
                              className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Column 2: Codex Guardrails & Voice */}
                        <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-4">
                          <div className="flex items-center justify-between">
                            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Codex Guardrails &amp; Voice
                            </h3>
                            <span className="text-[11px] text-slate-500">
                              Used by Character Check
                            </span>
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-slate-400 mb-1">
                              How They React Under Pressure
                            </label>
                            <textarea
                              rows={3}
                              value={activeCharacter.underPressure}
                              onChange={(e) =>
                                onUpdateCharacter(activeCharacter.id, {
                                  underPressure: e.target.value,
                                })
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
                                onUpdateCharacter(activeCharacter.id, {
                                  linesNeverCrossed: e.target.value,
                                })
                              }
                              placeholder="Actions that would break their identity unless a major arc shift happens first..."
                              className="w-full resize-none rounded-xl border border-rose-500/25 bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-slate-400 mb-1">
                              Voice, Cadence &amp; Dialogue Tells
                            </label>
                            <textarea
                              rows={2}
                              value={activeCharacter.voiceNotes}
                              onChange={(e) =>
                                onUpdateCharacter(activeCharacter.id, {
                                  voiceNotes: e.target.value,
                                })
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
                                onUpdateCharacter(activeCharacter.id, {
                                  sampleQuote: e.target.value,
                                })
                              }
                              placeholder="A line that sounds unmistakably like them..."
                              className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3.5 py-2 font-serif italic text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                            />
                          </div>
                        </div>
                      </section>

                      {/* Character Arc Trajectory */}
                      <section className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                          Character Arc Trajectory
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                                onUpdateCharacter(activeCharacter.id, {
                                  arcMidpoint: e.target.value,
                                })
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
                      </section>

                      {/* Relationships & Plot Appearances */}
                      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3.5">
                          <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                            <Link2 className="h-3.5 w-3.5 text-indigo-400" />
                            Relationships ({activeCharacter.relationships.length})
                          </h3>

                          {activeCharacter.relationships.length > 0 && (
                            <div className="space-y-2">
                              {activeCharacter.relationships.map((rel) => {
                                const target = story.characters.find(
                                  (c) => c.id === rel.targetCharacterId,
                                );
                                return (
                                  <div
                                    key={rel.id}
                                    className="flex items-start justify-between gap-2 rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3"
                                  >
                                    <div className="space-y-0.5 min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        {target ? (
                                          <CharacterAvatar character={target} size="xs" />
                                        ) : (
                                          <span className="h-2 w-2 rounded-full bg-slate-400 shrink-0" />
                                        )}
                                        <span className="text-xs font-semibold text-slate-100">
                                          {target?.name ?? "Unknown Character"}
                                        </span>
                                        <span className="rounded bg-[#171F30] px-1.5 py-0.5 text-[10px] text-indigo-300">
                                          {rel.label}
                                        </span>
                                      </div>
                                      {rel.dynamic && (
                                        <p className="text-xs text-slate-400 pl-6">{rel.dynamic}</p>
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
                                      {c.name || "Unnamed"}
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

                        {/* Plot Flow Appearances */}
                        <div className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-3.5">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                            Plot Flow Thread ({characterAppearances.length}{" "}
                            {characterAppearances.length === 1 ? "scene" : "scenes"})
                          </h3>
                          {characterAppearances.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-[#242E44] p-4 text-xs text-slate-500">
                              Not tagged in any plot nodes yet. Select a node in Plot Flow to add{" "}
                              {activeCharacter.name || "this character"} to a scene.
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
                      </section>

                      {/* Miscellaneous Notes */}
                      <section className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 sm:p-5 space-y-2">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                          Character Tells, Backstory &amp; Miscellaneous Notes
                        </label>
                        <textarea
                          rows={3}
                          value={activeCharacter.notes}
                          onChange={(e) =>
                            onUpdateCharacter(activeCharacter.id, { notes: e.target.value })
                          }
                          placeholder="Physical mannerisms, secrets, props they carry, research details..."
                          className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3.5 py-2.5 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                        />
                      </section>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
