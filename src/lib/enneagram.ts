import type {
  CharacterEnneagram,
  CharacterLookSpec,
  CharacterProfile,
  CharacterRole,
  EnneagramInstinct,
  EnneagramNumber,
  LookArtStyle,
  LookBackgroundMode,
  LookCameraView,
  LookFraming,
  LookPose,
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
    visualDemeanor: "kinetic lively energy, mischievous half-smile, alert expressive posture",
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
  { label: string; shortLabel: string; tagline: string; accent: string; promptCue: string }
> = {
  cinematic_portrait: {
    label: "Realistic / Cinematic",
    shortLabel: "Realistic",
    tagline: "Photorealistic film still, natural skin texture, grounded lens depth",
    accent: "#38BDF8",
    promptCue:
      "cinematic live-action film still, photorealistic lighting, fine natural skin and fabric textures, grounded camera realism",
  },
  toon_animated: {
    label: "Toon / Cel-Shaded",
    shortLabel: "Toon",
    tagline: "Crisp 2D animated feature style, expressive silhouettes, bold cel shading",
    accent: "#F472B6",
    promptCue:
      "high-end 2D animated feature film character design, crisp clean ink linework, vibrant cel-shaded lighting, expressive readable proportions and stylized shapes",
  },
  stylized_3d: {
    label: "Stylized 3D Animated",
    shortLabel: "3D Animated",
    tagline: "Sculpted 3D feature look with hand-painted textures and rich lighting",
    accent: "#A78BFA",
    promptCue:
      "high-end stylized 3D animated feature film character render (sculpted expressive proportions, hand-painted tactile textures, cinematic rim light, subsurface skin shading)",
  },
  painterly_concept: {
    label: "Painterly Concept Art",
    shortLabel: "Painterly",
    tagline: "Rich brushwork, dramatic atmospheric studio lighting, AAA concept sheet",
    accent: "#FBBF24",
    promptCue:
      "richly textured painterly character concept art, expressive brushwork, atmospheric rim lighting, museum-grade illustration",
  },
  noir_charcoal: {
    label: "Noir / Chiaroscuro Ink",
    shortLabel: "Noir",
    tagline: "High-contrast shadow play, charcoal & ink grit, moody stark highlights",
    accent: "#94A3B8",
    promptCue:
      "dramatic chiaroscuro noir charcoal and ink concept art, deep high-contrast shadow play, gritty rain-slick texture and stark rim highlights",
  },
  comic_graphic: {
    label: "Graphic Novel / Comic",
    shortLabel: "Comic",
    tagline: "Bold inked contours, dynamic cross-hatching, punchy graphic color",
    accent: "#FB7185",
    promptCue:
      "prestige graphic novel character art style, bold hand-inked outlines, crisp cross-hatched shadows, rich cohesive flat and cel color palette (full-bleed edge-to-edge render with zero comic panel borders or white margins)",
  },
  illustrated_novel: {
    label: "Illustrated Novel",
    shortLabel: "Illustrated",
    tagline: "Classic literary illustration with refined ink and gouache washes",
    accent: "#34D399",
    promptCue:
      "classic literary character illustration style, refined ink linework with layered gouache washes, timeless painterly editorial finish (full-bleed edge-to-edge artwork with zero paper margins, zero parchment edges, and zero decorative borders)",
  },
  editorial_illustration: {
    label: "Stylized Editorial",
    shortLabel: "Editorial",
    tagline: "Sharp contemporary graphic silhouette with bold color story",
    accent: "#2DD4BF",
    promptCue:
      "sharp contemporary stylized editorial character art, bold graphic lighting, expressive silhouette and cohesive modern color story",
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

export const LOOK_FRAMING_META: Record<
  LookFraming,
  { label: string; shortLabel: string; promptCue: string }
> = {
  full_body: {
    label: "Full Body (Head-to-Toe)",
    shortLabel: "Full Body",
    promptCue:
      "WIDE FULL-LENGTH HEAD-TO-TOE STANDING SHOT: show the character's ENTIRE body from the crown of the head all the way down to the soles of BOTH shoes/boots, occupying ~84% of the vertical frame height with ~8% empty studio space above the head and ~8% empty studio space below the feet. BOTH KNEES, SHINS, ANKLES, AND SHOES/BOOTS MUST BE 100% VISIBLE INSIDE THE FRAME — STRICTLY NEVER crop at the waist, hips, mid-thigh, knees, or ankles (even if the wardrobe field only specifies a top/shirt, complete the outfit naturally with world-appropriate lower garments and footwear so the full standing body is shown head-to-toe)",
  },
  three_quarter: {
    label: "3/4 Body",
    shortLabel: "3/4 Body",
    promptCue: "Three-quarter length character shot framed from head to mid-thigh/knees",
  },
  bust_portrait: {
    label: "Close Portrait",
    shortLabel: "Portrait",
    promptCue: "Close-up head-and-shoulders character portrait focusing on face and expression",
  },
};

export function isAntagonistAlignedRole(role?: CharacterRole | null): boolean {
  return role === "antagonist" || role === "foil";
}

export function getHeroCameraBias(
  cameraView: LookCameraView,
  role?: CharacterRole | null,
): "right" | "left" | null {
  if (cameraView === "three_quarter_right") return "right";
  if (cameraView === "three_quarter_left") return "left";
  if (cameraView === "three_quarter_turn") {
    return isAntagonistAlignedRole(role) ? "left" : "right";
  }
  return null;
}

export function formatCameraViewShortLabel(
  cameraView: LookCameraView,
  role?: CharacterRole | null,
): string {
  if (cameraView === "three_quarter_turn") {
    return isAntagonistAlignedRole(role) ? "3/4 Left (Antag)" : "3/4 Right (Hero)";
  }
  return LOOK_CAMERA_VIEW_META[cameraView]?.shortLabel ?? "3/4 Hero";
}

export const LOOK_CAMERA_VIEW_META: Record<
  LookCameraView,
  { label: string; shortLabel: string; promptCue: string }
> = {
  three_quarter_turn: {
    label: "Hero 3/4 Overview (Auto: Right=Hero / Left=Antag)",
    shortLabel: "3/4 Hero",
    promptCue:
      "Clear, unmistakable 30–35 degree THREE-QUARTER hero character-design stance (torso, shoulders, hips, and boots clearly angled diagonally — NOT squared-off straight-on — with weight settled naturally on the back leg and one boot stepped slightly forward), while the head turns back toward the lens so BOTH EYES lock DIRECTLY into the camera in intense, soulful, unbroken eye contact",
  },
  three_quarter_right: {
    label: "Hero 3/4 — Right-Biased",
    shortLabel: "3/4 Right",
    promptCue:
      "CLEAR, UNMISTAKABLE 30–35 DEGREE RIGHT-BIASED THREE-QUARTER HERO STANCE: torso, chest, hips, and both boots are visibly angled ~30–35 degrees toward the VIEWER'S RIGHT (so the shoulder on the viewer's LEFT is clearly closer to the camera and the shoulder on the viewer's RIGHT recedes further back in 3D depth — STRICTLY NOT squared-off straight-on front view!), weight shifted naturally with one boot stepped slightly forward toward viewer's right, while the head turns toward the camera and BOTH EYES lock DIRECTLY into the lens with expressive, soulful, unbroken eye contact",
  },
  three_quarter_left: {
    label: "Hero 3/4 — Left-Biased",
    shortLabel: "3/4 Left",
    promptCue:
      "CLEAR, UNMISTAKABLE 30–35 DEGREE LEFT-BIASED THREE-QUARTER HERO STANCE: torso, chest, hips, and both boots are visibly angled ~30–35 degrees toward the VIEWER'S LEFT (so the shoulder on the viewer's RIGHT is clearly closer to the camera and the shoulder on the viewer's LEFT recedes further back in 3D depth — STRICTLY NOT squared-off straight-on front view!), weight shifted naturally with one boot stepped slightly forward toward viewer's left, while the head turns toward the camera and BOTH EYES lock DIRECTLY into the lens with piercing, soulful, unbroken eye contact",
  },
  front: {
    label: "Front View (Strict Orthographic)",
    shortLabel: "Front",
    promptCue:
      "STRICT straight-on symmetrical eye-level FRONT view: face, chest, both shoulders (level and parallel to the camera), hips, knees, and BOTH feet pointing directly forward toward the camera — NOT a 3/4 turn, NOT angled 45 degrees — with BOTH EYES locked directly into the camera lens in clear, soulful eye contact",
  },
  side_left: {
    label: "Left Side Profile (90°)",
    shortLabel: "Left Side",
    promptCue:
      "Strict orthographic 90-degree SIDE PROFILE view with the ENTIRE body — head, nose, chest, hips, knees, and BOTH feet/toes — facing consistently to the VIEWER'S LEFT (character's left side facing the camera, aligned head-to-toe in one single direction with zero twisting) for 3D character turnaround modeling",
  },
  side_right: {
    label: "Right Side Profile (90°)",
    shortLabel: "Right Side",
    promptCue:
      "Strict orthographic 90-degree SIDE PROFILE view with the ENTIRE body — head, nose, chest, hips, knees, and BOTH feet/toes — facing consistently to the VIEWER'S RIGHT (character's right side facing the camera, aligned head-to-toe in one single direction with zero twisting) for 3D character turnaround modeling",
  },
  back: {
    label: "Back View (180°)",
    shortLabel: "Back",
    promptCue:
      "Strict orthographic 180-degree BACK view facing directly away from the camera, clearly showing rear hair, shoulders, back of clothing, belt/gear details, and boots for 3D character turnaround modeling",
  },
};

export const LOOK_POSE_META: Record<
  LookPose,
  { label: string; shortLabel: string; promptCue: string }
> = {
  natural: {
    label: "Natural Standing",
    shortLabel: "Natural",
    promptCue: "Relaxed, grounded natural standing posture with arms resting naturally",
  },
  t_pose: {
    label: "T-Pose (3D Modeling)",
    shortLabel: "T-Pose",
    promptCue:
      "Strict symmetrical 3D modeling T-POSE: both arms extended straight out horizontally to the left and right at shoulder height, palms facing downward with fingers straight, legs straight and slightly apart, neutral level head, zero perspective distortion, wide framing so both hands and fingertips fit completely inside the frame",
  },
  a_pose: {
    label: "A-Pose (3D Modeling)",
    shortLabel: "A-Pose",
    promptCue:
      "Strict symmetrical 3D modeling A-POSE: arms relaxed straight at a 45-degree angle away from the torso, hands open and relaxed, feet shoulder-width apart facing forward, neutral level head for clean rigging reference",
  },
  action: {
    label: "Dynamic / Story Pose",
    shortLabel: "Dynamic",
    promptCue:
      "Expressive, story-driven stance reflecting the character's personality and readiness",
  },
};

export const LOOK_BACKGROUND_META: Record<
  LookBackgroundMode,
  { label: string; shortLabel: string; promptCue: string }
> = {
  no_background: {
    label: "No Background (Dark Studio)",
    shortLabel: "No BG",
    promptCue:
      "FULL-BLEED EDGE-TO-EDGE solid, uniform deep midnight navy-slate background (#0E131F) extending all the way to all four outer pixel edges of the image — STRICTLY ZERO borders, ZERO white/cream/parchment margins, ZERO matte picture frames, ZERO postcard edges, ZERO scenery, ZERO floor props, ZERO corner lens flare, and ZERO vignette",
  },
  studio_neutral: {
    label: "Studio Neutral",
    shortLabel: "Studio Grey",
    promptCue:
      "FULL-BLEED EDGE-TO-EDGE uniform solid dark slate-grey (#262C3A) seamless studio backdrop extending all the way to all four outer edges with soft neutral lighting and STRICTLY ZERO borders, frames, margins, scenery, or props",
  },
  world_scene: {
    label: "World Scene",
    shortLabel: "World BG",
    promptCue:
      "Full-bleed edge-to-edge atmospheric environment background grounded naturally in the story world (zero decorative borders, frames, or paper margins)",
  },
};

export function createEmptyLookSpec(): CharacterLookSpec {
  return {
    ageRange: "",
    buildAndHeight: "",
    faceAndFeatures: "",
    hair: "",
    clothingStyle: "",
    distinctiveDetails: "",
    artStyle: "cinematic_portrait",
    framing: "full_body",
    cameraView: "three_quarter_turn",
    pose: "natural",
    backgroundMode: "no_background",
    lightingMood: "",
    extraPrompt: "",
    worldConflictOverride: "",
  };
}

export function formatEnneagramName(enneagram?: CharacterEnneagram | null): string | null {
  if (!enneagram?.type) return null;
  const def = ENNEAGRAM_TYPES[enneagram.type];
  return def ? def.name.replace(/^The\s+/i, "") : null;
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

function buildSpatialOrientationGuide(texts: string[], cameraView: LookCameraView): string | null {
  const combined = texts
    .map((t) => t.trim())
    .filter(Boolean)
    .join(" ");
  if (!combined || !/\b(left|right)\b/i.test(combined)) {
    return null;
  }

  const isBack = cameraView === "back";
  const isFrontFacing =
    cameraView === "front" ||
    cameraView === "three_quarter_turn" ||
    cameraView === "three_quarter_right" ||
    cameraView === "three_quarter_left";
  const hasPossessiveRight = /\b(her|his|their|character(?:'s)?)\s+right\b/i.test(combined);
  const hasPossessiveLeft = /\b(her|his|their|character(?:'s)?)\s+left\b/i.test(combined);

  const lines: string[] = [
    "CRITICAL LEFT / RIGHT SCREEN-SPACE COORDINATE TRANSLATION (DO NOT MIRROR OR INVERT):",
  ];

  if (isFrontFacing) {
    lines.push(
      "- Because the character faces the camera (Front View), anatomical sides are OPPOSITE of viewer screen sides:",
      '  • "her/his/their RIGHT" (anatomical right) = THE VIEWER\'S LEFT HALF of the image canvas.',
      '  • "her/his/their LEFT" (anatomical left) = THE VIEWER\'S RIGHT HALF of the image canvas.',
      '  • Bare "the left/right" (without her/his/their) = viewer screen-space left/right.',
    );

    // Explicitly disambiguate diagonal paths (e.g. "from her right hairline down to her left jaw")
    const rightToLeftDiag =
      /\b(?:from\s+)?(?:her|his|their)\s+right\b[^.!;\n]{0,80}\b(?:down\s+)?(?:to|toward|towards|across\s+to)\s+(?:her|his|their)\s+left\b/i.test(
        combined,
      );
    const leftToRightDiag =
      /\b(?:from\s+)?(?:her|his|their)\s+left\b[^.!;\n]{0,80}\b(?:down\s+)?(?:to|toward|towards|across\s+to)\s+(?:her|his|their)\s+right\b/i.test(
        combined,
      );

    if (rightToLeftDiag) {
      lines.push(
        "- DIAGONAL PATH DIRECTION LOCK: Start on the VIEWER'S UPPER-LEFT side (character's anatomical right) and angle diagonally DOWNWARD TO THE VIEWER'S LOWER-RIGHT (character's anatomical left) — following a BACKSLASH `\\` slope on the image canvas (strictly NOT a forward-slash `/` slope from upper-right to lower-left!).",
      );
    } else if (leftToRightDiag) {
      lines.push(
        "- DIAGONAL PATH DIRECTION LOCK: Start on the VIEWER'S UPPER-RIGHT side (character's anatomical left) and angle diagonally DOWNWARD TO THE VIEWER'S LOWER-LEFT (character's anatomical right) — following a FORWARD-SLASH `/` slope on the image canvas (strictly NOT a backslash `\\` slope!).",
      );
    } else {
      if (hasPossessiveRight) {
        lines.push(
          '- PLACEMENT CHECK: Every feature described as "her/his/their right" MUST appear on the LEFT half of the rendered image as viewed on screen.',
        );
      }
      if (hasPossessiveLeft) {
        lines.push(
          '- PLACEMENT CHECK: Every feature described as "her/his/their left" MUST appear on the RIGHT half of the rendered image as viewed on screen.',
        );
      }
    }
  } else if (isBack) {
    lines.push(
      "- Because the character faces away from the camera (Back View), anatomical sides MATCH viewer screen sides: her/his/their RIGHT = viewer's RIGHT half of the image; her/his/their LEFT = viewer's LEFT half of the image.",
    );
  } else {
    lines.push(
      "- Respect anatomical vs viewer left/right carefully according to the requested side profile orientation without mirroring asymmetrical features.",
    );
  }

  return lines.join("\n");
}

export function buildCharacterLookPrompt(params: {
  character: Pick<CharacterProfile, "name" | "role" | "gender" | "archetype" | "enneagram">;
  storyTitle: string;
  storyGenre: string;
  world?: StoryWorld | null;
  spec: CharacterLookSpec;
  remixRefs: LookRemixReference[];
  editInstruction?: string;
  baseVersionLabel?: string;
  customStyleReference?: {
    name?: string;
    notes?: string;
    blendMode?: "override" | "blend";
  } | null;
  castStyleAnchor?: { name?: string; notes?: string; isRestyle?: boolean } | null;
  lockedWardrobe?: { versionLabel: string } | null;
  hasMarkupGuide?: boolean;
}): string {
  const {
    character,
    storyTitle,
    storyGenre,
    world,
    spec,
    remixRefs,
    editInstruction,
    baseVersionLabel,
    customStyleReference,
    castStyleAnchor,
    lockedWardrobe,
    hasMarkupGuide,
  } = params;
  const styleMeta = LOOK_ART_STYLE_META[spec.artStyle] ?? LOOK_ART_STYLE_META.cinematic_portrait;
  const framingMeta = LOOK_FRAMING_META[spec.framing ?? "full_body"] ?? LOOK_FRAMING_META.full_body;
  const rawCameraView = spec.cameraView ?? "three_quarter_turn";
  const resolvedCameraView: LookCameraView =
    rawCameraView === "three_quarter_turn"
      ? isAntagonistAlignedRole(character.role)
        ? "three_quarter_left"
        : "three_quarter_right"
      : rawCameraView;
  const viewMeta =
    LOOK_CAMERA_VIEW_META[resolvedCameraView] ?? LOOK_CAMERA_VIEW_META.three_quarter_right;
  const poseMeta = LOOK_POSE_META[spec.pose ?? "natural"] ?? LOOK_POSE_META.natural;
  const bgMeta =
    LOOK_BACKGROUND_META[spec.backgroundMode ?? "no_background"] ??
    LOOK_BACKGROUND_META.no_background;

  const enneaDef = character.enneagram?.type ? ENNEAGRAM_TYPES[character.enneagram.type] : null;
  const roleLabel = CHARACTER_ROLE_LABELS[character.role] ?? character.role;
  const worldSummary = formatWorldSummaryForPrompt(world);
  const genderLower = (character.gender ?? "").trim().toLowerCase();
  const isCreature =
    genderLower === "creature" ||
    genderLower.includes("creature") ||
    genderLower.includes("beast") ||
    genderLower.includes("monster") ||
    genderLower.includes("alien") ||
    genderLower.includes("automaton") ||
    genderLower.includes("construct") ||
    genderLower.includes("spirit");
  const isModelingSheet =
    spec.pose === "t_pose" ||
    spec.pose === "a_pose" ||
    spec.cameraView === "side_left" ||
    spec.cameraView === "side_right" ||
    spec.cameraView === "back";

  const posePrompt =
    isCreature && (spec.pose === "t_pose" || spec.pose === "a_pose")
      ? "Neutral, symmetrical 3D-modeling reference stance appropriate to this creature's anatomy so every limb, wing, tail, and body proportion is clearly visible and unobstructed"
      : poseMeta.promptCue;

  const framingPrompt =
    isCreature && spec.framing === "full_body"
      ? "Full-body creature design shot showing the ENTIRE creature from head/horns/wings to paws/claws/feet and tail tip with comfortable breathing room above and below — never crop the head, tail, wings, or feet"
      : framingMeta.promptCue;

  const hasCustomStyleRef = Boolean(customStyleReference);
  const customStyleNotes = customStyleReference?.notes?.trim() || "";
  const isBlendedCustomStyle = hasCustomStyleRef && customStyleReference?.blendMode === "blend";
  const hasCastStyleAnchor = Boolean(castStyleAnchor);
  const castAnchorName = castStyleAnchor?.name?.trim() || "Cast Style Anchor";
  const castAnchorNotes = castStyleAnchor?.notes?.trim() || "";
  const isCastRestyle = Boolean(castStyleAnchor?.isRestyle && baseVersionLabel);

  const visualStyleLine = isCastRestyle
    ? `PRIMARY VISUAL STYLE — CAST STYLE TRANSFER TO MATCH [${castAnchorName}]:\nCOMPLETELY REPAINT the character from [${baseVersionLabel}] into the EXACT artistic rendering pipeline, 3D/material shader fidelity, surface micro-texture density, realism-vs-stylization level, brushwork/line finish, skin subsurface shading, and studio lighting rig of the attached CAST STYLE ANCHOR [${castAnchorName}].${
        castAnchorNotes ? `\nCast Anchor Rendering DNA: ${castAnchorNotes}` : ""
      }${customStyleNotes ? `\nWorld Visual Direction: ${customStyleNotes}` : ""}\nCRITICAL CROSS-AGE & ANTI-DRIFT RULE: Do NOT keep the old rendering medium or painterly/flat discrepancy from [${baseVersionLabel}]. Even if this character is a CHILD, TEEN, ELDER, DIFFERENT GENDER, or CREATURE than [${castAnchorName}], apply the EXACT SAME surface shader, micro-woven fabric texture, leather grain, realistic skin lighting, shadow contrast, and studio rim-light rig as [${castAnchorName}] — NEVER soften or cartoonify a child/teen into 2D storybook illustration if [${castAnchorName}] is high-detail cinematic 3D/photoreal CGI!`
    : baseVersionLabel
      ? `Visual Style: STRICTLY PRESERVE THE EXACT ARTISTIC RENDERING STYLE, MEDIUM, SHADING, LIGHTING, BRUSHWORK, AND SURFACE TEXTURE OF ATTACHED BASE IMAGE [${baseVersionLabel}]${
          castAnchorNotes
            ? ` (${castAnchorNotes})`
            : customStyleNotes
              ? ` (${customStyleNotes})`
              : ""
        } — do NOT convert to a different art style, do NOT flatten painterly/3D shading into 2D outlines, and do NOT change the rendering medium.${isModelingSheet ? " Keep proportions anatomically consistent, evenly lit, and clean for 3D modeling reference." : ""}`
      : hasCastStyleAnchor
        ? `PRIMARY VISUAL STYLE — STRICT CAST VISUAL CONSISTENCY LOCK TO [${castAnchorName}]:\nMatch the EXACT artistic rendering pipeline, material shader engine, and studio photography/CGI finish of the attached CAST STYLE ANCHOR [${castAnchorName}] so this character looks like another cast member from the EXACT SAME AAA game, film, or animated production:${
            castAnchorNotes ? `\n- Cast Anchor Rendering DNA: ${castAnchorNotes}` : ""
          }${customStyleNotes ? `\n- World Palette & Direction: ${customStyleNotes}` : ""}
- CROSS-AGE & DEMOGRAPHIC SHADER PARITY LOCK (CRITICAL FOR CHILDREN, TEENS, ELDERS & CREATURES): Even if this character is a CHILD, TEEN, ELDER, DIFFERENT GENDER, or CREATURE than [${castAnchorName}], you MUST render them in the EXACT SAME rendering engine, texture fidelity (fabric weave, worn leather grain, skin pores/subsurface scattering, hair strand detail), shadow depth, key-light warmth, and subtle cool studio rim-light rig as [${castAnchorName}]. NEVER soften, simplify, or downgrade a child or teen into painterly 2D storybook illustration when [${castAnchorName}] is cinematic 3D/photoreal CGI — and NEVER turn an adult into live-action photography when [${castAnchorName}] is illustrated!
- LIGHTING & STUDIO RIG LOCK: Match [${castAnchorName}]'s exact key-light angle, shadow contrast, color temperature, and subtle edge separation against the dark studio backdrop.
- STRICT IDENTITY & FACIAL DIVERSITY SEPARATION (NO CLONE FACES): Depict a 100% DIFFERENT, visually distinct individual matching the new character specs below — generate a genuinely different facial bone structure (distinct eye shape, nose bridge, jawline, cheekbones, brow, lips, age, hair, build, and outfit) rather than cloning [${castAnchorName}]'s face! Copy ONLY [${castAnchorName}]'s rendering shader, texture density, and studio lighting rig.${isModelingSheet ? " Keep proportions anatomically consistent, evenly lit, and clean for 3D modeling reference." : ""}`
        : isBlendedCustomStyle
          ? `PRIMARY VISUAL STYLE — BLENDED STYLE (${styleMeta.label} + CUSTOM REFERENCE${customStyleReference?.name ? ` "${customStyleReference.name}"` : ""}):\nHarmoniously fuse BOTH artistic directions into one cohesive rendering medium:\n1. BASE PRESET STYLE (${styleMeta.label}): ${styleMeta.promptCue}\n2. CUSTOM STYLE REFERENCE INFLUENCE${customStyleReference?.name ? ` ("${customStyleReference.name}")` : ""}: ${
              customStyleNotes ||
              "Blend the linework, brushwork, facial/eye stylization, shading finish, and color mood from the attached World Style Reference image."
            }\nBLENDING & FULL-BLEED RULE: Synthesize both styles seamlessly into one unified art direction (never copy the specific people, outfits, comic panel boxes, paper borders, frames, or background scenery from the reference).${isModelingSheet ? " Keep proportions anatomically consistent, evenly lit, and clean for 3D modeling reference." : ""}`
          : hasCustomStyleRef
            ? `PRIMARY VISUAL STYLE (STRICTLY REPLICATE ATTACHED WORLD STYLE REFERENCE${customStyleReference?.name ? ` "${customStyleReference.name}"` : ""}):\n${
                customStyleNotes ||
                "Faithfully reproduce the exact artistic medium, linework/brushwork, facial and eye stylization, shading technique, color palette harmony, and surface texture shown in the attached World Style Reference image."
              }\nCRITICAL STYLE-TRANSFER RULE: Every brushstroke, line weight, eye/face proportion, skin shading style, fabric rendering, and color harmony MUST look as though painted/illustrated by the EXACT same artist and in the EXACT same medium as the World Style Reference image — do NOT drift into live-action photography or generic modern RPG concept art. Copy ONLY the artistic style (never copy the person, outfit, comic panel borders, white/cream margins, dramatic scene spotlights, wind effects, or background scenery from the reference).${isModelingSheet ? " Keep proportions anatomically consistent, evenly lit, and clean for 3D modeling reference." : ""}`
            : `Visual Style: ${styleMeta.promptCue}.${isModelingSheet ? " Keep proportions anatomically consistent, evenly lit, and clean for 3D modeling reference." : ""}`;

  const lines: string[] = [
    isCreature
      ? `Create a FULL-BLEED edge-to-edge single-creature design render for fiction writing & creature design (STRICTLY ONE single non-human creature/entity, ZERO outer borders, ZERO white/cream paper margins, ZERO picture/postcard frames, ZERO comic panel boxes, no human handlers, no text labels, no watermarks, no split panels, no grid lines).`
      : `Create a FULL-BLEED edge-to-edge single-character design render for fiction writing & character design (STRICTLY ONE single figure, ZERO outer borders, ZERO white/cream/parchment paper margins, ZERO picture/postcard/book-page frames, ZERO comic panel boxes, no text labels, no watermarks, no split panels, no grid lines).`,
    `Framing & Camera: ${framingPrompt}. ${viewMeta.promptCue}.`,
    `Pose: ${posePrompt}.`,
    `Background: ${bgMeta.promptCue}.`,
    visualStyleLine,
  ];

  if (isCastRestyle && baseVersionLabel) {
    lines.push(
      `CAST-CONSISTENT RESTYLE OF [${baseVersionLabel}] INTO [${castAnchorName}]'S EXACT SHADER & RENDERING STYLE:\n- PRESERVE CHARACTER DESIGN FROM [${baseVersionLabel}]: Keep this character's exact identity, age (do NOT age them up or down), unique facial features/birthmarks/scars, hair color & hairstyle, body build, and wardrobe/gear details from [${baseVersionLabel}].\n- REPLACE ARTISTIC RENDERING PIPELINE TO MATCH [${castAnchorName}]: Re-render every surface in [${castAnchorName}]'s exact 3D/CGI/illustrated shader engine, fabric micro-weave, leather grain, skin subsurface scattering, shadow depth, and studio lighting rig — even if this character is a child/teen/elder, match [${castAnchorName}]'s EXACT texture realism and lighting without softening or cartoonifying them!${
        editInstruction?.trim() ? `\n- ADDITIONAL REQUESTED TWEAK: ${editInstruction.trim()}` : ""
      }`,
    );
  } else if (baseVersionLabel && (editInstruction?.trim() || hasMarkupGuide)) {
    lines.push(
      `DIRECT ITERATIVE UPDATE FROM ATTACHED BASE IMAGE [${baseVersionLabel}]:\nKeep the same character identity, facial structure, age, hair color, body proportions, artistic rendering style, and untouched details from [${baseVersionLabel}], and apply these exact requested updates:\n- ${editInstruction?.trim() || "Apply the requested edit strictly along the neon-green painted placement guide overlay."}\nSPATIAL & ASYMMETRY LOCK:\n- NEVER horizontally flip/mirror [${baseVersionLabel}] or swap asymmetrical features (braids, scars, birthmarks, medallions, holsters, asymmetrical boots/sleeves/accessories) from one side to the other unless the edit explicitly asks to move them. Keep every untouched asymmetrical element on the EXACT same left/right side of the image canvas as in [${baseVersionLabel}].${
        hasMarkupGuide
          ? `\nVISUAL PLACEMENT GUIDE OVERLAY (HIGHEST PRIORITY FOR POSITION & DIRECTION):\n- The attached Guide Overlay image has bright neon-green (#22FF66) painted strokes drawn directly by the user.\n- Place the requested edit/feature (e.g., birthmark, scar, tattoo, prop, or clothing change) along the EXACT pixel position, angle, slope, and canvas side marked by those green strokes — and REMOVE/CLEAN any older misplaced version of that feature if the edit is moving/fixing it.\n- CRITICAL: Do NOT render any neon-green paint, marker strokes, or guide lines in the final output image — output only the clean painted character render matching [${baseVersionLabel}]'s art style.`
          : ""
      }\nCRITICAL QUALITY RULE: Re-render from scratch at maximum crisp high-definition clarity while preserving the exact artistic medium and texture of [${baseVersionLabel}]. Do NOT copy any softness, haze, washed-out contrast, compression blur, or corner light flares from the reference image.`,
    );
  } else if (baseVersionLabel) {
    const isHeroTurnTarget =
      resolvedCameraView === "three_quarter_right" || resolvedCameraView === "three_quarter_left";
    lines.push(
      `STRICT CHARACTER TURNAROUND & RE-POSE FROM ATTACHED BASE IMAGE [${baseVersionLabel}]:\nRender the EXACT same character (identical face, hair, body build, proportions, artistic rendering style, and every garment/accessory detail) shown in [${baseVersionLabel}], actively re-posed and rotated to match the Framing, Camera View, Pose, and Background specified above.${
        isHeroTurnTarget
          ? `\nMANDATORY RE-STAGING RULE: Do NOT freeze or copy the stiff symmetrical straight-on posture or pixel silhouette of [${baseVersionLabel}]! Physically ROTATE the character's entire torso, shoulders, hips, arms, and boots a full 30–35 degrees into the requested ${resolvedCameraView === "three_quarter_right" ? "RIGHT-BIASED" : "LEFT-BIASED"} 3/4 hero stance (one shoulder clearly closer to the camera, the opposite shoulder receding back, natural weight shift onto one leg) while keeping their head turned toward the lens with direct eye contact.`
          : ""
      }\nCRITICAL QUALITY RULE: Re-render cleanly at maximum crisp high-definition clarity matching the exact artistic medium of [${baseVersionLabel}]. Do NOT copy haze, blur, or corner artifacts from the reference image.`,
    );
  } else if (hasCastStyleAnchor) {
    lines.push(
      `QUALITY & COHESION STANDARD: Render cleanly at crisp high-resolution clarity strictly matching the artistic pipeline, brushwork, facial stylization, figure proportions, and studio lighting rig of [${castAnchorName}] so the entire story cast looks unmistakably unified.`,
    );
  } else if (hasCustomStyleRef) {
    lines.push(
      `QUALITY STANDARD: Render cleanly at crisp high-resolution clarity strictly inside the artistic medium, brushwork/linework, shading, and stylized texture of the World Style Reference image (rich intentional contrast, never muddy, blurry, or reverted to generic digital realism).`,
    );
  } else {
    lines.push(
      `QUALITY STANDARD: Render cleanly at maximum crisp high-definition concept-art fidelity with sharp eyes, natural skin texture, distinct hair strands, tactile fabric weave, and clean balanced contrast (never foggy, muddy, or washed-out).`,
    );
  }

  lines.push(`Story setting/genre: "${storyTitle}" (${storyGenre || "Fiction"}).`);

  if (worldSummary) {
    lines.push(
      spec.backgroundMode === "world_scene"
        ? `Story World & Environment (wardrobe, materials, background, and atmosphere must stay grounded in this world):\n- ${worldSummary}`
        : `Story World (apply to wardrobe, materials, and gear design ONLY — keep the background strictly as requested above):\n- ${worldSummary}`,
    );
  }

  const isTurnaroundOrRepose = Boolean(
    baseVersionLabel && !editInstruction?.trim() && !isCastRestyle,
  );
  const isVerbatimOutfitLocked = Boolean(
    (lockedWardrobe && !baseVersionLabel) || isTurnaroundOrRepose,
  );

  if (!isCreature && !isVerbatimOutfitLocked && world?.fashionReferenceNotes?.trim()) {
    const fashionTitle = world.fashionReferenceName?.trim()
      ? ` ["${world.fashionReferenceName.trim()}"]`
      : "";
    lines.push(
      `WORLD FASHION & COSTUME DIRECTION${fashionTitle} (WARDROBE DESIGN ONLY — DO NOT ALTER ART/RENDERING MEDIUM):\n${world.fashionReferenceNotes.trim()}\nCOSTUME ADAPTATION RULE: Infuse this character's clothing, tailoring cuts, textiles, closures/hardware, footwear, and accessories with this world's unmistakable fashion ethos — adapted naturally for their gender, age, build, and role (do NOT clone a single garment verbatim, and keep the EXACT artistic rendering style / Cast Style Anchor medium specified above).`,
    );
  }

  lines.push(
    isCreature
      ? `Subject identity (NON-HUMAN CREATURE): ${character.name || "Unnamed creature"}, ${character.gender || "Creature"}, ${roleLabel}${character.archetype ? ` — ${character.archetype}` : ""}. Depict strictly as a believable creature native to this world — NOT a human in a costume.`
      : `Character identity: ${character.name || "Unnamed character"}, ${character.gender ? `Gender: ${character.gender} (depict clearly as ${character.gender}), ` : ""}${roleLabel}${character.archetype ? ` — ${character.archetype}` : ""}.`,
  );

  if (enneaDef && !isCreature) {
    const wingLabel = character.enneagram.wing
      ? `${enneaDef.number}w${character.enneagram.wing}`
      : `Type ${enneaDef.number}`;
    lines.push(
      `Psychological expression (Enneagram ${wingLabel} — ${enneaDef.name}): convey ${enneaDef.visualDemeanor}; subtle inner drive: ${enneaDef.coreMotivation}`,
    );
  } else if (enneaDef && isCreature) {
    lines.push(`Creature temperament & behavioral aura: ${enneaDef.visualDemeanor}.`);
  }

  const physicalParts = [
    spec.ageRange ? `${isCreature ? "Scale / life stage" : "Age"}: ${spec.ageRange}` : "",
    spec.buildAndHeight
      ? `${isCreature ? "Anatomy & silhouette" : "Build & posture"}: ${spec.buildAndHeight}`
      : "",
    spec.faceAndFeatures
      ? `${isCreature ? "Head, eyes & sensory features" : "Face & features"}: ${spec.faceAndFeatures}`
      : "",
    spec.hair ? `${isCreature ? "Hide, scales, fur, or carapace" : "Hair"}: ${spec.hair}` : "",
    !isVerbatimOutfitLocked && spec.clothingStyle
      ? `${isCreature ? "Natural armor, harness, or markings" : "Wardrobe"}: ${spec.clothingStyle}`
      : "",
    !isVerbatimOutfitLocked && spec.distinctiveDetails
      ? `Distinctive details/props: ${spec.distinctiveDetails}`
      : "",
    spec.backgroundMode === "world_scene" && spec.lightingMood
      ? `Lighting & atmosphere: ${spec.lightingMood}`
      : spec.backgroundMode !== "world_scene"
        ? "Lighting & studio presentation: Clean, even neutral studio lighting with subtle edge separation (NO colored floor/boot neons, NO dramatic theatrical spotlights, NO blowing wind in hair/cloth unless explicitly specified)"
        : "",
  ].filter(Boolean);

  if (physicalParts.length > 0) {
    lines.push(`Visual specifics:\n- ${physicalParts.join("\n- ")}`);
  }

  if (lockedWardrobe && !baseVersionLabel) {
    lines.push(
      `100% VERBATIM LOCKED WARDROBE FROM ATTACHED OUTFIT REFERENCE [${lockedWardrobe.versionLabel}] (HIGHEST PRIORITY FOR ALL CLOTHING & GEAR):\n- EXACT GARMENT FIDELITY: Copy EVERY SINGLE garment piece from [${lockedWardrobe.versionLabel}] identically — exact front closure/wrap construction (if crossed/wrapped closed, KEEP IT CROSSED/WRAPPED CLOSED — do NOT open it into a hanging open coat!), exact fabric colors & patterns (do NOT shift teal/green into purple or alter color balance!), exact embroidery, exact waist sash/belt, exact layered sleeves & bracers, exact chain & pouch placement, exact trousers, and exact boots. ZERO clothing redesigns or substitutions!\n- MANDATORY FRESH POSE & CAMERA RE-STAGING: Completely discard the stiff symmetrical posture and pixel layout of [${lockedWardrobe.versionLabel}]! Re-stage the character fresh into the EXACT Framing, 30–35° Camera View, Pose, and direct camera eye contact specified above.`,
    );
  }

  if (remixRefs.length > 0) {
    const remixInstructions = remixRefs
      .map(
        (ref, idx) =>
          `${idx + 1}. From attached reference image [${ref.versionLabel}], preserve and blend: ${ref.takeWhat || "overall likeness and visual cues"}.`,
      )
      .join("\n");
    lines.push(
      `Cross-version remix instructions (synthesize into one cohesive render of the same character):\n${remixInstructions}`,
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

  const spatialGuide = buildSpatialOrientationGuide(
    [
      editInstruction ?? "",
      spec.faceAndFeatures,
      spec.hair,
      spec.clothingStyle,
      spec.distinctiveDetails,
      spec.extraPrompt,
    ],
    spec.cameraView ?? "front",
  );
  if (spatialGuide) {
    lines.push(spatialGuide);
  }

  const isFrontOrHeroCamera =
    resolvedCameraView === "front" ||
    resolvedCameraView === "three_quarter_right" ||
    resolvedCameraView === "three_quarter_left";
  const userRequestedAvertedGaze =
    /\b(looking away|eyes closed|averted gaze|staring off|looking down|sideways glance)\b/i.test(
      `${spec.faceAndFeatures} ${spec.extraPrompt} ${editInstruction ?? ""}`,
    );

  if (isFrontOrHeroCamera && !userRequestedAvertedGaze) {
    lines.push(
      isCreature
        ? "DIRECT EYE CONTACT LOCK: Head angled toward the camera with eyes locked directly onto the viewer."
        : "DIRECT EYE CONTACT LOCK: Even with the torso angled in a 3/4 hero stance, turn the head slightly toward the camera so BOTH EYES lock DIRECTLY into the camera lens with clear, soulful, unbroken eye contact — NEVER gazing off-frame or away to the side.",
    );
  }

  if ((spec.framing ?? "full_body") === "full_body") {
    lines.push(
      isCreature
        ? "FINAL FULL-BODY FRAMING CHECK: Pull the camera back far enough so the ENTIRE creature — head/horns to paws/claws/tail tip — fits cleanly inside the frame with comfortable breathing room above and below."
        : "FINAL FULL-BODY FRAMING CHECK: Pull the camera back to a wide full-length shot so the ENTIRE standing character from top of head down to the soles of BOTH boots/shoes is 100% visible with empty background margin above the head and beneath both feet — NEVER return a thigh-up, waist-up, or knee-cropped portrait.",
    );
  }

  return lines.join("\n\n");
}
