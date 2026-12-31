import { formatWorldSummaryForPrompt } from "@/lib/world";
import type {
  MapRegionKind,
  MapSelectionBox,
  StoryWorld,
  WorldMapData,
  WorldMapLevel,
  WorldMapNode,
  WorldMapRegion,
  WorldMapStyle,
} from "@/types/story";

export const WORLD_MAP_LEVEL_META: Record<
  WorldMapLevel,
  { label: string; shortLabel: string; childLevel: WorldMapLevel | null; childLabel: string | null }
> = {
  world: {
    label: "Whole World View",
    shortLabel: "World",
    childLevel: "continent",
    childLabel: "Continent View",
  },
  continent: {
    label: "Continent View",
    shortLabel: "Continent",
    childLevel: "region",
    childLabel: "Regional View",
  },
  region: {
    label: "Regional View",
    shortLabel: "Region",
    childLevel: null,
    childLabel: null,
  },
};

export const WORLD_MAP_STYLE_META: Record<
  WorldMapStyle,
  { label: string; shortLabel: string; accent: string; promptCue: string }
> = {
  ink_wash_scroll: {
    label: "Eastern Ink-Wash Scroll",
    shortLabel: "Ink Scroll",
    accent: "#F43F5E",
    promptCue:
      "Traditional East-Asian hand-painted cartography scroll in sumi ink and muted mineral watercolors (jade, ochre, vermilion, aged rice-paper parchment), crisp calligraphic mountain ridges, flowing ink rivers, subtle sea-wave patterns, clean top-down cartographic perspective, NO text labels or letters",
  },
  parchment_atlas: {
    label: "Classic Parchment Atlas",
    shortLabel: "Parchment",
    accent: "#FBBF24",
    promptCue:
      "Hand-drawn antique cartographer's parchment map with fine sepia ink coastlines, delicate hachured mountain ranges, shaded forests, desert stippling, crisp river deltas, clean top-down cartographic layout, NO text labels or letters",
  },
  fantasy_illustrated: {
    label: "Illustrated Fantasy Atlas",
    shortLabel: "Illustrated",
    accent: "#A78BFA",
    promptCue:
      "Richly painted fantasy RPG world map in luminous painterly gouache, vibrant biome transitions (emerald forests, snowy peaks, golden deserts, deep teal oceans), crisp overhead cartographic readability, NO text labels or letters",
  },
  topographic_satellite: {
    label: "Topographic Relief",
    shortLabel: "Topographic",
    accent: "#34D399",
    promptCue:
      "High-detail realistic satellite topographic relief map viewed straight from above, natural elevation shading, authentic coastlines, mountain chains, river basins, arid plateaus, and coastal shelves, NO text labels or letters",
  },
  tactical_dark: {
    label: "Dark Tactical Chart",
    shortLabel: "Tactical",
    accent: "#38BDF8",
    promptCue:
      "Sleek dark slate-navy strategic cartography map with crisp contour elevation lines, glowing subtle turquoise coastlines and waterways, muted ochre highland reliefs, ultra-clean overhead layout, NO text labels or letters",
  },
};

export const MAP_REGION_KIND_META: Record<MapRegionKind, { label: string; color: string }> = {
  region: { label: "Region / Province", color: "#38BDF8" },
  city: { label: "City / Settlement", color: "#FBBF24" },
  landmark: { label: "Landmark / Ruin", color: "#F472B6" },
  biome: { label: "Biome / Wilderness", color: "#34D399" },
  route: { label: "Pass / Trade Route", color: "#A78BFA" },
};

export const MAP_REGION_COLORS = [
  "#38BDF8",
  "#34D399",
  "#FBBF24",
  "#F472B6",
  "#A78BFA",
  "#FB923C",
  "#FB7185",
  "#2DD4BF",
] as const;

export function getDefaultMapStyleForWorld(world?: StoryWorld | null): WorldMapStyle {
  if (!world) return "parchment_atlas";
  if (
    world.settingPreset === "east_asian_dynastic" ||
    world.techLevel === "east_asian_imperial" ||
    world.techLevel === "wuxia_martial" ||
    world.techLevel === "xianxia_mythic"
  ) {
    return "ink_wash_scroll";
  }
  if (world.settingPreset === "cyberpunk" || world.settingPreset === "space_opera") {
    return "tactical_dark";
  }
  if (world.settingPreset === "post_apocalyptic" || world.settingPreset === "modern_contemporary") {
    return "topographic_satellite";
  }
  if (world.settingPreset === "high_fantasy" || world.settingPreset === "solarpunk") {
    return "fantasy_illustrated";
  }
  return "parchment_atlas";
}

