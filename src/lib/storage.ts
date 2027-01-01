import { z } from "zod";
import { createEmptyEnneagram, createEmptyLookSpec } from "@/lib/enneagram";
import { createBlankStory, createInitialWorkspace, EXAMPLE_STORY_ID } from "@/lib/starter-story";
import { createEmptyWorld } from "@/lib/world";
import type { AccountStyleReference, StoryProject, StoryWorkspaceData } from "@/types/story";

const STORAGE_KEY = "story-time:workspace:v1";
const STYLE_REFS_STORAGE_KEY = "story-time:account-style-refs:v1";
export const MAX_ACCOUNT_STYLE_REFS = 8;

export const accountStyleReferenceSchema = z.object({
  id: z.string(),
  name: z.string().default("Custom Style"),
  notes: z.string().default(""),
  imageDataUrl: z.string(),
  createdAt: z.string(),
});

const enneagramNumberSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
  z.literal(8),
  z.literal(9),
]);

const enneagramSchema = z
  .object({
    type: enneagramNumberSchema.nullable().default(null),
    wing: enneagramNumberSchema.nullable().default(null),
    instinct: z.enum(["sp", "so", "sx", ""]).default(""),
    customNotes: z.string().default(""),
  })
  .default(createEmptyEnneagram);

const lookArtStyleSchema = z.enum([
  "cinematic_portrait",
  "toon_animated",
  "stylized_3d",
  "painterly_concept",
  "illustrated_novel",
  "noir_charcoal",
  "comic_graphic",
  "editorial_illustration",
]);

const lookSpecSchema = z
  .object({
    ageRange: z.string().default(""),
    buildAndHeight: z.string().default(""),
    faceAndFeatures: z.string().default(""),
    hair: z.string().default(""),
    clothingStyle: z.string().default(""),
    distinctiveDetails: z.string().default(""),
    artStyle: lookArtStyleSchema.default("cinematic_portrait"),
    framing: z.enum(["full_body", "three_quarter", "bust_portrait"]).default("full_body"),
    cameraView: z
      .enum([
        "three_quarter_turn",
        "three_quarter_right",
        "three_quarter_left",
        "front",
        "side_left",
        "side_right",
        "back",
      ])
      .default("three_quarter_turn"),
    pose: z.enum(["natural", "t_pose", "a_pose", "action"]).default("natural"),
    backgroundMode: z
      .enum(["world_scene", "studio_neutral", "no_background"])
      .default("no_background"),
    lightingMood: z.string().default(""),
    extraPrompt: z.string().default(""),
    worldConflictOverride: z.string().optional().default(""),
  })
  .default(createEmptyLookSpec);

const lookRemixReferenceSchema = z.object({
  versionId: z.string(),
  versionLabel: z.string(),
  takeWhat: z.string(),
});

const lookVersionSchema = z.object({
  id: z.string(),
  version: z.string(),
  major: z.number().int().min(1),
  minor: z.number().int().min(0),
  label: z.string().default(""),
  promptUsed: z.string().default(""),
  specSnapshot: lookSpecSchema,
  remixRefs: z.array(lookRemixReferenceSchema).default([]),
  thumbnailDataUrl: z.string().nullable().default(null),
  imageStorageKey: z.string().nullable().default(null),
  source: z.enum(["ai", "upload", "blueprint"]).default("ai"),
  model: z.string().default(""),
  notes: z.string().default(""),
  createdAt: z.string(),
});

const relationshipSchema = z.object({
  id: z.string(),
  targetCharacterId: z.string(),
  label: z.string(),
  dynamic: z.string(),
});

const characterSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(["protagonist", "antagonist", "deuteragonist", "mentor", "foil", "supporting"]),
  gender: z.string().default(""),
  color: z.string(),
  archetype: z.string(),
  enneagram: enneagramSchema,
  lookSpec: lookSpecSchema,
  lookVersions: z.array(lookVersionSchema).default([]),
  activeLookVersionId: z.string().nullable().default(null),
  lockedWardrobeVersionId: z.string().nullable().optional().default(null),
  traits: z.array(z.string()),
  temperament: z.string(),
  coreDesire: z.string(),
  deepFear: z.string(),
  moralCompass: z.string(),
  underPressure: z.string(),
  linesNeverCrossed: z.string(),
  voiceNotes: z.string(),
  sampleQuote: z.string(),
  arcStart: z.string(),
  arcMidpoint: z.string(),
  arcEnd: z.string(),
  relationships: z.array(relationshipSchema),
  notes: z.string(),
  updatedAt: z.string(),
});

const nodeCharacterBeatSchema = z.object({
  characterId: z.string(),
  stateEntering: z.string(),
  arcShift: z.string(),
  reactionCheckNote: z.string(),
});

