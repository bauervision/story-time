import type {
  CharacterEnneagram,
  CharacterLookSpec,
  CharacterProfile,
  EnneagramInstinct,
  EnneagramNumber,
  LookArtStyle,
  LookRemixReference,
  StoryWorld,
} from "@/types/story";
import { CHARACTER_ROLE_LABELS } from "@/lib/constants";
import { formatWorldSummaryForPrompt } from "@/lib/world";

export type EnneagramCenter = "instinct" | "heart" | "head";

export interface EnneagramTypeDefinition {
  number: EnneagramNumber;
  name: string;
  subtitle: string;
  center: EnneagramCenter;
  centerLabel: string;
  accent: string;
  coreMotivation: string;
  coreFear: string;
  blindSpot: string;
  underStress: { target: EnneagramNumber; note: string };
  inGrowth: { target: EnneagramNumber; note: string };
  wings: [
    { wing: EnneagramNumber; label: string; flavor: string },
    { wing: EnneagramNumber; label: string; flavor: string },
  ];
  suggestedTraits: string[];
  visualDemeanor: string;
}

export const ENNEAGRAM_TYPES: Record<EnneagramNumber, EnneagramTypeDefinition> = {
  1: {
    number: 1,
    name: "The Reformer",
    subtitle: "Principled · Purposeful · Self-Controlled",
    center: "instinct",
    centerLabel: "Gut / Instinct",
    accent: "#38BDF8",
    coreMotivation: "To be good, have integrity, and improve what is broken or unjust.",
    coreFear: "Being corrupt, defective, wrong, or morally compromised.",
    blindSpot:
      "Mistaking personal standards for universal truth and hiding quiet resentment behind duty.",
    underStress: {
      target: 4,
      note: "Becomes moody, self-critical, and convinced no one else carries the burden.",
    },
    inGrowth: {
      target: 7,
      note: "Loosens rigid control, welcomes spontaneity, and accepts imperfect humanity.",
    },
    wings: [
      { wing: 9, label: "1w9 Idealist", flavor: "Calm, measured, quietly principled, detached." },
      { wing: 2, label: "1w2 Advocate", flavor: "Warm, hands-on, actively crusading for others." },
    ],
    suggestedTraits: ["Principled", "Meticulous", "Self-critical", "Orderly", "Guarded"],
    visualDemeanor: "composed upright posture, focused gaze, neat intentional details",
  },
  2: {
    number: 2,
    name: "The Helper",
    subtitle: "Generous · Attuned · People-Centered",
    center: "heart",
    centerLabel: "Heart / Feeling",
    accent: "#F472B6",
    coreMotivation: "To feel loved, needed, and indispensable to the people they care for.",
    coreFear: "Being unwanted, unloved, or expendable.",
    blindSpot: "Giving strategically to secure attachment while denying their own unspoken needs.",
    underStress: {
      target: 8,
      note: "Turns suddenly controlling, sharp, or confrontational when feeling taken for granted.",
    },
    inGrowth: {
      target: 4,
      note: "Names their own emotional truth honestly without needing to earn affection.",
    },
    wings: [
      {
        wing: 1,
        label: "2w1 Servant",
        flavor: "Dutiful, moral, caring through practical service.",
      },
      { wing: 3, label: "2w3 Host", flavor: "Magnetic, socially adept, ambitious for connection." },
    ],
    suggestedTraits: ["Empathetic", "Warm", "Protective", "Persuasive", "Self-sacrificing"],
    visualDemeanor: "approachable warmth, expressive attentive eyes, subtle emotional intensity",
  },
  3: {
    number: 3,
    name: "The Achiever",
    subtitle: "Driven · Adaptable · Image-Conscious",
    center: "heart",
    centerLabel: "Heart / Feeling",
    accent: "#FBBF24",
    coreMotivation: "To feel valuable, admired, and unmistakably successful.",
    coreFear: "Being worthless, exposed as a fraud, or failing in public.",
    blindSpot:
      "Confusing performance with authentic identity and outrunning grief through busyness.",
    underStress: {
      target: 9,
      note: "Shuts down, numbs out, and goes through the motions on autopilot.",
    },
    inGrowth: {
      target: 6,
      note: "Drops the polish, commits loyally to a team, and values honesty over optics.",
    },
    wings: [
      {
        wing: 2,
        label: "3w2 Charmer",
        flavor: "Charismatic, personable, wins rooms effortlessly.",
      },
      { wing: 4, label: "3w4 Professional", flavor: "Intense, refined, driven to leave a legacy." },
    ],
    suggestedTraits: ["Ambitious", "Poised", "Pragmatic", "Competitive", "Image-conscious"],
    visualDemeanor: "polished presence, confident bearing, sharp well-curated styling",
  },
  4: {
    number: 4,
    name: "The Individualist",
    subtitle: "Expressive · Introspective · Depth-Seeking",
    center: "heart",
    centerLabel: "Heart / Feeling",
    accent: "#A78BFA",
    coreMotivation: "To find personal meaning, authenticity, and an identity uniquely their own.",
    coreFear: "Having no real identity, significance, or place where they truly belong.",
    blindSpot:
      "Fixating on what is missing or broken so intensely that they push away present joy.",
    underStress: {
      target: 2,
      note: "Becomes overly entangled, seeking reassurance and validation from others.",
    },
    inGrowth: {
      target: 1,
      note: "Channels raw emotion into disciplined craft, objectivity, and steady action.",
    },
    wings: [
      { wing: 3, label: "4w3 Aristocrat", flavor: "Theatrical, driven, wants depth recognized." },
      {
        wing: 5,
        label: "4w5 Bohemian",
        flavor: "Reclusive, observant, deeply eccentric and cerebral.",
      },
    ],
    suggestedTraits: ["Introspective", "Romantic", "Articulate", "Melancholic", "Unconventional"],
    visualDemeanor: "expressive soulful gaze, distinctive artistic silhouette, evocative details",
  },
  5: {
    number: 5,
    name: "The Investigator",
    subtitle: "Perceptive · Private · Analytical",
    center: "head",
    centerLabel: "Head / Thinking",
    accent: "#2DD4BF",
    coreMotivation: "To understand how the world works and remain self-sufficient and capable.",
    coreFear: "Being overwhelmed, helpless, depleted, or intruded upon.",
    blindSpot:
      "Detaching into observation as armor—studying life from the margins instead of stepping in.",
    underStress: {
      target: 7,
      note: "Scatters focus, chases frantic distractions, and talks rapidly to evade vulnerability.",
    },
    inGrowth: {
      target: 8,
      note: "Steps decisively into action, trusts gut instinct, and claims space with authority.",
    },
    wings: [
      {
        wing: 4,
        label: "5w4 Iconoclast",
        flavor: "Imaginative, moody, drawn to hidden aesthetics.",
      },
      {
        wing: 6,
        label: "5w6 Problem Solver",
        flavor: "Methodical, skeptical, loyal to trusted facts.",
      },
    ],
    suggestedTraits: ["Observant", "Methodical", "Private", "Analytical", "Skeptical"],
    visualDemeanor:
      "watchful quiet intensity, understated practical attire, sharp calculating eyes",
  },
  6: {
    number: 6,
    name: "The Loyalist",
    subtitle: "Vigilant · Committed · Questioning",
    center: "head",
    centerLabel: "Head / Thinking",
    accent: "#818CF8",
    coreMotivation:
      "To secure safety, trustworthy alliances, and solid ground in an uncertain world.",
    coreFear: "Being without support, betrayed, or caught unprepared.",
    blindSpot:
      "Projecting worst-case scenarios onto allies and testing loyalty until trust fractures.",
    underStress: {
      target: 3,
      note: "Overworks, hides anxiety behind tough competence, and chases external proof.",
    },
    inGrowth: {
      target: 9,
      note: "Quiets the inner alarm, trusts their own judgment, and meets chaos with calm.",
    },
    wings: [
      { wing: 5, label: "6w5 Defender", flavor: "Cautious, analytical, self-reliant strategist." },
      { wing: 7, label: "6w7 Buddy", flavor: "Witty, loyal, uses dry humor to defuse dread." },
    ],
    suggestedTraits: ["Vigilant", "Loyal", "Skeptical", "Resourceful", "Protective"],
    visualDemeanor: "alert guarded expression, practical layered clothing, watchful posture",
  },
  7: {
    number: 7,
    name: "The Enthusiast",
    subtitle: "Spontaneous · Inventive · Restless",
    center: "head",
    centerLabel: "Head / Thinking",
    accent: "#FB923C",
    coreMotivation: "To stay free, exhilarated, and open to endless possibilities.",
    coreFear: "Being trapped in pain, deprivation, boredom, or emotional limitation.",
    blindSpot:
      "Reframing grief and consequences away with charm or motion before they can truly land.",
    underStress: {
      target: 1,
      note: "Turns unexpectedly impatient, rigid, and sharply critical when boxed in.",
    },
    inGrowth: {
      target: 5,
      note: "Slows down, commits deeply to one truth, and sits with hard silence.",
    },
    wings: [
      { wing: 6, label: "7w6 Entertainer", flavor: "Playful, quick-witted, loyal to their crew." },
      { wing: 8, label: "7w8 Realist", flavor: "Bold, brassy, fearless appetite for high stakes." },
    ],
    suggestedTraits: ["Restless", "Quick-witted", "Improvisational", "Charming", "Evasive"],
    visualDemeanor: "kinetic lively energy, mischievous half-smile, dynamic windswept styling",
  },
  8: {
    number: 8,
    name: "The Challenger",
    subtitle: "Decisive · Fierce · Protective",
    center: "instinct",
    centerLabel: "Gut / Instinct",
    accent: "#FB7185",
    coreMotivation:
      "To protect themselves and their own, stay in control, and confront weakness or tyranny.",
    coreFear: "Being harmed, controlled, betrayed, or made vulnerable.",
    blindSpot:
      "Underestimating the force of their own intensity and equating tenderness with weakness.",
    underStress: {
      target: 5,
      note: "Withdraws behind iron walls, hoards information, and plots silently alone.",
    },
    inGrowth: {
      target: 2,
      note: "Uses strength with open-hearted mercy and lets trusted people see their softer core.",
    },
    wings: [
      {
        wing: 7,
        label: "8w7 Maverick",
        flavor: "Audacious, impulsive, charges headlong into conflict.",
      },
      {
        wing: 9,
        label: "8w9 Bear",
        flavor: "Quietly formidable, steady, devastating when provoked.",
      },
    ],
    suggestedTraits: ["Fiercely protective", "Blunt", "Decisive", "Defiant", "Commanding"],
    visualDemeanor: "commanding grounded stance, direct uncompromising gaze, weathered resilience",
  },
  9: {
    number: 9,
    name: "The Peacemaker",
    subtitle: "Steady · Receptive · Harmonizing",
    center: "instinct",
    centerLabel: "Gut / Instinct",
    accent: "#34D399",
    coreMotivation: "To keep inner and outer peace, belonging, and unbroken connection.",
    coreFear: "Loss, fragmentation, separation, or irreparable conflict.",
    blindSpot:
      "Minimizing their own anger and desires until quiet stubbornness or sudden rupture erupts.",
    underStress: {
      target: 6,
      note: "Spirals into anxious second-guessing, suspicion, and passive resistance.",
    },
    inGrowth: {
      target: 3,
      note: "Claims their own voice decisively and steps forward as a visible leader.",
    },
    wings: [
      { wing: 8, label: "9w8 Referee", flavor: "Grounded, wry, quietly immovable under pressure." },
      { wing: 1, label: "9w1 Dreamer", flavor: "Gentle, imaginative, guided by quiet idealism." },
    ],
    suggestedTraits: ["Steady", "Diplomatic", "Conflict-avoidant", "Observant", "Quietly stubborn"],
    visualDemeanor: "calm grounded gaze, relaxed natural posture, understated earthy textures",
  },
};

