import type {
  BeatType,
  BrainstormEdgeKind,
  CharacterRole,
  CheckVerdict,
  EdgeKind,
  NodeStatus,
  SparkCategory,
} from "@/types/story";

export const CHARACTER_COLORS = [
  { name: "Sky", hex: "#38BDF8" },
  { name: "Rose", hex: "#F472B6" },
  { name: "Emerald", hex: "#34D399" },
  { name: "Amber", hex: "#FBBF24" },
  { name: "Violet", hex: "#A78BFA" },
  { name: "Coral", hex: "#FB7185" },
  { name: "Teal", hex: "#2DD4BF" },
  { name: "Orange", hex: "#FB923C" },
] as const;

export const ARCHETYPE_PRESETS = [
  "Reluctant Hero",
  "Investigator",
  "Wise Mentor",
  "Trickster",
  "Tragic Visionary",
  "Guardian",
  "Rebel / Outlaw",
  "Mastermind",
  "Caregiver",
  "Foil / Rival",
  "Anti-Hero",
  "Everyperson",
] as const;

export const GENDER_OPTIONS = [
  "Female",
  "Male",
  "Non-binary",
  "Androgynous",
  "Genderfluid",
] as const;

export const REMIX_ELEMENT_PRESETS = [
  "Face & eyes",
  "Hair",
  "Expression",
  "Outfit & silhouette",
  "Lighting & mood",
  "Color palette",
] as const;

export const BEAT_TYPE_META: Record<
  BeatType,
  { label: string; accent: string; bgClass: string; textClass: string; borderClass: string }
> = {
  inciting: {
    label: "Inciting",
    accent: "#38BDF8",
    bgClass: "bg-sky-500/15",
    textClass: "text-sky-300",
    borderClass: "border-sky-500/35",
  },
  rising: {
    label: "Rising Action",
    accent: "#818CF8",
    bgClass: "bg-indigo-500/15",
    textClass: "text-indigo-300",
    borderClass: "border-indigo-500/35",
  },
  midpoint: {
    label: "Midpoint",
    accent: "#FBBF24",
    bgClass: "bg-amber-500/15",
    textClass: "text-amber-300",
    borderClass: "border-amber-500/35",
  },
  twist: {
    label: "Twist",
    accent: "#F472B6",
    bgClass: "bg-pink-500/15",
    textClass: "text-pink-300",
    borderClass: "border-pink-500/35",
  },
  climax: {
    label: "Climax",
    accent: "#FB7185",
    bgClass: "bg-rose-500/15",
    textClass: "text-rose-300",
    borderClass: "border-rose-500/35",
  },
  subplot: {
    label: "Subplot",
    accent: "#A78BFA",
    bgClass: "bg-violet-500/15",
    textClass: "text-violet-300",
    borderClass: "border-violet-500/35",
  },
  resolution: {
    label: "Resolution",
    accent: "#34D399",
    bgClass: "bg-emerald-500/15",
    textClass: "text-emerald-300",
    borderClass: "border-emerald-500/35",
  },
  scene: {
    label: "Scene",
    accent: "#94A3B8",
    bgClass: "bg-slate-500/15",
    textClass: "text-slate-300",
    borderClass: "border-slate-500/35",
  },
};

export const NODE_STATUS_META: Record<
  NodeStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  idea: { label: "Idea", dotClass: "bg-slate-400", textClass: "text-slate-400" },
  outlined: { label: "Outlined", dotClass: "bg-amber-400", textClass: "text-amber-300" },
  drafting: { label: "Drafting", dotClass: "bg-sky-400", textClass: "text-sky-300" },
  solid: { label: "Solid", dotClass: "bg-emerald-400", textClass: "text-emerald-300" },
};

export const EDGE_KIND_META: Record<EdgeKind, { label: string; stroke: string; dashed?: boolean }> =
  {
    sequence: { label: "Sequence", stroke: "#64748B" },
    cause: { label: "Cause -> Effect", stroke: "#818CF8" },
    branch: { label: "What-If Branch", stroke: "#FBBF24", dashed: true },
    subplot: { label: "Subplot Thread", stroke: "#A78BFA", dashed: true },
  };

export const BRAINSTORM_EDGE_META: Record<
  BrainstormEdgeKind,
  { label: string; stroke: string; dashed?: boolean }
> = {
  leads_to: { label: "Leads To", stroke: "#818CF8" },
  combines: { label: "Combines With", stroke: "#34D399" },
  supports: { label: "Supports", stroke: "#38BDF8" },
  conflicts: { label: "Conflicts With", stroke: "#FB7185", dashed: true },
  foreshadows: { label: "Foreshadows", stroke: "#A78BFA", dashed: true },
  what_if: { label: "What If?", stroke: "#FBBF24", dashed: true },
};

export const CHARACTER_ROLE_LABELS: Record<CharacterRole, string> = {
  protagonist: "Protagonist",
  antagonist: "Antagonist",
  deuteragonist: "Deuteragonist",
  mentor: "Mentor",
  foil: "Foil",
  supporting: "Supporting",
};

export const SPARK_CATEGORY_META: Record<
  SparkCategory,
  { label: string; accent: string; badgeClass: string }
> = {
  plot: {
    label: "Plot Hook",
    accent: "#818CF8",
    badgeClass: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  },
  scene: {
    label: "Scene Idea",
    accent: "#38BDF8",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  dialogue: {
    label: "Dialogue",
    accent: "#34D399",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  character: {
    label: "Character",
    accent: "#F472B6",
    badgeClass: "bg-pink-500/15 text-pink-300 border-pink-500/30",
  },
  world: {
    label: "World",
    accent: "#A78BFA",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  },
  twist: {
    label: "Twist",
    accent: "#FBBF24",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  theme: {
    label: "Theme",
    accent: "#2DD4BF",
    badgeClass: "bg-teal-500/15 text-teal-300 border-teal-500/30",
  },
  question: {
    label: "What If?",
    accent: "#FB923C",
    badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  },
};

export const VERDICT_META: Record<
  CheckVerdict,
  { label: string; badgeClass: string; summaryText: string }
> = {
  aligned: {
    label: "In Character",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
    summaryText: "Matches their established drives, temperament, and Codex guardrails.",
  },
  tension: {
    label: "Plausible with Tension",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/35",
    summaryText: "Possible under pressure, but needs visible hesitation or cost on the page.",
  },
  out_of_character: {
    label: "Out of Character",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/35",
    summaryText: "Contradicts core traits or boundaries unless an earlier beat changes them.",
  },
};