const plotNodeSchema = z.object({
  id: z.string(),
  title: z.string(),
  beatType: z.enum([
    "inciting",
    "rising",
    "midpoint",
    "twist",
    "climax",
    "subplot",
    "resolution",
    "scene",
  ]),
  act: z.string(),
  status: z.enum(["idea", "outlined", "drafting", "solid"]),
  summary: z.string(),
  content: z.string(),
  position: z.object({ x: z.number(), y: z.number() }),
  characterIds: z.array(z.string()),
  characterBeats: z.record(z.string(), nodeCharacterBeatSchema),
  updatedAt: z.string(),
});

const plotEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  kind: z.enum(["sequence", "cause", "branch", "subplot"]),
  label: z.string(),
});

const sparkSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  category: z.enum([
    "plot",
    "scene",
    "dialogue",
    "character",
    "world",
    "twist",
    "theme",
    "question",
  ]),
  characterIds: z.array(z.string()),
  position: z.object({ x: z.number(), y: z.number() }).optional(),
  promotedNodeId: z.string().nullable(),
  createdAt: z.string(),
});

const brainstormEdgeSchema = z.object({
  id: z.string(),
  source: z.string(),
  target: z.string(),
  kind: z.enum(["leads_to", "combines", "supports", "conflicts", "foreshadows", "what_if"]),
  label: z.string(),
});

const checkRecordSchema = z.object({
  id: z.string(),
  characterId: z.string(),
  nodeId: z.string().nullable(),
  scenario: z.string(),
  verdict: z.enum(["aligned", "tension", "out_of_character"]),
  mode: z.enum(["structured", "ai"]),
  summary: z.string(),
  supportingTraits: z.array(z.string()),
  frictionPoints: z.array(z.string()),
  likelyResponse: z.string(),
  sampleDialogue: z.string(),
  createdAt: z.string(),
});

const worldLocationSchema = z.object({
  id: z.string(),
  name: z.string(),
  vibe: z.string().default(""),
  significance: z.string().default(""),
});

const worldSchema = z
  .object({
    settingPreset: z
      .enum([
        "custom",
        "post_apocalyptic",
        "cyberpunk",
        "high_fantasy",
        "east_asian_dynastic",
        "steampunk_victorian",
        "space_opera",
        "modern_contemporary",
        "historical",
        "noir_midcentury",
        "solarpunk",
        "gothic_horror",
      ])
      .default("custom"),
    visualStyle: lookArtStyleSchema.default("cinematic_portrait"),
    styleReferenceId: z.string().nullable().optional().default(null),
    styleReferenceName: z.string().optional().default(""),
    styleReferenceNotes: z.string().optional().default(""),
    styleReferenceDataUrl: z.string().nullable().optional().default(null),
    name: z.string().default(""),
    planetOrRealm: z.string().default(""),
    timePeriod: z.string().default(""),
    techLevel: z
      .enum([
        "",
        "stone_ancient",
        "mythic_antiquity",
        "medieval_preindustrial",
        "east_asian_imperial",
        "wuxia_martial",
        "xianxia_mythic",
        "age_of_sail_gunpowder",
        "industrial_clockwork",
        "modern",
        "scavenged_salvage",
        "near_future_cyber",
        "interstellar_ftl",
        "magic_arcane",
        "elemental_spiritual",
        "magitech_hybrid",
        "biotech_organic",
      ])
      .default(""),
    climateAndAtmosphere: z.string().default(""),
    societyAndCulture: z.string().default(""),
    rulesAndConstraints: z.string().default(""),
    forbiddenElements: z.array(z.string()).default([]),
    locations: z.array(worldLocationSchema).default([]),
    updatedAt: z.string().default(() => new Date().toISOString()),
  })
  .default(createEmptyWorld);

const mapSelectionBoxSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});

const worldMapVersionSchema = z.object({
  id: z.string(),
  version: z.string(),
  major: z.number().int().min(1),
  minor: z.number().int().min(0),
  label: z.string().default(""),
  promptUsed: z.string().default(""),
  editInstruction: z.string().default(""),
  selectionBox: mapSelectionBoxSchema.nullable().default(null),
  thumbnailDataUrl: z.string().nullable().default(null),
  imageStorageKey: z.string().nullable().default(null),
  model: z.string().default(""),
  createdAt: z.string(),
});

const worldMapRegionSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(["region", "city", "landmark", "biome", "route"]).default("region"),
  color: z.string().default("#38BDF8"),
  bounds: mapSelectionBoxSchema,
  summary: z.string().default(""),
  characterIds: z.array(z.string()).default([]),
  childMapNodeId: z.string().nullable().default(null),
  createdAt: z.string(),
});