export function createInitialWorldMap(world?: StoryWorld | null): WorldMapData {
  const now = new Date().toISOString();
  const rootId = "map-world-root";
  const rootNode: WorldMapNode = {
    id: rootId,
    name: world?.name?.trim() ? `${world.name.trim()} — World Map` : "Whole World Atlas",
    level: "world",
    parentId: null,
    parentRegionId: null,
    parentBounds: null,
    mapStyle: getDefaultMapStyleForWorld(world),
    terrainPrompt: "",
    loreNotes: "",
    versions: [],
    activeVersionId: null,
    regions: [],
    updatedAt: now,
  };
  return {
    activeNodeId: rootId,
    nodes: [rootNode],
  };
}

export function ensureWorldMap(
  existing: WorldMapData | undefined | null,
  world?: StoryWorld | null,
): WorldMapData {
  if (existing && Array.isArray(existing.nodes) && existing.nodes.length > 0) {
    const activeExists = existing.nodes.some((n) => n.id === existing.activeNodeId);
    return {
      activeNodeId: activeExists ? existing.activeNodeId : existing.nodes[0]!.id,
      nodes: existing.nodes,
    };
  }
  return createInitialWorldMap(world);
}

export function computeNextMapVersion(
  existing: Array<{ major: number; minor: number }>,
  bump: "minor" | "major",
): { major: number; minor: number; version: string } {
  if (existing.length === 0) return { major: 1, minor: 0, version: "v1.0" };
  const latest = existing.reduce((best, cur) => {
    if (cur.major > best.major) return cur;
    if (cur.major === best.major && cur.minor > best.minor) return cur;
    return best;
  }, existing[0]!);
  if (bump === "major") {
    return { major: latest.major + 1, minor: 0, version: `v${latest.major + 1}.0` };
  }
  return {
    major: latest.major,
    minor: latest.minor + 1,
    version: `v${latest.major}.${latest.minor + 1}`,
  };
}

export function describeSelectionZone(box: MapSelectionBox): string {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const vert = cy < 33 ? "northern (top)" : cy > 66 ? "southern (bottom)" : "central";
  const horiz = cx < 33 ? "western (left)" : cx > 66 ? "eastern (right)" : "central";
  const zone = vert === "central" && horiz === "central" ? "center" : `${vert}-${horiz}`;
  const x1 = Math.round(box.x);
  const y1 = Math.round(box.y);
  const x2 = Math.round(Math.min(100, box.x + box.width));
  const y2 = Math.round(Math.min(100, box.y + box.height));
  return `${zone} area (left ${x1}% to ${x2}%, top ${y1}% to ${y2}%)`;
}

export function buildWorldMapPrompt(params: {
  storyTitle: string;
  storyGenre: string;
  world?: StoryWorld | null;
  level: WorldMapLevel;
  mapName: string;
  mapStyle: WorldMapStyle;
  terrainPrompt?: string;
  editInstruction?: string;
  selectionBox?: MapSelectionBox | null;
  mode: "fresh" | "edit_area" | "edit_full" | "zoom_in";
  parentMapName?: string;
}): string {
  const {
    storyTitle,
    storyGenre,
    world,
    level,
    mapName,
    mapStyle,
    terrainPrompt,
    editInstruction,
    selectionBox,
    mode,
    parentMapName,
  } = params;

  const styleMeta = WORLD_MAP_STYLE_META[mapStyle] ?? WORLD_MAP_STYLE_META.parchment_atlas;
  const worldSummary = formatWorldSummaryForPrompt(world);

  const scaleDirective =
    level === "world"
      ? "WHOLE WORLD SCALE: Overhead planetary/continental world atlas showing multiple major continents, oceans, mountain spines, river basins, deserts, tundras, and archipelagos across the full frame."
      : level === "continent"
        ? "CONTINENT SCALE: Overhead continental map showing distinct provinces, coastal bays, inland mountain chains, major river networks, forests, plateaus, and regional biome transitions in rich cartographic detail."
        : "REGIONAL / LOCAL SCALE: Close-up overhead regional map showing intricate local geography—winding river valleys, mountain passes, coastlines, forests, cliff ridges, roads/trails, and small clusters of towns or citadels.";

  const lines: string[] = [
    `Create a single full-bleed overhead cartographic map image (16:9 widescreen, filling edge-to-edge with NO frames, NO legend boxes, NO compass text, NO words, NO letters, NO city name text labels, NO watermarks — purely visual map terrain so interactive UI pins can be overlaid cleanly).`,
    scaleDirective,
    `Cartographic Style: ${styleMeta.promptCue}.`,
  ];

  if (mode === "edit_area" && selectionBox && editInstruction?.trim()) {
    const zoneDesc = describeSelectionZone(selectionBox);
    lines.push(
      `SURGICAL REGION-TARGETED MAP EDIT:\nTwo images are attached: Image 1 is the CLEAN CURRENT MAP, and Image 2 shows the exact user-selected region highlighted with a bright magenta rectangle in the ${zoneDesc}.\nApply this exact geographic modification STRICTLY inside the highlighted rectangle area:\n- ${editInstruction.trim()}\nCRITICAL RULES:\n1. Keep EVERY coastline, mountain, ocean, and terrain detail OUTSIDE the selected rectangle identical to Image 1.\n2. Seamlessly blend the borders of the edited region into the surrounding geography so rivers, ridges, and coasts connect naturally.\n3. COMPLETELY REMOVE the magenta rectangle border from the output image (zero pink/magenta lines in the final map).\n4. Preserve the exact cartographic art style of Image 1 with zero text labels.`,
    );
  } else if (mode === "edit_full" && editInstruction?.trim()) {
    lines.push(
      `MAP REVISION FROM ATTACHED CURRENT MAP:\nKeep the overall geography, coastlines, and cartographic style of the attached map while applying this requested update:\n- ${editInstruction.trim()}\nKeep crisp high-definition map detail with zero text labels.`,
    );
  } else if (mode === "zoom_in") {
    lines.push(
      `HIGH-DETAIL ZOOMED-IN CHILD MAP FROM ATTACHED PARENT CROP${parentMapName ? ` (zoomed from "${parentMapName}")` : ""}:\nThe attached image is a cropped region from the parent map. Re-render this EXACT geographic area at much higher zoomed-in ${level.toUpperCase()} resolution:\n- Strictly preserve the overall coastline shape, mountain placement, river direction, and biome layout from the attached crop.\n- Expand it with rich finer-scale cartographic detail appropriate for ${WORLD_MAP_LEVEL_META[level].label} (intricate bays, tributary streams, foothills, valleys, forest canopies, trails, tiny settlement clusters).\n- Keep the exact same cartographic art style with NO text labels or borders.`,
    );
  }

  lines.push(
    `Story: "${storyTitle}" (${storyGenre || "Fiction"}). Map title context: "${mapName}".`,
  );

  if (worldSummary) {
    lines.push(`Story World Context:\n- ${worldSummary}`);
  }

  if (terrainPrompt?.trim()) {
    lines.push(`Geographic & Biome Direction:\n- ${terrainPrompt.trim()}`);
  }

  return lines.join("\n\n");
}

