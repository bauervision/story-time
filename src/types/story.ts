export type BeatType =
  "inciting" | "rising" | "midpoint" | "twist" | "climax" | "subplot" | "resolution" | "scene";

export type NodeStatus = "idea" | "outlined" | "drafting" | "solid";

export type EdgeKind = "sequence" | "cause" | "branch" | "subplot";

export type CharacterRole =
  "protagonist" | "antagonist" | "deuteragonist" | "mentor" | "foil" | "supporting";

export type SparkCategory = "plot" | "scene" | "dialogue" | "character" | "world" | "twist";

export type CheckVerdict = "aligned" | "tension" | "out_of_character";

export type WorkspaceTab = "flow" | "codex" | "sparks" | "check";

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
  color: string;
  archetype: string;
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
  promotedNodeId: string | null;
  createdAt: string;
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
  characters: CharacterProfile[];
  nodes: PlotNode[];
  edges: PlotEdge[];
  sparks: IdeaSpark[];
  checks: CharacterCheckRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface StoryWorkspaceData {
  schemaVersion: 1;
  activeStoryId: string;
  stories: StoryProject[];
}
