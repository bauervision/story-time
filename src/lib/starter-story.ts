import { createEmptyWorld } from "@/lib/world";
import type { StoryProject, StoryWorkspaceData } from "@/types/story";

export const EXAMPLE_STORY_ID = "story-glass-meridian";
export const SEED_TIME = "2026-12-27T18:00:00.000Z";

export function createStarterStory(): StoryProject {
  return {
    id: EXAMPLE_STORY_ID,
    title: "The Glass Meridian",
    logline:
      "When a clockwork cartographer discovers a missing coastal town erased from imperial charts, she must decide whether exposing the cover-up is worth destroying the mentor who raised her.",
    genre: "Speculative Mystery",
    isExample: true,
    world: {
      settingPreset: "steampunk_victorian",
      visualStyle: "illustrated_novel",
      name: "The Harbor Guild & Erased Coastline of Oakhaven",
      planetOrRealm: "Alternate 19th-Century Earth",
      timePeriod: "1906 — Eight years after the Oakhaven flood",
      techLevel: "industrial_clockwork",
      climateAndAtmosphere:
        "Rain-swept limestone quays, coal-smoke fog, brass astrolabes, and tidal salt spray.",
      societyAndCulture:
        "A bureaucratic maritime empire where printed Guild charts carry the force of law; erasing a town from the map erases its people's claim.",
      rulesAndConstraints:
        "No radio or automobiles—information travels by copperplate press, telegraph wire, and harbor bell signals.",
      forbiddenElements: ["smartphones", "neon signs", "automobiles"],
      locations: [
        {
          id: "loc-archive",
          name: "The Lower Map Room & Upper Rotunda",
          vibe: "Echoing mahogany shelves, skylights drumming with rain, brass tide-clock dome",
          significance: "Clara's sanctuary and Julian's seat of quiet control",
        },
        {
          id: "loc-pier9",
          name: "Pier Nine & Drowned Oakhaven",
          vibe: "Rusted salvage winches, oilskin coats, a stone bell-tower emerging at slack tide",
          significance: "Physical proof that Julian's official charts are a lie",
        },
      ],
      updatedAt: SEED_TIME,
    },
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
    characters: [
      {
        id: "char-clara",
        name: "Clara Vance",
        role: "protagonist",
        gender: "Female",
        color: "#38BDF8",
        archetype: "Investigator — Meticulous Cartographer Torn Between Loyalty and Truth",
        enneagram: {
          type: 5,
          wing: 6,
          instinct: "sp",
          customNotes:
            "Uses precision and measurement to keep emotional betrayal at arm's length until the proof becomes undeniable.",
        },
        lookSpec: {
          ageRange: "Late 20s",
          buildAndHeight: "Slender, steady upright posture",
          faceAndFeatures:
            "Sharp dark-hazel eyes, faint ink smudge near cheekbone, focused expression",
          hair: "Dark auburn hair pinned in a loose utilitarian twist with stray wisps",
          clothingStyle: "Tailored navy wool surveyor's coat, brass buttons, high ivory collar",
          distinctiveDetails: "Brass vernier caliper tucked in coat pocket, fine leather satchel",
          artStyle: "painterly_concept",
          framing: "full_body",
          cameraView: "front",
          pose: "natural",
          backgroundMode: "world_scene",
          lightingMood: "Cool rain-washed skylight contrasting with warm brass lamp glow",
          extraPrompt: "",
        },
        lookVersions: [],
        activeLookVersionId: null,
        traits: ["Observant", "Stubborn", "Quietly loyal", "Methodical", "Conflict-avoidant"],
        temperament: "Analytical introvert who processes emotions through work and precision.",
        coreDesire: "Prove her maps tell the unvarnished truth—and earn her late father's respect.",
        deepFear: "Discovering that the people who protected her built her life on a lie.",
        moralCompass:
          "Facts are sacred, but she hates causing collateral harm to people she loves.",
        underPressure:
          "Goes dangerously quiet, hyper-focuses on small physical details, and stalls before confronting someone directly.",
        linesNeverCrossed:
          "Will never falsify a survey plate or abandon someone trapped by her own mistakes.",
        voiceNotes:
          "Measured, precise sentences. Uses spatial/measurement metaphors. Interrupts only when someone misstates a fact.",
        sampleQuote: "A coastline doesn't vanish by accident, Julian. Someone paid for the ink.",
        arcStart: "Believes the Archive's order is neutral and protective.",
        arcMidpoint: "Realizes Julian himself signed the erasure order—and must choose sides.",
        arcEnd: "Publishes the restored meridian chart, accepting the rift it tears open.",
        relationships: [
          {
            id: "rel-clara-julian",
            targetCharacterId: "char-julian",
            label: "Mentor & Father Figure",
            dynamic: "Deep gratitude colliding with creeping suspicion.",
          },
          {
            id: "rel-clara-tomas",
            targetCharacterId: "char-tomas",
            label: "Reluctant Ally",
            dynamic: "Clashes with his recklessness, relies on his street instinct.",
          },
        ],
        notes: "Carries a brass vernier caliper in her coat pocket; spins it when lying.",
        updatedAt: SEED_TIME,
      },
      {
        id: "char-julian",
        name: "Julian Mercer",
        role: "antagonist",
        gender: "Male",
        color: "#FBBF24",
        archetype:
          "Wise Mentor / Mastermind — Charming Chief Archivist Guarding a Buried Compromise",
        enneagram: {
          type: 1,
          wing: 9,
          instinct: "so",
          customNotes:
            "Justifies deception as civic stewardship—convinced his calm order prevents greater harm.",
        },
        lookSpec: {
          ageRange: "Late 50s",
          buildAndHeight: "Tall, composed, unhurried bearing",
          faceAndFeatures:
            "Warm silver-streaked beard, gentle practiced smile, tired calculating eyes",
          hair: "Neatly combed silver-grey hair",
          clothingStyle:
            "Charcoal velvet waistcoat, gold pocket-watch chain, structured archival frock coat",
          distinctiveDetails: "Signet ring of the Harbor Guild, wire-rimmed reading spectacles",
          artStyle: "painterly_concept",
          framing: "full_body",
          cameraView: "front",
          pose: "natural",
          backgroundMode: "world_scene",
          lightingMood: "Amber library lamplight with deep shadowed mahogany shelves",
          extraPrompt: "",
        },
        lookVersions: [],
        activeLookVersionId: null,
        traits: ["Composed", "Protective", "Pragmatic", "Paternal", "Secretive"],
        temperament:
          "Warm, velvety diplomat who treats hard moral compromises as administrative duties.",
        coreDesire:
          "Preserve the stability of the Harbor Guild and shield Clara from the cost of truth.",
        deepFear: "Being remembered as a coward rather than the man who prevented a civil riot.",
        moralCompass: "Order saves more lives than honesty ever has.",
        underPressure:
          "Becomes even gentler and more formal; redirects the conversation toward Clara's safety or fatigue.",
        linesNeverCrossed:
          "Refuses to order direct violence against Clara—will manipulate, lock doors, or burn records instead.",
        voiceNotes:
          "Unhurried, affectionate, rhetorical questions. Calls Clara 'my dear' right before withholding information.",
        sampleQuote:
          "You think a map is a confession, Clara. It isn't. It's a promise about what people can bear.",
        arcStart: "Presents himself as the wise steward of history.",
        arcMidpoint: "Corners Clara in the Vault and offers her the Deputy Seal to stop digging.",
        arcEnd: "Stands aside as the bell tolls, realizing he can no longer curate her choices.",
        relationships: [
          {
            id: "rel-julian-clara",
            targetCharacterId: "char-clara",
            label: "Protégé",
            dynamic: "Genuinely loves her, which makes his deception harder to maintain.",
          },
        ],
        notes:
          "Never raises his voice. If he sets down his teacup deliberately, he's decided to act.",
        updatedAt: SEED_TIME,
      },
      {
        id: "char-tomas",
        name: "Tomas Reed",
        role: "deuteragonist",
        gender: "Male",
        color: "#34D399",
        archetype: "Rebel / Outlaw — Salvage Diver Who Remembers the Erased Town",
        enneagram: {
          type: 8,
          wing: 7,
          instinct: "sx",
          customNotes:
            "Leads with dry bravado and swift action to shield the raw grief of losing Oakhaven.",
        },
        lookSpec: {
          ageRange: "Early 30s",
          buildAndHeight: "Broad-shouldered, weathered and athletic",
          faceAndFeatures: "Sun-and-salt weathered skin, crooked sardonic grin, intense pale eyes",
          hair: "Damp windswept dark brown hair",
          clothingStyle:
            "Salt-stained oilskin canvas jacket over a coarse knit fisherman's sweater",
          distinctiveDetails:
            "Tarnished brass lighthouse token on a leather cord, scarred knuckles",
          artStyle: "painterly_concept",
          framing: "full_body",
          cameraView: "front",
          pose: "natural",
          backgroundMode: "world_scene",
          lightingMood: "Misty harbor twilight with sodium dock lantern reflections",
          extraPrompt: "",
        },
        lookVersions: [],
        activeLookVersionId: null,
        traits: ["Impulsive", "Sardonic", "Fiercely protective", "Restless", "Resourceful"],
        temperament: "Action-first skeptic who trusts scars and tides more than institutions.",
        coreDesire: "Force the city to acknowledge the families displaced from Oakhaven.",
        deepFear: "That his sister's memory will fade completely once the old timers are gone.",
        moralCompass: "Loyalty to living people beats every law on parchment.",
        underPressure:
          "Cracks a sharp joke, improvises an escape route, and pushes for confrontation before the room cools down.",
        linesNeverCrossed: "Won't take hush money, and won't leave an ally holding the bag alone.",
        voiceNotes: "Short, punchy cadence. Drops formal titles. Uses dry humor to hide grief.",
        sampleQuote: "Funny how the sea remembers every brick your Guild forgot to draw.",
        arcStart: "Views Clara as just another sheltered Archive clerk.",
        arcMidpoint: "Risks arrest to pull Clara's copperplate from the flooded lock.",
        arcEnd: "Stops fighting alone and helps organize the public harbor reading.",
        relationships: [
          {
            id: "rel-tomas-clara",
            targetCharacterId: "char-clara",
            label: "Uneasy Partner",
            dynamic: "Tests her nerve at first; respects her once she refuses Julian's bribe.",
          },
        ],
        notes: "Keeps a salt-pitted brass lighthouse token from Oakhaven.",
        updatedAt: SEED_TIME,
      },
    ],
    nodes: [
      {
        id: "node-1",
        title: "The Scratched Copperplate",
        beatType: "inciting",
        act: "Act I",
        status: "solid",
        summary:
          "During a routine flood audit, Clara discovers an 1898 survey plate with an entire harbor village acid-etched off the coastline.",
        content:
          "Rain hammers the skylights of the Lower Map Room. Clara is cross-checking tidal soundings when her caliper catches a groove that shouldn't exist—a phantom shoal right where the Oakhaven headland used to sit.\n\nKey beat: Establish Clara's tactile precision before the mystery hits. Notice the smudge of imperial seal wax on the underside of the drawer—someone moved this plate within the last week.",
        position: { x: 60, y: 180 },
        characterIds: ["char-clara"],
        characterBeats: {
          "char-clara": {
            characterId: "char-clara",
            stateEntering: "Content in routine, proud of her promotion to Senior Cartographer.",
            arcShift:
              "First hairline crack in her faith that the Archive preserves unedited truth.",
            reactionCheckNote: "",
          },
        },
        updatedAt: SEED_TIME,
      },
      {
        id: "node-2",
        title: "Tea in the Upper Rotunda",
        beatType: "rising",
        act: "Act I",
        status: "drafting",
        summary:
          "Clara brings the anomaly to Julian, expecting praise—instead he smoothly classifies the plate and warns her off coastal rumors.",
        content:
          "Julian pours bergamot tea without looking at the rubbing Clara lays across his blotter. He smiles, praises her eye for detail, and explains it away as a 'cartographic ghost'—a surveyor's error corrected during the breakwater project.\n\nNotice the subtext: He doesn't ask where she found it. He already knew which drawer it came from.",
        position: { x: 400, y: 180 },
        characterIds: ["char-clara", "char-julian"],
        characterBeats: {
          "char-clara": {
            characterId: "char-clara",
            stateEntering: "Eager to share a discovery with the mentor she trusts most.",
            arcShift: "Spins her caliper in her pocket—recognizes his warmth feels rehearsed.",
            reactionCheckNote: "",
          },
          "char-julian": {
            characterId: "char-julian",
            stateEntering: "Calm, amused, expecting a routine budget request.",
            arcShift: "Realizes the past is surfacing faster than he can quietly bury it.",
            reactionCheckNote: "",
          },
        },
        updatedAt: SEED_TIME,
      },
      {
        id: "node-3",
        title: "Low Tide at Pier Nine",
        beatType: "rising",
        act: "Act II",
        status: "outlined",
        summary:
          "Defying Julian's gentle warning, Clara seeks out salvage diver Tomas Reed, who pulls her onto a skiff to see the drowned steeple.",
        content:
          "Tomas thinks Clara is a Guild spy until she pulls out the charcoal rubbing of the erased pier. At slack tide, the drowned bell-tower breaks the surface like a ribcage.\n\nScene beat: Clara's clean boots vs. Tomas's rusted winch. She has to decide whether to stay dry on the dock or step into his boat.",
        position: { x: 740, y: 110 },
        characterIds: ["char-clara", "char-tomas"],
        characterBeats: {
          "char-clara": {
            characterId: "char-clara",
            stateEntering: "Guarded, half-hoping Julian was telling the truth.",
            arcShift: "Seeing the physical stone makes denial impossible.",
            reactionCheckNote: "",
          },
          "char-tomas": {
            characterId: "char-tomas",
            stateEntering: "Hostile toward anyone wearing an Archive lapel pin.",
            arcShift: "Sees Clara actually cares about accuracy—decides to test if she has spine.",
            reactionCheckNote: "",
          },
        },
        updatedAt: SEED_TIME,
      },
      {
        id: "node-4",
        title: "What If: Julian Intercepts the Skiff",
        beatType: "subplot",
        act: "Branch",
        status: "idea",
        summary:
          "Alternate branch idea: What if Julian's dockwardens lock down Pier Nine early, forcing Clara to hide Tomas inside the Archive itself?",
        content:
          "Exploring a tighter thriller pacing here:\n- Harbor bells sound a fog curfew.\n- Clara uses her brass Archive key to smuggle Tomas through the cistern tunnel.\n- Putting Tomas inside Julian's sanctuary creates killer dramatic irony right before the midpoint.",
        position: { x: 740, y: 340 },
        characterIds: ["char-clara", "char-tomas", "char-julian"],
        characterBeats: {
          "char-tomas": {
            characterId: "char-tomas",
            stateEntering: "Cornered by dockwardens, ready to fight his way out.",
            arcShift: "Forced to rely on Clara's knowledge of the building.",
            reactionCheckNote: "",
          },
        },
        updatedAt: SEED_TIME,
      },
      {
        id: "node-5",
        title: "The Ledger in the Vault",
        beatType: "midpoint",
        act: "Act II",
        status: "drafting",
        summary:
          "Clara uncovers the sealed compensation ledger—and discovers Julian's signature authorized the dam diversion that flooded Oakhaven.",
        content:
          "Midpoint reversal: It wasn't just a cover-up after the fact. The Guild needed deeper shipping lanes for the ironclads, and Julian negotiated the 'relocation' that never reached half the families.\n\nWorse: Clara's father refused to sign the false survey—and died in a 'docking accident' two weeks later.",
        position: { x: 1090, y: 180 },
        characterIds: ["char-clara", "char-tomas", "char-julian"],
        characterBeats: {
          "char-clara": {
            characterId: "char-clara",
            stateEntering: "Still searching for an innocent explanation for Julian.",
            arcShift: "Point of no return—her mentor's handwriting shatters her old loyalty.",
            reactionCheckNote: "",
          },
          "char-julian": {
            characterId: "char-julian",
            stateEntering: "Arrives in the Vault believing he can still reason with her.",
            arcShift: "Drops the polite mask and argues that stability required ruthless triage.",
            reactionCheckNote: "",
          },
        },
        updatedAt: SEED_TIME,
      },
      {
        id: "node-6",
        title: "The Bell-Tower Printing",
        beatType: "climax",
        act: "Act III",
        status: "outlined",
        summary:
          "During the Harbor Charter gala, Clara and Tomas run the restored copperplate on the Guild's own press while Julian confronts her alone.",
        content:
          "The climax shouldn't be a fistfight—it's a moral standoff over the press lever.\n\nJulian doesn't pull a weapon; he offers her the Chief Archivist seal and begs her not to tear the city apart. Clara has to speak plainly, without hiding behind measurements, for the first time in the whole story.",
        position: { x: 1440, y: 180 },
        characterIds: ["char-clara", "char-julian", "char-tomas"],
        characterBeats: {
          "char-clara": {
            characterId: "char-clara",
            stateEntering: "Terrified of hurting Julian, hands shaking over the ink roller.",
            arcShift: "Chooses hard honesty over comfortable silence.",
            reactionCheckNote: "",
          },
          "char-julian": {
            characterId: "char-julian",
            stateEntering: "Certain he can still win her back with reason and affection.",
            arcShift: "Accepts defeat rather than crossing his line to harm her.",
            reactionCheckNote: "",
          },
        },
        updatedAt: SEED_TIME,
      },
    ],
    edges: [
      {
        id: "edge-1-2",
        source: "node-1",
        target: "node-2",
        kind: "sequence",
        label: "Brings rubbing",
      },
      {
        id: "edge-2-3",
        source: "node-2",
        target: "node-3",
        kind: "cause",
        label: "Suspects cover-up",
      },
      {
        id: "edge-2-4",
        source: "node-2",
        target: "node-4",
        kind: "branch",
        label: "Alt: curfew trap",
      },
      {
        id: "edge-3-5",
        source: "node-3",
        target: "node-5",
        kind: "cause",
        label: "Physical proof",
      },
      {
        id: "edge-4-5",
        source: "node-4",
        target: "node-5",
        kind: "branch",
        label: "Sneaks into Vault",
      },
      {
        id: "edge-5-6",
        source: "node-5",
        target: "node-6",
        kind: "cause",
        label: "No turning back",
      },
    ],
    sparks: [
      {
        id: "spark-1",
        title: "The Brass Caliper Tell",
        body: "Whenever Clara is about to withhold the truth, she spins the thumbwheel on her father's vernier caliper inside her pocket. Julian notices the tiny clicking sound during Act II.",
        category: "character",
        characterIds: ["char-clara", "char-julian"],
        position: { x: 80, y: 80 },
        promotedNodeId: null,
        createdAt: SEED_TIME,
      },
      {
        id: "spark-2",
        title: "Tide-Clock in the Rotunda",
        body: "The Archive's ceiling dome has a brass astrolabe that tracks high and low tides—during the climax, it clicks to slack tide right as the presses start rolling.",
        category: "world",
        characterIds: [],
        position: { x: 430, y: 240 },
        promotedNodeId: null,
        createdAt: SEED_TIME,
      },
      {
        id: "spark-3",
        title: "Tomas's Line About Ink vs. Salt",
        body: "'Your Guild writes in iron gall and thinks it's permanent. Salt eats iron, Clara.'",
        category: "dialogue",
        characterIds: ["char-tomas", "char-clara"],
        position: { x: 80, y: 310 },
        promotedNodeId: null,
        createdAt: SEED_TIME,
      },
      {
        id: "spark-4",
        title: "Missing Harbor Master Witness",
        body: "Possible Act II twist: What if the retired Harbor Master is still alive in the north lighthouse and holds the second half of the original survey plate?",
        category: "twist",
        characterIds: ["char-tomas"],
        position: { x: 430, y: 50 },
        promotedNodeId: null,
        createdAt: SEED_TIME,
      },
    ],
    brainstormEdges: [
      {
        id: "bedge-1",
        source: "spark-1",
        target: "spark-4",
        kind: "foreshadows",
        label: "Same brass maker's mark",
      },
      {
        id: "bedge-2",
        source: "spark-3",
        target: "spark-2",
        kind: "combines",
        label: "Echoes during climax",
      },
    ],
    checks: [
      {
        id: "check-seed-1",
        characterId: "char-julian",
        nodeId: "node-6",
        scenario:
          "During the climax, Julian threatens Clara with a pistol to stop her from running the printing press.",
        verdict: "out_of_character",
        mode: "structured",
        summary:
          "Violates Julian's explicit Codex boundary: he refuses direct violence against Clara and relies on persuasion, locked doors, or destroying records instead.",
        supportingTraits: ["Protective of stability", "Pragmatic"],
        frictionPoints: [
          "Lines never crossed: refuses direct violence against Clara",
          "Voice & temperament: velvety diplomat, never loses composure",
        ],
        likelyResponse:
          "Instead of a weapon, Julian would calmly lock the vault doors or offer Clara the Chief Archivist seal while appealing to her fear of causing a harbor riot.",
        sampleDialogue:
          "Put the roller down, my dear. Look out that window—do you really want to decide which fires burn tonight?",
        createdAt: SEED_TIME,
      },
    ],
  };
}

export function createBlankStory(title: string, genre: string, logline: string): StoryProject {
  const now = new Date().toISOString();
  const id = `story-${crypto.randomUUID().slice(0, 8)}`;

  return {
    id,
    title: title.trim() || "Untitled Story",
    genre: genre.trim(),
    logline: logline.trim(),
    isExample: false,
    world: createEmptyWorld(),
    characters: [],
    nodes: [],
    edges: [],
    sparks: [],
    brainstormEdges: [],
    checks: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function createInitialWorkspace(): StoryWorkspaceData {
  const fresh = createBlankStory("Untitled Story", "", "");
  return {
    schemaVersion: 1,
    activeStoryId: fresh.id,
    stories: [fresh],
  };
}
