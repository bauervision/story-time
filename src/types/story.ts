export type BeatType =
  "inciting" | "rising" | "midpoint" | "twist" | "climax" | "subplot" | "resolution" | "scene";

export type NodeStatus = "idea" | "outlined" | "drafting" | "solid";

export type EdgeKind = "sequence" | "cause" | "branch" | "subplot";

export type CharacterRole =
  "protagonist" | "antagonist" | "deuteragonist" | "mentor" | "foil" | "supporting";

export type EnneagramNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type EnneagramInstinct = "sp" | "so" | "sx" | "";

export interface CharacterEnneagram {
  type: EnneagramNumber | null;
  wing: EnneagramNumber | null;
  instinct: EnneagramInstinct;
  customNotes: string;
}

export type LookArtStyle =
  | "cinematic_portrait"
  | "toon_animated"
  | "stylized_3d"
  | "painterly_concept"
  | "illustrated_novel"
  | "noir_charcoal"
  | "comic_graphic"
  | "editorial_illustration";

export type LookFraming = "full_body" | "three_quarter" | "bust_portrait";

export type LookCameraView = "front" | "three_quarter_turn" | "side_left" | "side_right" | "back";

export type LookPose = "natural" | "t_pose" | "a_pose" | "action";

export type LookBackgroundMode = "world_scene" | "studio_neutral" | "no_background";

export interface CharacterLookSpec {
  ageRange: string;
  buildAndHeight: string;
  faceAndFeatures: string;
  hair: string;
  clothingStyle: string;
  distinctiveDetails: string;
  artStyle: LookArtStyle;
  framing: LookFraming;
  cameraView: LookCameraView;
  pose: LookPose;
  backgroundMode: LookBackgroundMode;
  lightingMood: string;
  extraPrompt: string;
  worldConflictOverride?: string;
}

export interface LookRemixReference {
  versionId: string;
  versionLabel: string;
  takeWhat: string;
}

export interface CharacterLookVersion {
  id: string;
  version: string;
  major: number;
  minor: number;
  label: string;
  promptUsed: string;
  specSnapshot: CharacterLookSpec;
  remixRefs: LookRemixReference[];
  thumbnailDataUrl: string | null;
  imageStorageKey: string | null;
  source: "ai" | "upload" | "blueprint";
  model: string;
  notes: string;
  createdAt: string;
}

export type SparkCategory =
  "plot" | "scene" | "dialogue" | "character" | "world" | "twist" | "theme" | "question";

export type BrainstormEdgeKind =
  "leads_to" | "combines" | "supports" | "conflicts" | "foreshadows" | "what_if";

export type CheckVerdict = "aligned" | "tension" | "out_of_character";

export type WorkspaceTab = "world" | "sparks" | "codex" | "flow" | "check";

export type WorldSettingPreset =
  | "custom"
  | "post_apocalyptic"
  | "cyberpunk"
  | "high_fantasy"
  | "steampunk_victorian"
  | "space_opera"
  | "modern_contemporary"
  | "historical"
  | "noir_midcentury"
  | "solarpunk"
  | "gothic_horror";

export type WorldTechLevel =
  | ""
  | "stone_ancient"
  | "medieval_preindustrial"
  | "industrial_clockwork"
  | "modern"
  | "scavenged_salvage"
  | "near_future_cyber"
  | "interstellar_ftl"
  | "magic_arcane";

export interface WorldLocation {
  id: string;
  name: string;
  vibe: string;
  significance: string;
}

export interface AccountStyleReference {
  id: string;
  name: string;
  notes: string;
  imageDataUrl: string;
  createdAt: string;
}

export interface StoryWorld {
  settingPreset: WorldSettingPreset;
  visualStyle: LookArtStyle;
  styleReferenceId?: string | null;
  styleReferenceName?: string;
  styleReferenceNotes?: string;
  styleReferenceDataUrl?: string | null;
  name: string;
  planetOrRealm: string;
  timePeriod: string;
  techLevel: WorldTechLevel;
  climateAndAtmosphere: string;
  societyAndCulture: string;
  rulesAndConstraints: string;
  forbiddenElements: string[];
  locations: WorldLocation[];
  updatedAt: string;
}

export interface CharacterRelationship {
  id: string;
  targetCharacterId: string;
  label: string;
  dynamic: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  role: CharacterRole;
  gender: string;
  color: string;
  archetype: string;
  enneagram: CharacterEnneagram;
  lookSpec: CharacterLookSpec;
  lookVersions: CharacterLookVersion[];
  activeLookVersionId: string | null;
  traits: string[];
  temperament: string;
  coreDesire: string;
  deepFear: string;
  moralCompass: string;
  underPressure: string;
  linesNeverCrossed: string;
  voiceNotes: string;
  sampleQuote: string;
  arcStart: string;
  arcMidpoint: string;
  arcEnd: string;
  relationships: CharacterRelationship[];
  notes: string;
  updatedAt: string;
}

export interface NodeCharacterBeat {
  characterId: string;
  stateEntering: string;
  arcShift: string;
  reactionCheckNote: string;
}

export interface PlotNode {
  id: string;
  title: string;
  beatType: BeatType;
  act: string;
  status: NodeStatus;
  summary: string;
  content: string;
  position: { x: number; y: number };
  characterIds: string[];
  characterBeats: Record<string, NodeCharacterBeat>;
  updatedAt: string;
}

export interface PlotEdge {
  id: string;
  source: string;
  target: string;
  kind: EdgeKind;
  label: string;
}

export interface IdeaSpark {
  id: string;
  title: string;
  body: string;
  category: SparkCategory;
  characterIds: string[];
  position?: { x: number; y: number };
  promotedNodeId: string | null;
  createdAt: string;
}

export interface BrainstormEdge {
  id: string;
  source: string;
  target: string;
  kind: BrainstormEdgeKind;
  label: string;
}

export interface CharacterCheckRecord {
  id: string;
  characterId: string;
  nodeId: string | null;
  scenario: string;
  verdict: CheckVerdict;
  mode: "structured" | "ai";
  summary: string;
  supportingTraits: string[];
  frictionPoints: string[];
  likelyResponse: string;
  sampleDialogue: string;
  createdAt: string;
}

export interface StoryProject {
  id: string;
  title: string;
  logline: string;
  genre: string;
  isExample?: boolean;
  world: StoryWorld;
  characters: CharacterProfile[];
  nodes: PlotNode[];
  edges: PlotEdge[];
  sparks: IdeaSpark[];
  brainstormEdges: BrainstormEdge[];
  checks: CharacterCheckRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface StoryWorkspaceData {
  schemaVersion: 1;
  activeStoryId: string;
  stories: StoryProject[];
}