const worldMapNodeSchema = z.object({
  id: z.string(),
  name: z.string(),
  level: z.enum(["world", "continent", "region"]).default("world"),
  parentId: z.string().nullable().default(null),
  parentRegionId: z.string().nullable().default(null),
  parentBounds: mapSelectionBoxSchema.nullable().default(null),
  mapStyle: z
    .enum([
      "parchment_atlas",
      "ink_wash_scroll",
      "fantasy_illustrated",
      "topographic_satellite",
      "tactical_dark",
    ])
    .default("parchment_atlas"),
  terrainPrompt: z.string().default(""),
  loreNotes: z.string().default(""),
  versions: z.array(worldMapVersionSchema).default([]),
  activeVersionId: z.string().nullable().default(null),
  regions: z.array(worldMapRegionSchema).default([]),
  updatedAt: z.string(),
});

const worldMapSchema = z
  .object({
    activeNodeId: z.string(),
    nodes: z.array(worldMapNodeSchema),
  })
  .optional();

export const storyProjectSchema = z.object({
  id: z.string(),
  title: z.string(),
  logline: z.string(),
  genre: z.string(),
  isExample: z.boolean().optional().default(false),
  world: worldSchema,
  worldMap: worldMapSchema,
  characters: z.array(characterSchema),
  nodes: z.array(plotNodeSchema),
  edges: z.array(plotEdgeSchema),
  sparks: z.array(sparkSchema),
  brainstormEdges: z.array(brainstormEdgeSchema).default([]),
  checks: z.array(checkRecordSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const workspaceSchema = z.object({
  schemaVersion: z.literal(1),
  activeStoryId: z.string(),
  stories: z.array(storyProjectSchema).min(1),
});

export function dedupeStories(stories: StoryProject[]): StoryProject[] {
  const byId = new Map<string, StoryProject>();
  for (const raw of stories) {
    const story: StoryProject = raw.id === EXAMPLE_STORY_ID ? { ...raw, isExample: true } : raw;
    const existing = byId.get(story.id);
    if (!existing || story.updatedAt > existing.updatedAt) {
      byId.set(story.id, story);
    }
  }
  return Array.from(byId.values());
}

export function loadWorkspace(): StoryWorkspaceData {
  if (typeof window === "undefined") {
    return createInitialWorkspace();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialWorkspace();
      saveWorkspace(initial);
      return initial;
    }
    const parsed: unknown = JSON.parse(raw);
    const validated = workspaceSchema.safeParse(parsed);
    if (!validated.success) {
      const fallback = createInitialWorkspace();
      return fallback;
    }
    const data = validated.data;
    // Deduplicate by story ID and mark any legacy seeded example story explicitly
    const normalizedStories = dedupeStories(data.stories);

    // If a returning browser only has the seeded example story (no personal stories yet),
    // start them on a clean fresh story while keeping the example available as a reference.
    const hasPersonalStory = normalizedStories.some(
      (s) => !s.isExample && s.id !== EXAMPLE_STORY_ID,
    );
    if (!hasPersonalStory) {
      const fresh = createBlankStory("Untitled Story", "", "");
      const migrated: StoryWorkspaceData = {
        schemaVersion: 1,
        activeStoryId: fresh.id,
        stories: dedupeStories([fresh, ...normalizedStories]),
      };
      saveWorkspace(migrated);
      return migrated;
    }

    const activeExists = normalizedStories.some((s) => s.id === data.activeStoryId);
    const result: StoryWorkspaceData = {
      ...data,
      stories: normalizedStories,
      activeStoryId: activeExists
        ? data.activeStoryId
        : (normalizedStories[0]?.id ?? data.activeStoryId),
    };
    if (normalizedStories.length !== data.stories.length) {
      saveWorkspace(result);
    }
    return result;
  } catch {
    return createInitialWorkspace();
  }
}

export function saveWorkspace(data: StoryWorkspaceData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

export function parseImportedWorkspace(
  rawJson: string,
): { ok: true; data: StoryWorkspaceData } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    const validated = workspaceSchema.safeParse(parsed);
    if (!validated.success) {
      return {
        ok: false,
        error: "File does not match Story Time workspace schema (v1).",
      };
    }
    return {
      ok: true,
      data: {
        ...validated.data,
        stories: dedupeStories(validated.data.stories),
      },
    };
  } catch {
    return { ok: false, error: "Could not parse JSON file." };
  }
}

export function dedupeStyleReferences(refs: AccountStyleReference[]): AccountStyleReference[] {
  const seen = new Map<string, AccountStyleReference>();
  for (const ref of refs) {
    const validated = accountStyleReferenceSchema.safeParse(ref);
    if (!validated.success) continue;
    if (!seen.has(validated.data.id)) {
      seen.set(validated.data.id, validated.data);
    }
  }
  return Array.from(seen.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_ACCOUNT_STYLE_REFS);
}

export function loadStyleReferenceLibrary(): AccountStyleReference[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STYLE_REFS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return dedupeStyleReferences(parsed as AccountStyleReference[]);
  } catch {
    return [];
  }
}

export function saveStyleReferenceLibrary(refs: AccountStyleReference[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STYLE_REFS_STORAGE_KEY,
      JSON.stringify(dedupeStyleReferences(refs)),
    );
  } catch {
    // Ignore localStorage quota errors.
  }
}
