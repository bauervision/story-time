"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight,
  Compass,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  Globe,
  Hand,
  Layers,
  Loader2,
  Map as MapIcon,
  MapPin,
  Maximize2,
  PauseCircle,
  Plus,
  Sparkles,
  Upload,
  Users,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { CharacterAvatar } from "@/components/codex/CharacterAvatar";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import type { ApiUsageEvent } from "@/lib/api-usage";
import {
  API_USAGE_UPDATED_EVENT,
  loadApiUsagePrefs,
  recordClientUsageEvent,
} from "@/lib/api-usage-client";
import {
  compressPortraitDataUrl,
  deleteLookImage,
  loadLookImage,
  saveLookImage,
} from "@/lib/image-store";
import {
  computeNextMapVersion,
  createAnnotatedSelectionGuideDataUrl,
  cropMapRegionDataUrl,
  describeSelectionZone,
  ensureWorldMap,
  MAP_REGION_COLORS,
  MAP_REGION_KIND_META,
  WORLD_MAP_LEVEL_META,
  WORLD_MAP_STYLE_META,
} from "@/lib/world-map";
import type {
  MapRegionKind,
  MapSelectionBox,
  StoryProject,
  WorldMapData,
  WorldMapNode,
  WorldMapRegion,
  WorldMapStyle,
  WorldMapVersion,
} from "@/types/story";

interface WorldMapViewProps {
  story: StoryProject;
  initialFocus?: { mapNodeId?: string; regionId?: string } | null;
  onUpdateWorldMap: (nextMap: WorldMapData) => void;
  onJumpToCharacter: (characterId: string) => void;
  onOpenApiUsage?: () => void;
}

type MapCanvasTool = "select" | "pan";

function sanitizeFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "world-map"
  );
}