/**
 * Crops a normalized percentage box (0..100) from a map image into a clean PNG data URL
 * to serve as the visual continuity anchor when zooming in to a Continent or Regional map.
 */
export function cropMapRegionDataUrl(sourceDataUrl: string, box: MapSelectionBox): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(sourceDataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const sx = Math.max(0, Math.round((box.x / 100) * img.width));
      const sy = Math.max(0, Math.round((box.y / 100) * img.height));
      const sw = Math.max(32, Math.min(img.width - sx, Math.round((box.width / 100) * img.width)));
      const sh = Math.max(
        32,
        Math.min(img.height - sy, Math.round((box.height / 100) * img.height)),
      );

      const outW = 1024;
      const outH = Math.max(256, Math.round((sh / sw) * outW));
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = Math.min(1024, outH);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(sourceDataUrl);
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      try {
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      } catch {
        resolve(sourceDataUrl);
      }
    };
    img.onerror = () => resolve(sourceDataUrl);
    img.src = sourceDataUrl;
  });
}

/**
 * Draws a bright high-contrast magenta selection rectangle onto a copy of the map so
 * Gemini can see the EXACT region the user selected to edit.
 */
export function createAnnotatedSelectionGuideDataUrl(
  sourceDataUrl: string,
  box: MapSelectionBox,
): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(sourceDataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(sourceDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      const rx = (box.x / 100) * width;
      const ry = (box.y / 100) * height;
      const rw = (box.width / 100) * width;
      const rh = (box.height / 100) * height;

      ctx.fillStyle = "rgba(255, 0, 200, 0.16)";
      ctx.fillRect(rx, ry, rw, rh);
      ctx.lineWidth = Math.max(4, Math.round(width * 0.005));
      ctx.strokeStyle = "#FF00CC";
      ctx.strokeRect(rx, ry, rw, rh);

      try {
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      } catch {
        resolve(sourceDataUrl);
      }
    };
    img.onerror = () => resolve(sourceDataUrl);
    img.src = sourceDataUrl;
  });
}

export function findCharacterHomeRegions(
  worldMap: WorldMapData | undefined | null,
  characterId: string,
): Array<{ mapNode: WorldMapNode; region: WorldMapRegion }> {
  if (!worldMap?.nodes) return [];
  const results: Array<{ mapNode: WorldMapNode; region: WorldMapRegion }> = [];
  for (const node of worldMap.nodes) {
    for (const region of node.regions ?? []) {
      if (region.characterIds.includes(characterId)) {
        results.push({ mapNode: node, region });
      }
    }
  }
  return results;
}