export const ENNEAGRAM_NUMBERS: EnneagramNumber[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const ENNEAGRAM_INSTINCT_META: Record<
  Exclude<EnneagramInstinct, "">,
  { code: string; label: string; summary: string }
> = {
  sp: {
    code: "SP",
    label: "Self-Preservation",
    summary: "Focused on security, survival, resources, comfort, and personal boundaries.",
  },
  so: {
    code: "SO",
    label: "Social",
    summary: "Attuned to group dynamics, status, alliances, belonging, and collective duty.",
  },
  sx: {
    code: "SX",
    label: "One-to-One (Intensity)",
    summary: "Drawn to magnetic chemistry, high-stakes intimacy, rivalry, and singular focus.",
  },
};

export const LOOK_ART_STYLE_META: Record<
  LookArtStyle,
  { label: string; shortLabel: string; promptCue: string }
> = {
  cinematic_portrait: {
    label: "Cinematic Portrait",
    shortLabel: "Cinematic",
    promptCue:
      "cinematic film still portrait, 85mm lens, shallow depth of field, natural skin texture, moody theatrical lighting",
  },
  painterly_concept: {
    label: "Painterly Concept Art",
    shortLabel: "Concept Art",
    promptCue:
      "richly textured painterly character concept art, expressive brushwork, atmospheric rim lighting, museum-grade illustration",
  },
  illustrated_novel: {
    label: "Illustrated Novel",
    shortLabel: "Book Plate",
    promptCue:
      "classic literary book illustration portrait, refined ink linework with layered gouache washes, timeless editorial finish",
  },
  noir_charcoal: {
    label: "Noir Charcoal & Ink",
    shortLabel: "Noir Ink",
    promptCue:
      "dramatic chiaroscuro charcoal and ink portrait, high-contrast shadow play, subtle metallic highlight accents",
  },
  editorial_illustration: {
    label: "Stylized Editorial",
    shortLabel: "Stylized",
    promptCue:
      "sharp contemporary stylized character portrait, bold graphic lighting, expressive silhouette and cohesive color story",
  },
};

export function createEmptyEnneagram(): CharacterEnneagram {
  return {
    type: null,
    wing: null,
    instinct: "",
    customNotes: "",
  };
}

export function createEmptyLookSpec(): CharacterLookSpec {
  return {
    ageRange: "",
    buildAndHeight: "",
    faceAndFeatures: "",
    hair: "",
    clothingStyle: "",
    distinctiveDetails: "",
    artStyle: "cinematic_portrait",
    lightingMood: "",
    extraPrompt: "",
    worldConflictOverride: "",
  };
}

export function formatEnneagramBadge(enneagram?: CharacterEnneagram | null): string | null {
  if (!enneagram?.type) return null;
  const base = enneagram.wing ? `${enneagram.type}w${enneagram.wing}` : `Type ${enneagram.type}`;
  const instinct = enneagram.instinct ? ` · ${enneagram.instinct.toUpperCase()}` : "";
  return `${base}${instinct}`;
}

export function computeNextLookVersion(
  existing: Array<{ major: number; minor: number }>,
  bump: "minor" | "major",
): { major: number; minor: number; version: string } {
  if (existing.length === 0) {
    return { major: 1, minor: 0, version: "v1.0" };
  }
  const latest = existing.reduce((best, cur) => {
    if (cur.major > best.major) return cur;
    if (cur.major === best.major && cur.minor > best.minor) return cur;
    return best;
  }, existing[0]!);

  if (bump === "major") {
    const nextMajor = latest.major + 1;
    return { major: nextMajor, minor: 0, version: `v${nextMajor}.0` };
  }
  const nextMinor = latest.minor + 1;
  return { major: latest.major, minor: nextMinor, version: `v${latest.major}.${nextMinor}` };
}

export function buildCharacterLookPrompt(params: {
  character: Pick<CharacterProfile, "name" | "role" | "gender" | "archetype" | "enneagram">;
  storyTitle: string;
  storyGenre: string;
  world?: StoryWorld | null;
  spec: CharacterLookSpec;
  remixRefs: LookRemixReference[];
}): string {
  const { character, storyTitle, storyGenre, world, spec, remixRefs } = params;
  const styleMeta = LOOK_ART_STYLE_META[spec.artStyle] ?? LOOK_ART_STYLE_META.cinematic_portrait;
  const enneaDef = character.enneagram?.type ? ENNEAGRAM_TYPES[character.enneagram.type] : null;
  const roleLabel = CHARACTER_ROLE_LABELS[character.role] ?? character.role;
  const worldSummary = formatWorldSummaryForPrompt(world);

  const lines: string[] = [
    `Create a single-character 3:4 portrait illustration for fiction writing reference (no text, no watermark, no split panels, no borders).`,
    `Style: ${styleMeta.promptCue}.`,
    `Story setting/genre: "${storyTitle}" (${storyGenre || "Fiction"}).`,
  ];

  if (worldSummary) {
    lines.push(
      `Story World & Environment (wardrobe, materials, background hints, and atmosphere must stay grounded in this world):\n- ${worldSummary}`,
    );
  }

  lines.push(
    `Character identity: ${character.name || "Unnamed character"}, ${character.gender ? `${character.gender}, ` : ""}${roleLabel}${character.archetype ? ` — ${character.archetype}` : ""}.`,
  );

  if (enneaDef) {
    const wingLabel = character.enneagram.wing
      ? `${enneaDef.number}w${character.enneagram.wing}`
      : `Type ${enneaDef.number}`;
    lines.push(
      `Psychological expression (Enneagram ${wingLabel} — ${enneaDef.name}): convey ${enneaDef.visualDemeanor}; subtle inner drive: ${enneaDef.coreMotivation}`,
    );
  }

  const physicalParts = [
    spec.ageRange ? `Age: ${spec.ageRange}` : "",
    spec.buildAndHeight ? `Build & posture: ${spec.buildAndHeight}` : "",
    spec.faceAndFeatures ? `Face & features: ${spec.faceAndFeatures}` : "",
    spec.hair ? `Hair: ${spec.hair}` : "",
    spec.clothingStyle ? `Wardrobe: ${spec.clothingStyle}` : "",
    spec.distinctiveDetails ? `Distinctive details/props: ${spec.distinctiveDetails}` : "",
    spec.lightingMood ? `Lighting & atmosphere: ${spec.lightingMood}` : "",
  ].filter(Boolean);

  if (physicalParts.length > 0) {
    lines.push(`Visual specifics:\n- ${physicalParts.join("\n- ")}`);
  }

  if (remixRefs.length > 0) {
    const remixInstructions = remixRefs
      .map(
        (ref, idx) =>
          `${idx + 1}. From attached reference image [${ref.versionLabel}], preserve and blend: ${ref.takeWhat || "overall likeness and visual cues"}.`,
      )
      .join("\n");
    lines.push(
      `Cross-version remix instructions (synthesize into one cohesive portrait of the same character):\n${remixInstructions}`,
    );
  }

  if (spec.worldConflictOverride?.trim()) {
    lines.push(
      `Intentional world contrast note (depict this contrast deliberately and believably): ${spec.worldConflictOverride.trim()}`,
    );
  }

  if (spec.extraPrompt.trim()) {
    lines.push(`Additional art direction: ${spec.extraPrompt.trim()}`);
  }

  return lines.join("\n\n");
}