export function WorldMapView({
  story,
  initialFocus,
  onUpdateWorldMap,
  onJumpToCharacter,
  onOpenApiUsage,
}: WorldMapViewProps) {
  const mapData = useMemo(
    () => ensureWorldMap(story.worldMap, story.world),
    [story.worldMap, story.world],
  );

  const activeNode: WorldMapNode = useMemo(
    () => mapData.nodes.find((n) => n.id === mapData.activeNodeId) ?? mapData.nodes[0]!,
    [mapData],
  );

  const activeVersion: WorldMapVersion | null = useMemo(() => {
    if (activeNode.versions.length === 0) return null;
    return (
      activeNode.versions.find((v) => v.id === activeNode.activeVersionId) ??
      activeNode.versions[activeNode.versions.length - 1] ??
      null
    );
  }, [activeNode]);

  const [fullImages, setFullImages] = useState<Record<string, string>>({});
  const [tool, setTool] = useState<MapCanvasTool>("select");
  const [showOverlays, setShowOverlays] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const panOriginRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Interactive box selection on the map canvas (normalized 0..100%)
  const [selectionBox, setSelectionBox] = useState<MapSelectionBox | null>(null);
  const [isDrawingBox, setIsDrawingBox] = useState(false);
  const drawStartRef = useRef<{ x: number; y: number } | null>(null);
  const imageSurfaceRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  // Selected saved region pin/zone
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);

  // Inspector form drafts
  const [areaEditPrompt, setAreaEditPrompt] = useState("");
  const [fullEditPrompt, setFullEditPrompt] = useState("");
  const [newRegionName, setNewRegionName] = useState("");
  const [newRegionKind, setNewRegionKind] = useState<MapRegionKind>("region");
  const [zoomChildName, setZoomChildName] = useState("");

  // Generation state
  const [generating, setGenerating] = useState(false);
  const [generatingStatus, setGeneratingStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [imageGenPaused, setImageGenPaused] = useState(false);

  // Sync Text-Only pause preference
  useEffect(() => {
    const sync = () => setImageGenPaused(loadApiUsagePrefs().imageGenPaused);
    sync();
    window.addEventListener(API_USAGE_UPDATED_EVENT, sync);
    return () => window.removeEventListener(API_USAGE_UPDATED_EVENT, sync);
  }, []);

  // Honor cross-view jump (e.g., clicking character's homeland badge in Codex)
  useEffect(() => {
    if (!initialFocus) return;
    if (initialFocus.mapNodeId && mapData.nodes.some((n) => n.id === initialFocus.mapNodeId)) {
      if (initialFocus.mapNodeId !== mapData.activeNodeId) {
        onUpdateWorldMap({ ...mapData, activeNodeId: initialFocus.mapNodeId });
      }
    }
    if (initialFocus.regionId) {
      setSelectedRegionId(initialFocus.regionId);
      setSelectionBox(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFocus?.mapNodeId, initialFocus?.regionId]);

  // Reset viewport zoom/selection when switching map levels
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSelectionBox(null);
    setAreaEditPrompt("");
    setError(null);
  }, [activeNode.id]);

  // Hydrate full-resolution map images from IndexedDB
  useEffect(() => {
    const missing = activeNode.versions.filter((v) => v.imageStorageKey && !fullImages[v.id]);
    if (missing.length === 0) return;
    let cancelled = false;
    void Promise.all(
      missing.map(async (v) => ({
        id: v.id,
        data: v.imageStorageKey ? await loadLookImage(v.imageStorageKey) : null,
      })),
    ).then((items) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const item of items) {
        if (item.data) next[item.id] = item.data;
      }
      if (Object.keys(next).length > 0) {
        setFullImages((prev) => ({ ...prev, ...next }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeNode.versions, fullImages]);

  const activeMapSrc = activeVersion
    ? (fullImages[activeVersion.id] ?? activeVersion.thumbnailDataUrl)
    : null;

  const selectedRegion: WorldMapRegion | null = useMemo(
    () => activeNode.regions.find((r) => r.id === selectedRegionId) ?? null,
    [activeNode.regions, selectedRegionId],
  );

  // Build ancestor breadcrumb trail (Whole World -> Continent -> Region)
  const breadcrumbs = useMemo(() => {
    const trail: WorldMapNode[] = [];
    let cur: WorldMapNode | undefined = activeNode;
    const seen = new Set<string>();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      trail.unshift(cur);
      cur = cur.parentId ? mapData.nodes.find((n) => n.id === cur!.parentId) : undefined;
    }
    return trail;
  }, [activeNode, mapData.nodes]);

  const levelMeta = WORLD_MAP_LEVEL_META[activeNode.level];

  function commitMapData(updater: (prev: WorldMapData) => WorldMapData) {
    onUpdateWorldMap(updater(mapData));
  }

  function updateActiveNode(patch: Partial<WorldMapNode>) {
    const now = new Date().toISOString();
    commitMapData((prev) => ({
      ...prev,
      nodes: prev.nodes.map((n) =>
        n.id === activeNode.id ? { ...n, ...patch, updatedAt: now } : n,
      ),
    }));
  }

  function selectMapNode(nodeId: string, focusRegionId?: string | null) {
    commitMapData((prev) => ({ ...prev, activeNodeId: nodeId }));
    setSelectedRegionId(focusRegionId ?? null);
  }

  function deleteMapNode(nodeId: string) {
    const node = mapData.nodes.find((n) => n.id === nodeId);
    if (!node || node.level === "world") return;
    // Collect this node and all its descendant map nodes
    const toDelete = new Set<string>([nodeId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of mapData.nodes) {
        if (n.parentId && toDelete.has(n.parentId) && !toDelete.has(n.id)) {
          toDelete.add(n.id);
          changed = true;
        }
      }
    }
    for (const n of mapData.nodes) {
      if (toDelete.has(n.id)) {
        for (const v of n.versions) {
          if (v.imageStorageKey) void deleteLookImage(v.imageStorageKey);
        }
      }
    }
    const remaining = mapData.nodes
      .filter((n) => !toDelete.has(n.id))
      .map((n) => ({
        ...n,
        regions: n.regions.map((r) =>
          r.childMapNodeId && toDelete.has(r.childMapNodeId) ? { ...r, childMapNodeId: null } : r,
        ),
      }));
    const nextActiveId = toDelete.has(mapData.activeNodeId)
      ? (node.parentId ?? remaining[0]?.id ?? "map-world-root")
      : mapData.activeNodeId;
    onUpdateWorldMap({
      activeNodeId: nextActiveId,
      nodes: remaining,
    });
  }

  async function saveNewMapVersion(
    targetNodeId: string,
    rawImageDataUrl: string,
    params: {
      bump: "minor" | "major";
      label: string;
      promptUsed: string;
      editInstruction: string;
      selectionBox: MapSelectionBox | null;
      model: string;
    },
    nodesOverride?: WorldMapNode[],
  ) {
    const versionId = `mapver-${crypto.randomUUID().slice(0, 8)}`;
    const { fullDataUrl, thumbnailDataUrl } = await compressPortraitDataUrl(rawImageDataUrl);
    const storageKey = `map:${story.id}:${targetNodeId}:${versionId}`;
    await saveLookImage(storageKey, fullDataUrl);
    setFullImages((prev) => ({ ...prev, [versionId]: fullDataUrl }));

    const baseNodes = nodesOverride ?? mapData.nodes;
    const targetNode = baseNodes.find((n) => n.id === targetNodeId);
    const nextVer = computeNextMapVersion(targetNode?.versions ?? [], params.bump);
    const entry: WorldMapVersion = {
      id: versionId,
      version: nextVer.version,
      major: nextVer.major,
      minor: nextVer.minor,
      label: params.label,
      promptUsed: params.promptUsed,
      editInstruction: params.editInstruction,
      selectionBox: params.selectionBox,
      thumbnailDataUrl,
      imageStorageKey: storageKey,
      model: params.model,
      createdAt: new Date().toISOString(),
    };

    const now = new Date().toISOString();
    onUpdateWorldMap({
      activeNodeId: targetNodeId,
      nodes: baseNodes.map((n) =>
        n.id === targetNodeId
          ? {
              ...n,
              versions: [...n.versions, entry],
              activeVersionId: versionId,
              updatedAt: now,
            }
          : n,
      ),
    });
  }

  async function callMapApi(payloadBody: Record<string, unknown>): Promise<{
    imageDataUrl: string;
    promptUsed: string;
    model: string;
  } | null> {
    const response = await fetch("/api/world-map", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payloadBody),
    });
    const rawText = await response.text();
    let payload: {
      imageDataUrl?: string;
      promptUsed?: string;
      model?: string;
      error?: string;
      usageEvent?: ApiUsageEvent;
    } = {};
    try {
      payload = rawText ? (JSON.parse(rawText) as typeof payload) : {};
    } catch {
      setError(`Server returned HTTP ${response.status} (non-JSON).`);
      return null;
    }
    if (payload.usageEvent) {
      recordClientUsageEvent(payload.usageEvent);
    }
    if (!response.ok || !payload.imageDataUrl) {
      setError(payload.error ?? `Map generation failed (HTTP ${response.status}).`);
      return null;
    }
    return {
      imageDataUrl: payload.imageDataUrl,
      promptUsed: payload.promptUsed ?? "",
      model: payload.model ?? "gemini-image",
    };
  }

  async function handleGenerateFreshMap() {
    if (imageGenPaused) {
      setError("AI image generation is paused (Text-Only Mode). Resume it in API Usage to render.");
      return;
    }
    setGenerating(true);
    setGeneratingStatus(`Rendering ${activeNode.name}...`);
    setError(null);
    try {
      const result = await callMapApi({
        storyTitle: story.title,
        storyGenre: story.genre,
        world: story.world,
        mode: "fresh",
        level: activeNode.level,
        mapName: activeNode.name,
        mapStyle: activeNode.mapStyle,
        terrainPrompt: activeNode.terrainPrompt,
      });
      if (!result) return;
      await saveNewMapVersion(activeNode.id, result.imageDataUrl, {
        bump: activeNode.versions.length === 0 ? "minor" : "major",
        label: `${WORLD_MAP_LEVEL_META[activeNode.level].shortLabel} Fresh`,
        promptUsed: result.promptUsed,
        editInstruction: "",
        selectionBox: null,
        model: result.model,
      });
    } catch (err: unknown) {
      setError(`Could not reach /api/world-map${err instanceof Error ? ` (${err.message})` : ""}.`);
    } finally {
      setGenerating(false);
      setGeneratingStatus("");
    }
  }

  async function handleApplyAreaEdit(event?: React.FormEvent) {
    event?.preventDefault();
    if (!selectionBox || !areaEditPrompt.trim() || !activeMapSrc || generating) return;
    if (imageGenPaused) {
      setError("AI image generation is paused (Text-Only Mode). Resume it in API Usage to edit.");
      return;
    }
    setGenerating(true);
    setGeneratingStatus("Editing selected map area...");
    setError(null);
    try {
      const guideDataUrl = await createAnnotatedSelectionGuideDataUrl(activeMapSrc, selectionBox);
      const result = await callMapApi({
        storyTitle: story.title,
        storyGenre: story.genre,
        world: story.world,
        mode: "edit_area",
        level: activeNode.level,
        mapName: activeNode.name,
        mapStyle: activeNode.mapStyle,
        terrainPrompt: activeNode.terrainPrompt,
        editInstruction: areaEditPrompt.trim(),
        selectionBox,
        baseMapDataUrl: activeMapSrc,
        annotatedGuideDataUrl: guideDataUrl,
      });
      if (!result) return;
      const trimmed = areaEditPrompt.trim();
      await saveNewMapVersion(activeNode.id, result.imageDataUrl, {
        bump: "minor",
        label: trimmed.length > 26 ? `${trimmed.slice(0, 24)}...` : trimmed,
        promptUsed: result.promptUsed,
        editInstruction: trimmed,
        selectionBox,
        model: result.model,
      });
      setAreaEditPrompt("");
    } catch (err: unknown) {
      setError(`Could not reach /api/world-map${err instanceof Error ? ` (${err.message})` : ""}.`);
    } finally {
      setGenerating(false);
      setGeneratingStatus("");
    }
  }

  async function handleApplyFullMapEdit(event?: React.FormEvent) {
    event?.preventDefault();
    if (!fullEditPrompt.trim() || !activeMapSrc || generating) return;
    if (imageGenPaused) {
      setError("AI image generation is paused (Text-Only Mode). Resume it in API Usage to edit.");
      return;
    }
    setGenerating(true);
    setGeneratingStatus("Revising map...");
    setError(null);
    try {
      const result = await callMapApi({
        storyTitle: story.title,
        storyGenre: story.genre,
        world: story.world,
        mode: "edit_full",
        level: activeNode.level,
        mapName: activeNode.name,
        mapStyle: activeNode.mapStyle,
        terrainPrompt: activeNode.terrainPrompt,
        editInstruction: fullEditPrompt.trim(),
        baseMapDataUrl: activeMapSrc,
      });
      if (!result) return;
      const trimmed = fullEditPrompt.trim();
      await saveNewMapVersion(activeNode.id, result.imageDataUrl, {
        bump: "minor",
        label: trimmed.length > 26 ? `${trimmed.slice(0, 24)}...` : trimmed,
        promptUsed: result.promptUsed,
        editInstruction: trimmed,
        selectionBox: null,
        model: result.model,
      });
      setFullEditPrompt("");
    } catch (err: unknown) {
      setError(`Could not reach /api/world-map${err instanceof Error ? ` (${err.message})` : ""}.`);
    } finally {
      setGenerating(false);
      setGeneratingStatus("");
    }
  }

  async function handleCreateZoomedChildMap(
    sourceBox: MapSelectionBox,
    desiredName: string,
    existingRegion?: WorldMapRegion | null,
  ) {
    const childLevel = levelMeta.childLevel;
    if (!childLevel || generating) return;
    if (imageGenPaused) {
      setError(
        "AI image generation is paused (Text-Only Mode). Resume it in API Usage to zoom in.",
      );
      return;
    }

    const now = new Date().toISOString();
    const childNodeId = `map-${childLevel}-${crypto.randomUUID().slice(0, 8)}`;
    const childName =
      desiredName.trim() ||
      existingRegion?.name ||
      `${WORLD_MAP_LEVEL_META[childLevel].shortLabel} ${mapData.nodes.filter((n) => n.level === childLevel).length + 1}`;

    // Link a region on the parent map to this child zoom map
    const parentRegionId = existingRegion?.id ?? `mreg-${crypto.randomUUID().slice(0, 8)}`;
    const parentRegion: WorldMapRegion = existingRegion
      ? { ...existingRegion, childMapNodeId: childNodeId }
      : {
          id: parentRegionId,
          name: childName,
          kind: "region",
          color:
            MAP_REGION_COLORS[activeNode.regions.length % MAP_REGION_COLORS.length] ?? "#38BDF8",
          bounds: sourceBox,
          summary: "",
          characterIds: [],
          childMapNodeId: childNodeId,
          createdAt: now,
        };

    const newChildNode: WorldMapNode = {
      id: childNodeId,
      name: childName,
      level: childLevel,
      parentId: activeNode.id,
      parentRegionId,
      parentBounds: sourceBox,
      mapStyle: activeNode.mapStyle,
      terrainPrompt: existingRegion?.summary || "",
      loreNotes: "",
      versions: [],
      activeVersionId: null,
      regions: [],
      updatedAt: now,
    };

    const nextNodes: WorldMapNode[] = [
      ...mapData.nodes.map((n) => {
        if (n.id !== activeNode.id) return n;
        const nextRegions = existingRegion
          ? n.regions.map((r) => (r.id === existingRegion.id ? parentRegion : r))
          : [...n.regions, parentRegion];
        return { ...n, regions: nextRegions, updatedAt: now };
      }),
      newChildNode,
    ];

    onUpdateWorldMap({
      activeNodeId: childNodeId,
      nodes: nextNodes,
    });
    setSelectionBox(null);
    setZoomChildName("");

    if (!activeMapSrc) return;

    setGenerating(true);
    setGeneratingStatus(`Zooming into ${childName} (${WORLD_MAP_LEVEL_META[childLevel].label})...`);
    setError(null);
    try {
      const parentCrop = await cropMapRegionDataUrl(activeMapSrc, sourceBox);
      const result = await callMapApi({
        storyTitle: story.title,
        storyGenre: story.genre,
        world: story.world,
        mode: "zoom_in",
        level: childLevel,
        mapName: childName,
        parentMapName: activeNode.name,
        mapStyle: activeNode.mapStyle,
        terrainPrompt: existingRegion?.summary || activeNode.terrainPrompt,
        parentCropDataUrl: parentCrop,
      });
      if (!result) return;
      await saveNewMapVersion(
        childNodeId,
        result.imageDataUrl,
        {
          bump: "minor",
          label: `Zoomed from ${activeNode.name}`,
          promptUsed: result.promptUsed,
          editInstruction: "",
          selectionBox: null,
          model: result.model,
        },
        nextNodes,
      );
    } catch (err: unknown) {
      setError(`Could not reach /api/world-map${err instanceof Error ? ` (${err.message})` : ""}.`);
    } finally {
      setGenerating(false);
      setGeneratingStatus("");
    }
  }

  function handleSaveSelectionAsRegion(event: React.FormEvent) {
    event.preventDefault();
    if (!selectionBox) return;
    const name = newRegionName.trim() || `Region ${activeNode.regions.length + 1}`;
    const entry: WorldMapRegion = {
      id: `mreg-${crypto.randomUUID().slice(0, 8)}`,
      name,
      kind: newRegionKind,
      color: MAP_REGION_KIND_META[newRegionKind].color,
      bounds: selectionBox,
      summary: "",
      characterIds: [],
      childMapNodeId: null,
      createdAt: new Date().toISOString(),
    };
    updateActiveNode({
      regions: [...activeNode.regions, entry],
    });
    setSelectedRegionId(entry.id);
    setSelectionBox(null);
    setNewRegionName("");
  }

  function updateRegion(regionId: string, patch: Partial<WorldMapRegion>) {
    updateActiveNode({
      regions: activeNode.regions.map((r) => (r.id === regionId ? { ...r, ...patch } : r)),
    });
  }

  function toggleCharacterInRegion(regionId: string, characterId: string) {
    const region = activeNode.regions.find((r) => r.id === regionId);
    if (!region) return;
    const exists = region.characterIds.includes(characterId);
    const nextIds = exists
      ? region.characterIds.filter((id) => id !== characterId)
      : [...region.characterIds, characterId];
    updateRegion(regionId, { characterIds: nextIds });
  }

  function deleteRegion(regionId: string) {
    updateActiveNode({
      regions: activeNode.regions.filter((r) => r.id !== regionId),
    });
    if (selectedRegionId === regionId) setSelectedRegionId(null);
  }

  function handleDeleteVersion(version: WorldMapVersion) {
    if (version.imageStorageKey) void deleteLookImage(version.imageStorageKey);
    const remaining = activeNode.versions.filter((v) => v.id !== version.id);
    const nextActive =
      activeNode.activeVersionId === version.id
        ? (remaining[remaining.length - 1]?.id ?? null)
        : activeNode.activeVersionId;
    updateActiveNode({
      versions: remaining,
      activeVersionId: nextActive,
    });
  }

  async function handleUploadMapImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Read failed"));
      reader.readAsDataURL(file);
    });
    await saveNewMapVersion(activeNode.id, dataUrl, {
      bump: "major",
      label: file.name.replace(/\.[^.]+$/, "").slice(0, 28) || "Uploaded Map",
      promptUsed: "",
      editInstruction: "",
      selectionBox: null,
      model: "Uploaded Map",
    });
  }

  function handleDownloadActiveMap() {
    if (!activeMapSrc || !activeVersion) return;
    const link = document.createElement("a");
    link.href = activeMapSrc;
    link.download = `${sanitizeFilename(activeNode.name)}-${activeVersion.version}.png`;
    link.click();
  }

  // Pointer helpers for Select Area (normalized 0..100%) and Pan/Zoom
  function getNormalizedPoint(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = imageSurfaceRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    return { x, y };
  }

  function handleSurfacePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!activeMapSrc || event.button !== 0) return;
    if (tool === "pan") {
      setPanning(true);
      panOriginRef.current = {
        x: event.clientX,
        y: event.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    // Select Area mode: start drawing a box
    const pt = getNormalizedPoint(event.clientX, event.clientY);
    if (!pt) return;
    setSelectedRegionId(null);
    drawStartRef.current = pt;
    setIsDrawingBox(true);
    setSelectionBox({ x: pt.x, y: pt.y, width: 0, height: 0 });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleSurfacePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (panning) {
      const dx = event.clientX - panOriginRef.current.x;
      const dy = event.clientY - panOriginRef.current.y;
      setPan({ x: panOriginRef.current.panX + dx, y: panOriginRef.current.panY + dy });
      return;
    }
    if (!isDrawingBox || !drawStartRef.current) return;
    const pt = getNormalizedPoint(event.clientX, event.clientY);
    if (!pt) return;
    const x = Math.min(drawStartRef.current.x, pt.x);
    const y = Math.min(drawStartRef.current.y, pt.y);
    const width = Math.abs(pt.x - drawStartRef.current.x);
    const height = Math.abs(pt.y - drawStartRef.current.y);
    setSelectionBox({ x, y, width, height });
  }

  function handleSurfacePointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (panning) {
      setPanning(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      return;
    }
    if (!isDrawingBox) return;
    setIsDrawingBox(false);
    drawStartRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setSelectionBox((prev) => (prev && prev.width >= 3 && prev.height >= 3 ? prev : null));
  }

  function handleWheelZoom(event: React.WheelEvent<HTMLDivElement>) {
    if (!activeMapSrc) return;
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.15 : 0.87;
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3.5, Number((prev * factor).toFixed(2))));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }

  // Group map nodes hierarchically for the left Atlas Tree
  const rootNodes = mapData.nodes.filter((n) => !n.parentId);
  const childrenOf = (parentId: string) => mapData.nodes.filter((n) => n.parentId === parentId);

  // Map every character to their assigned region(s) across the entire Atlas
  const characterHomeMap = useMemo(() => {
    const map = new Map<string, { nodeId: string; nodeName: string; region: WorldMapRegion }>();
    for (const node of mapData.nodes) {
      for (const region of node.regions) {
        for (const charId of region.characterIds) {
          if (!map.has(charId)) {
            map.set(charId, { nodeId: node.id, nodeName: node.name, region });
          }
        }
      }
    }
    return map;
  }, [mapData.nodes]);

  function renderTreeNode(node: WorldMapNode, depth: number) {
    const active = node.id === activeNode.id;
    const kids = childrenOf(node.id);
    const meta = WORLD_MAP_LEVEL_META[node.level];
    return (
      <div key={node.id} className="space-y-1">
        <div style={{ paddingLeft: `${depth * 12}px` }} className="flex items-center gap-1 group">
          <button
            type="button"
            onClick={() => selectMapNode(node.id)}
            className={`flex flex-1 min-w-0 items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition-colors ${
              active
                ? "border-indigo-400/55 bg-indigo-500/20 text-indigo-100 font-semibold"
                : "border-[#1D2537] bg-[#111623] text-slate-300 hover:border-[#2E3A56]"
            }`}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              {node.level === "world" ? (
                <Globe className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              ) : node.level === "continent" ? (
                <MapIcon className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              ) : (
                <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              )}
              <span className="truncate">{node.name}</span>
            </span>
            <span className="rounded bg-[#0A0E17] px-1.5 py-0.5 text-[9px] font-medium text-slate-400 shrink-0">
              {meta.shortLabel}
            </span>
          </button>
          {node.level !== "world" && (
            <InlineConfirm
              compact
              title={`Delete ${node.name}`}
              confirmLabel="Del"
              onConfirm={() => deleteMapNode(node.id)}
            />
          )}
        </div>
        {kids.map((child) => renderTreeNode(child, depth + 1))}
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col lg:flex-row overflow-hidden bg-[#090B10]">
      {/* Left Rail: 3-Zoom-Level Atlas Tree + Cast Homelands */}
      <aside className="hidden xl:flex h-full w-[250px] shrink-0 flex-col border-r border-[#1E2638] bg-[#0C1018]">
        <div className="shrink-0 border-b border-[#1E2638] px-3.5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Compass className="h-4 w-4 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              World Atlas
            </span>
          </div>
          <span className="rounded bg-[#131926] border border-[#242E44] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
            {mapData.nodes.length} {mapData.nodes.length === 1 ? "map" : "maps"}
          </span>
        </div>

        {/* 3-Level Map Hierarchy */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-4">
          <div className="space-y-1.5">
            <div className="px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              3 Zoom Levels (World -&gt; Continent -&gt; Region)
            </div>
            <div className="space-y-1">{rootNodes.map((root) => renderTreeNode(root, 0))}</div>
          </div>

          {/* Characters & Their Assigned Homelands */}
          <div className="space-y-1.5 pt-2 border-t border-[#1A2234]">
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <Users className="h-3 w-3" />
                Cast Homelands ({story.characters.length})
              </span>
            </div>
            {story.characters.length === 0 ? (
              <p className="px-1 text-[11px] text-slate-500">
                Create characters in Codex to place their homelands on the map.
              </p>
            ) : (
              <div className="space-y-1">
                {story.characters.map((char) => {
                  const home = characterHomeMap.get(char.id);
                  return (
                    <button
                      key={char.id}
                      type="button"
                      onClick={() => {
                        if (home) {
                          selectMapNode(home.nodeId, home.region.id);
                        } else {
                          onJumpToCharacter(char.id);
                        }
                      }}
                      className="flex w-full items-center gap-2 rounded-lg border border-[#1B2335] bg-[#101522] px-2 py-1.5 text-left hover:border-indigo-400/50 transition-colors"
                    >
                      <CharacterAvatar character={char} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-slate-100">
                          {char.name || "Unnamed"}
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {home ? (
                            <span style={{ color: home.region.color }}>{home.region.name}</span>
                          ) : (
                            "Unassigned — select a region"
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Center Stage: Interactive Map Canvas + Breadcrumbs + Version Strip */}
      <div className="flex flex-1 min-w-0 h-full flex-col overflow-hidden bg-[#070A11]">
        {/* Top Map Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#1E2638] bg-[#0C1018] px-3.5 py-2">
          {/* 3-Level Zoom Breadcrumbs */}
          <div className="flex flex-wrap items-center gap-1 min-w-0">
            {breadcrumbs.map((crumb, idx) => {
              const isCurrent = crumb.id === activeNode.id;
              return (
                <div key={crumb.id} className="flex items-center gap-1 min-w-0">
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-600 shrink-0" />}
                  <button
                    type="button"
                    onClick={() => selectMapNode(crumb.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                      isCurrent
                        ? "border-indigo-400/45 bg-indigo-500/20 text-indigo-100"
                        : "border-[#222C42] bg-[#121725] text-slate-400 hover:text-slate-100"
                    }`}
                  >
                    <span className="font-mono text-[9px] uppercase text-slate-400">
                      L{idx + 1}
                    </span>
                    <span className="truncate max-w-[140px]">{crumb.name}</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Canvas Tools */}
          <div className="flex flex-wrap items-center gap-1.5">
            {activeMapSrc && (
              <>
                <div className="inline-flex items-center rounded-lg border border-[#242E44] bg-[#111623] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTool("select")}
                    title="Drag a selection box on the map to prompt edits, zoom in, or pin a region"
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-colors ${
                      tool === "select"
                        ? "bg-indigo-500/30 text-indigo-100"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Crosshair className="h-3 w-3" />
                    Select Area
                  </button>
                  <button
                    type="button"
                    onClick={() => setTool("pan")}
                    title="Drag to pan while zoomed in"
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-colors ${
                      tool === "pan"
                        ? "bg-sky-500/25 text-sky-100"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Hand className="h-3 w-3" />
                    Pan
                  </button>
                </div>

                <div className="inline-flex items-center rounded-lg border border-[#242E44] bg-[#111623] px-1 py-0.5 text-[11px] text-slate-300">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    onClick={() =>
                      setZoom((z) => {
                        const next = Math.max(1, Number((z - 0.35).toFixed(2)));
                        if (next === 1) setPan({ x: 0, y: 0 });
                        return next;
                      })
                    }
                    className="rounded p-1 hover:bg-slate-800"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono text-[10px]">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.35).toFixed(2))))}
                    className="rounded p-1 hover:bg-slate-800"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  {zoom > 1 && (
                    <button
                      type="button"
                      title="Reset zoom"
                      onClick={() => {
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <Maximize2 className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowOverlays((prev) => !prev)}
                  title="Toggle regions and character homeland pins"
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                    showOverlays
                      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                      : "border-[#242E44] bg-[#111623] text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {showOverlays ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                  Pins ({activeNode.regions.length})
                </button>

                <button
                  type="button"
                  onClick={handleDownloadActiveMap}
                  title="Download full-resolution map"
                  className="rounded-lg border border-[#242E44] bg-[#111623] p-1.5 text-slate-300 hover:border-indigo-400/60 hover:text-white transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <input
              ref={uploadInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleUploadMapImage(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              title="Upload your own map image for this zoom level"
              className="inline-flex items-center gap-1 rounded-lg border border-[#242E44] bg-[#111623] px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-sky-400/60 hover:text-white transition-colors"
            >
              <Upload className="h-3 w-3 text-sky-400" />
              Upload
            </button>
          </div>
        </div>

        {/* Main Interactive Map Surface */}
        <div
          onWheel={handleWheelZoom}
          className="relative flex-1 min-h-0 w-full overflow-hidden flex items-center justify-center p-3 select-none"
        >
          {activeMapSrc ? (
            <div
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: "center center",
              }}
              className="relative max-h-full max-w-full flex items-center justify-center transition-transform duration-75"
            >
              <div
                ref={imageSurfaceRef}
                onPointerDown={handleSurfacePointerDown}
                onPointerMove={handleSurfacePointerMove}
                onPointerUp={handleSurfacePointerUp}
                className={`relative overflow-hidden rounded-2xl border border-[#25314B] shadow-2xl shadow-black/70 ${
                  tool === "select"
                    ? "cursor-crosshair"
                    : panning
                      ? "cursor-grabbing"
                      : "cursor-grab"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeMapSrc}
                  alt={activeNode.name}
                  draggable={false}
                  className="block max-h-[calc(100dvh-200px)] max-w-full w-auto h-auto object-contain pointer-events-none"
                />

                {/* Saved Interactive Region Boxes + Character Homeland Avatars */}
                {showOverlays &&
                  activeNode.regions.map((region) => {
                    const isSelected = region.id === selectedRegionId;
                    const regionChars = story.characters.filter((c) =>
                      region.characterIds.includes(c.id),
                    );
                    const linkedChild = region.childMapNodeId
                      ? mapData.nodes.find((n) => n.id === region.childMapNodeId)
                      : null;

                    return (
                      <div
                        key={region.id}
                        style={{
                          left: `${region.bounds.x}%`,
                          top: `${region.bounds.y}%`,
                          width: `${region.bounds.width}%`,
                          height: `${region.bounds.height}%`,
                          borderColor: isSelected ? "#FFFFFF" : `${region.color}CC`,
                          backgroundColor: isSelected ? `${region.color}30` : `${region.color}18`,
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedRegionId(region.id);
                          setSelectionBox(null);
                        }}
                        className="absolute rounded-lg border-2 transition-colors cursor-pointer group"
                      >
                        {/* Region Name & Zoom Badge */}
                        <div className="absolute -top-2.5 left-1.5 flex items-center gap-1 pointer-events-auto">
                          <span
                            style={{
                              backgroundColor: "#0B0F18EE",
                              borderColor: `${region.color}99`,
                              color: "#F8FAFC",
                            }}
                            className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold shadow-md whitespace-nowrap"
                          >
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: region.color }}
                            />
                            {region.name}
                          </span>
                          {linkedChild && (
                            <button
                              type="button"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={() => selectMapNode(linkedChild.id)}
                              title={`Zoom into ${linkedChild.name}`}
                              className="inline-flex items-center gap-0.5 rounded-md border border-indigo-400/70 bg-indigo-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white hover:bg-indigo-500 shadow-md"
                            >
                              Zoom -&gt;
                            </button>
                          )}
                        </div>

                        {/* Character Avatars From This Region */}
                        {regionChars.length > 0 && (
                          <div className="absolute bottom-1 left-1.5 flex items-center -space-x-1.5 pointer-events-none">
                            {regionChars.slice(0, 5).map((char) => (
                              <CharacterAvatar
                                key={char.id}
                                character={char}
                                size="sm"
                                className="shadow-md shadow-black/70"
                              />
                            ))}
                            {regionChars.length > 5 && (
                              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-500 bg-[#0B0F18] text-[9px] font-bold text-slate-200">
                                +{regionChars.length - 5}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                {/* Active Drag-Drawn Selection Box */}
                {selectionBox && selectionBox.width > 0.5 && selectionBox.height > 0.5 && (
                  <div
                    style={{
                      left: `${selectionBox.x}%`,
                      top: `${selectionBox.y}%`,
                      width: `${selectionBox.width}%`,
                      height: `${selectionBox.height}%`,
                    }}
                    className="absolute rounded-lg border-2 border-dashed border-fuchsia-400 bg-fuchsia-500/15 shadow-[0_0_24px_rgba(232,121,249,0.35)] pointer-events-none"
                  >
                    <span className="absolute -top-5 left-0 rounded bg-fuchsia-600 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white whitespace-nowrap shadow">
                      Selected Area ({Math.round(selectionBox.width)}% ×{" "}
                      {Math.round(selectionBox.height)}%)
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Empty Map Kick-Off Surface */
            <div className="w-full max-w-2xl rounded-2xl border border-dashed border-[#242F47] bg-[#0D121F] p-6 space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15">
                <Compass className="h-6 w-6 text-emerald-300" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-100">
                  {activeNode.name} ({levelMeta.label})
                </h2>
                <p className="text-xs text-slate-400 max-w-lg mx-auto leading-relaxed">
                  Generate a clean, label-free cartographic map grounded in your World settings.
                  Once rendered, drag a box anywhere to prompt surgical terrain edits, assign
                  character homelands, or zoom in to Continent &amp; Regional maps.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-left">
                {(Object.keys(WORLD_MAP_STYLE_META) as WorldMapStyle[]).map((styleId) => {
                  const meta = WORLD_MAP_STYLE_META[styleId];
                  const active = activeNode.mapStyle === styleId;
                  return (
                    <button
                      key={styleId}
                      type="button"
                      onClick={() => updateActiveNode({ mapStyle: styleId })}
                      style={
                        active
                          ? { borderColor: `${meta.accent}95`, backgroundColor: `${meta.accent}1A` }
                          : undefined
                      }
                      className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? "text-white"
                          : "border-[#222B3F] bg-[#0A0E17] text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {meta.shortLabel}
                    </button>
                  );
                })}
              </div>

              <textarea
                rows={3}
                value={activeNode.terrainPrompt}
                onChange={(e) => updateActiveNode({ terrainPrompt: e.target.value })}
                placeholder="Describe key geography (e.g. Two sweeping continents separated by a narrow sea, misty eastern mountain chain, wide arid basin in the northwest, volcanic archipelago to the south)..."
                className="w-full resize-none rounded-xl border border-[#242E44] bg-[#090C14] px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none text-left"
              />

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={generating || imageGenPaused}
                  onClick={() => void handleGenerateFreshMap()}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-5 py-2.5 text-xs font-semibold text-white hover:from-indigo-500 hover:to-sky-500 disabled:opacity-50 transition-all shadow-lg shadow-indigo-950/60"
                >
                  {imageGenPaused ? (
                    <>
                      <PauseCircle className="h-4 w-4" />
                      AI Images Paused
                    </>
                  ) : generating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {generatingStatus || "Generating Map..."}
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-4 w-4" />
                      Generate {levelMeta.label} (v1.0)
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#28344E] bg-[#131928] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-sky-400/60 transition-colors"
                >
                  <Upload className="h-3.5 w-3.5 text-sky-400" />
                  Upload Existing Map
                </button>
              </div>
            </div>
          )}

          {/* Live Rendering Overlay Indicator */}
          {generating && activeMapSrc && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 rounded-full border border-indigo-400/50 bg-[#0D121F]/95 px-4 py-2 text-xs font-semibold text-indigo-100 shadow-2xl">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-300" />
              {generatingStatus || "Updating map..."}
            </div>
          )}
        </div>

        {/* Bottom Map Version Filmstrip */}
        {activeNode.versions.length > 0 && (
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#1E2638] bg-[#0C1018] px-3.5 py-2">
            <div className="flex items-center gap-2 overflow-x-auto min-w-0">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 shrink-0">
                <Layers className="h-3 w-3" />
                Versions
              </span>
              {[...activeNode.versions].reverse().map((ver) => {
                const isActive = activeVersion?.id === ver.id;
                return (
                  <div key={ver.id} className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateActiveNode({ activeVersionId: ver.id })}
                      className={`flex items-center gap-1.5 rounded-lg border px-1.5 py-1 text-left transition-colors ${
                        isActive
                          ? "border-indigo-400/70 bg-indigo-500/20 text-indigo-100"
                          : "border-[#222B3F] bg-[#111623] text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {ver.thumbnailDataUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ver.thumbnailDataUrl}
                          alt={ver.version}
                          className="h-6 w-10 rounded object-cover border border-[#2A354E]"
                        />
                      )}
                      <div>
                        <div className="font-mono text-[10px] font-bold leading-none">
                          {ver.version}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate max-w-[90px]">
                          {ver.label || "Map"}
                        </div>
                      </div>
                    </button>
                    <InlineConfirm
                      compact
                      title={`Delete ${ver.version}`}
                      confirmLabel="Del"
                      onConfirm={() => handleDeleteVersion(ver)}
                    />
                  </div>
                );
              })}
            </div>
            <span className="hidden sm:inline text-[10px] text-slate-500 shrink-0">
              Drag on map to select any area · Wheel to zoom
            </span>
          </div>
        )}
      </div>

      {/* Right Inspector Panel: Area Selection Actions / Region & Character Homelands / Map Controls */}
      <aside className="flex w-full lg:w-[360px] shrink-0 flex-col border-t lg:border-t-0 lg:border-l border-[#1E2638] bg-[#0D111A] overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {/* Active Map Header */}
          <div className="space-y-2 pb-3 border-b border-[#1A2234]">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
                {levelMeta.label}
              </span>
              {imageGenPaused && onOpenApiUsage && (
                <button
                  type="button"
                  onClick={onOpenApiUsage}
                  className="text-[10px] font-semibold text-amber-300 hover:text-amber-200"
                >
                  Text-Only Active -&gt;
                </button>
              )}
            </div>
            <input
              type="text"
              aria-label="Map name"
              value={activeNode.name}
              onChange={(e) => updateActiveNode({ name: e.target.value })}
              className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-1.5 text-sm font-bold text-slate-100 focus:border-indigo-400 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1">
              {(Object.keys(WORLD_MAP_STYLE_META) as WorldMapStyle[]).map((styleId) => {
                const meta = WORLD_MAP_STYLE_META[styleId];
                const active = activeNode.mapStyle === styleId;
                return (
                  <button
                    key={styleId}
                    type="button"
                    onClick={() => updateActiveNode({ mapStyle: styleId })}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                      active
                        ? "border-sky-400/60 bg-sky-500/20 text-sky-100"
                        : "border-[#222B3F] bg-[#111623] text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* MODE 1: ACTIVE DRAG-SELECTION BOX ON MAP */}
          {selectionBox && activeMapSrc && (
            <div className="rounded-2xl border border-fuchsia-400/45 bg-fuchsia-950/15 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-fuchsia-200">Selected Map Area</div>
                  <div className="text-[10px] text-slate-400">
                    {describeSelectionZone(selectionBox)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectionBox(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  aria-label="Clear selection"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* 1A. Prompt Surgical Terrain Edit Inside Selection */}
              <form onSubmit={(e) => void handleApplyAreaEdit(e)} className="space-y-2">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-fuchsia-200/90">
                  1. Prompt Edit Inside Selection
                </label>
                <textarea
                  rows={2}
                  value={areaEditPrompt}
                  onChange={(e) => setAreaEditPrompt(e.target.value)}
                  placeholder='e.g. "Change this to a desert with a single river flowing from it"'
                  className="w-full resize-none rounded-xl border border-fuchsia-400/35 bg-[#0B0F18] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!areaEditPrompt.trim() || generating || imageGenPaused}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-fuchsia-600 px-3 py-2 text-xs font-semibold text-white hover:bg-fuchsia-500 disabled:opacity-45 transition-colors"
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {generatingStatus || "Applying Edit..."}
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      Apply Area Edit ({computeNextMapVersion(activeNode.versions, "minor").version}
                      )
                    </>
                  )}
                </button>
              </form>

              {/* 1B. Zoom In -> Create Continent or Regional Child Map */}
              {levelMeta.childLevel && (
                <div className="pt-2.5 border-t border-fuchsia-400/20 space-y-2">
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                    2. Zoom In -&gt; Create {levelMeta.childLabel}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={zoomChildName}
                      onChange={(e) => setZoomChildName(e.target.value)}
                      placeholder={`Name for ${levelMeta.childLabel}...`}
                      className="flex-1 min-w-0 rounded-lg border border-[#28344E] bg-[#0B0F18] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={generating || imageGenPaused}
                      onClick={() => void handleCreateZoomedChildMap(selectionBox, zoomChildName)}
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-45 transition-colors shrink-0"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                      Zoom In
                    </button>
                  </div>
                </div>
              )}

              {/* 1C. Save Selection as Named Region Pin for Character Homelands */}
              <form
                onSubmit={handleSaveSelectionAsRegion}
                className="pt-2.5 border-t border-fuchsia-400/20 space-y-2"
              >
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
                  {levelMeta.childLevel ? "3." : "2."} Save as Named Region &amp; Assign Cast
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newRegionName}
                    onChange={(e) => setNewRegionName(e.target.value)}
                    placeholder="e.g. Jade River Valley..."
                    className="flex-1 min-w-0 rounded-lg border border-[#28344E] bg-[#0B0F18] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                  <select
                    aria-label="Region type"
                    value={newRegionKind}
                    onChange={(e) => setNewRegionKind(e.target.value as MapRegionKind)}
                    className="rounded-lg border border-[#28344E] bg-[#0B0F18] px-2 py-1.5 text-[11px] text-slate-200 focus:border-emerald-400 focus:outline-none"
                  >
                    {(Object.keys(MAP_REGION_KIND_META) as MapRegionKind[]).map((k) => (
                      <option key={k} value={k}>
                        {MAP_REGION_KIND_META[k].label.split(" / ")[0]}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Pin Region on Map
                </button>
              </form>
            </div>
          )}

          {/* MODE 2: INSPECTING A SAVED REGION & ASSIGNING CHARACTER HOMELANDS */}
          {selectedRegion && !selectionBox && (
            <div className="rounded-2xl border border-[#28344E] bg-[#111624] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" style={{ color: selectedRegion.color }} />
                  <span className="text-xs font-bold text-slate-100">Region Details</span>
                </div>
                <div className="flex items-center gap-1">
                  <InlineConfirm
                    compact
                    title={`Delete ${selectedRegion.name}`}
                    confirmLabel="Delete"
                    onConfirm={() => deleteRegion(selectedRegion.id)}
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedRegionId(null)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  value={selectedRegion.name}
                  onChange={(e) => updateRegion(selectedRegion.id, { name: e.target.value })}
                  className="w-full rounded-lg border border-[#242E44] bg-[#0B0F18] px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-indigo-400 focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    aria-label="Region category"
                    value={selectedRegion.kind}
                    onChange={(e) =>
                      updateRegion(selectedRegion.id, { kind: e.target.value as MapRegionKind })
                    }
                    className="rounded-lg border border-[#242E44] bg-[#0B0F18] px-2 py-1 text-[11px] text-slate-200 focus:border-indigo-400 focus:outline-none"
                  >
                    {(Object.keys(MAP_REGION_KIND_META) as MapRegionKind[]).map((k) => (
                      <option key={k} value={k}>
                        {MAP_REGION_KIND_META[k].label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1">
                    {MAP_REGION_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateRegion(selectedRegion.id, { color: hex })}
                        className={`h-3.5 w-3.5 rounded-full ${
                          selectedRegion.color === hex
                            ? "ring-2 ring-white scale-110"
                            : "opacity-65 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={selectedRegion.summary}
                  onChange={(e) => updateRegion(selectedRegion.id, { summary: e.target.value })}
                  placeholder="Geography, climate, ruling faction, or lore notes for this region..."
                  className="w-full resize-none rounded-lg border border-[#242E44] bg-[#0B0F18] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              {/* Assign Characters Who Are From Here */}
              <div className="space-y-1.5 pt-2 border-t border-[#1E273C]">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Characters From {selectedRegion.name}
                </span>
                {story.characters.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Add characters in Character Codex to assign their homelands.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {story.characters.map((char) => {
                      const assigned = selectedRegion.characterIds.includes(char.id);
                      return (
                        <button
                          key={char.id}
                          type="button"
                          onClick={() => toggleCharacterInRegion(selectedRegion.id, char.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] font-medium transition-colors ${
                            assigned
                              ? "border-indigo-400/70 bg-indigo-500/25 text-indigo-100"
                              : "border-[#242E44] bg-[#0B0F18] text-slate-400 hover:border-slate-500 hover:text-slate-200"
                          }`}
                        >
                          <CharacterAvatar character={char} size="xs" />
                          {char.name || "Unnamed"}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Actions for This Region: Edit Terrain Inside Region OR Zoom Into Deeper Level */}
              <div className="flex flex-col gap-1.5 pt-2 border-t border-[#1E273C]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectionBox(selectedRegion.bounds);
                    setSelectedRegionId(null);
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-3 py-1.5 text-xs font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Prompt AI Terrain Edit Inside This Region
                </button>

                {selectedRegion.childMapNodeId ? (
                  <button
                    type="button"
                    onClick={() => selectMapNode(selectedRegion.childMapNodeId!)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 transition-colors"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                    Open Zoomed {levelMeta.childLabel} -&gt;
                  </button>
                ) : (
                  levelMeta.childLevel &&
                  activeMapSrc && (
                    <button
                      type="button"
                      disabled={generating || imageGenPaused}
                      onClick={() =>
                        void handleCreateZoomedChildMap(
                          selectedRegion.bounds,
                          selectedRegion.name,
                          selectedRegion,
                        )
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-45 transition-colors"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                      Create Zoomed {levelMeta.childLabel}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {/* MODE 3: GENERAL LEVEL CONTROLS (Full-Map Edit, Terrain Prompt, Regions List) */}
          {!selectionBox && !selectedRegion && (
            <div className="space-y-3.5">
              {activeMapSrc && (
                <div className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-3 text-xs text-indigo-100 leading-relaxed">
                  <strong>Tip:</strong> Drag a box directly on the map to{" "}
                  <strong>edit a specific region</strong> (e.g., &ldquo;turn this into a desert with
                  a river&rdquo;), <strong>pin character homelands</strong>, or{" "}
                  <strong>zoom in</strong> to a deeper map level.
                </div>
              )}

              {activeMapSrc && (
                <form
                  onSubmit={(e) => void handleApplyFullMapEdit(e)}
                  className="rounded-xl border border-[#222C42] bg-[#0B0F18] p-3 space-y-2"
                >
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Revise Whole {levelMeta.shortLabel} Map
                  </label>
                  <textarea
                    rows={2}
                    value={fullEditPrompt}
                    onChange={(e) => setFullEditPrompt(e.target.value)}
                    placeholder='e.g. "Make the northern mountains snow-capped and widen the central bay"'
                    className="w-full resize-none rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!fullEditPrompt.trim() || generating || imageGenPaused}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-45 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Apply Map Revision (
                    {computeNextMapVersion(activeNode.versions, "minor").version})
                  </button>
                </form>
              )}

              <div className="rounded-xl border border-[#222C42] bg-[#0B0F18] p-3 space-y-2">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Base Geography Prompt
                </label>
                <textarea
                  rows={2}
                  value={activeNode.terrainPrompt}
                  onChange={(e) => updateActiveNode({ terrainPrompt: e.target.value })}
                  placeholder="Describe continents, coastlines, biomes, mountain chains..."
                  className="w-full resize-none rounded-lg border border-[#242E44] bg-[#121725] px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={generating || imageGenPaused}
                  onClick={() => void handleGenerateFreshMap()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/45 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-45 transition-colors"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {activeMapSrc
                    ? `Generate Fresh Map (${computeNextMapVersion(activeNode.versions, "major").version})`
                    : `Generate ${levelMeta.label} (v1.0)`}
                </button>
              </div>

              {/* Regions List on Current Map Level */}
              <div className="space-y-1.5">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Pinned Regions on This Map ({activeNode.regions.length})
                </span>
                {activeNode.regions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[#222C42] p-3 text-[11px] text-slate-500">
                    No pinned regions yet. Drag a box on the map to pin a province, city, or
                    character homeland.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {activeNode.regions.map((reg) => (
                      <button
                        key={reg.id}
                        type="button"
                        onClick={() => setSelectedRegionId(reg.id)}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#20293D] bg-[#101522] px-3 py-2 text-left hover:border-indigo-400/50 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: reg.color }}
                            />
                            <span className="truncate text-xs font-semibold text-slate-100">
                              {reg.name}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {reg.characterIds.length > 0
                              ? `${reg.characterIds.length} cast from here`
                              : MAP_REGION_KIND_META[reg.kind].label}
                            {reg.childMapNodeId ? " · Has zoomed map" : ""}
                          </div>
                        </div>
                        <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
