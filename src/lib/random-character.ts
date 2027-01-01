import { ARCHETYPE_PRESETS, CHARACTER_COLORS } from "@/lib/constants";
import { ENNEAGRAM_NUMBERS, ENNEAGRAM_TYPES, type EnneagramTypeDefinition } from "@/lib/enneagram";
import { WORLD_PRESETS } from "@/lib/world";
import type {
  CharacterEnneagram,
  CharacterLookSpec,
  CharacterProfile,
  CharacterRole,
  EnneagramInstinct,
  StoryWorld,
  WorldSettingPreset,
} from "@/types/story";

export type RandomRollTarget = "female" | "male" | "creature";
export type RandomAgeGroup = "child" | "teen" | "adult" | "elder";

export const RANDOM_AGE_GROUP_OPTIONS: ReadonlyArray<{
  id: RandomAgeGroup;
  label: string;
}> = [
  { id: "child", label: "Child" },
  { id: "teen", label: "Teen" },
  { id: "adult", label: "Adult" },
  { id: "elder", label: "Elder" },
];

export function isCreatureGender(gender?: string | null): boolean {
  const g = (gender ?? "").trim().toLowerCase();
  if (!g) return false;
  return (
    g === "creature" ||
    g.includes("creature") ||
    g.includes("beast") ||
    g.includes("monster") ||
    g.includes("alien") ||
    g.includes("automaton") ||
    g.includes("construct") ||
    g.includes("spirit")
  );
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

function pickDifferent<T>(items: readonly T[], exclude: (item: T) => boolean): T {
  const filtered = items.filter((item) => !exclude(item));
  return pick(filtered.length > 0 ? filtered : items);
}

type HumanGenderBucket = "Female" | "Male" | "Neutral";

const FIRST_NAMES_BY_GENDER: Record<HumanGenderBucket, readonly string[]> = {
  Female: [
    "Mara",
    "Elena",
    "Tessa",
    "Nadia",
    "Kira",
    "Sloane",
    "Vera",
    "Freya",
    "Maren",
    "Iris",
    "Cora",
    "Juno",
    "Nora",
    "Lyra",
    "Camille",
  ],
  Male: [
    "Caleb",
    "Rowan",
    "Gideon",
    "Dante",
    "Silas",
    "Marcus",
    "Callum",
    "Orin",
    "Victor",
    "Bram",
    "Hale",
    "Jonas",
    "Cole",
    "Roman",
    "Garrett",
  ],
  Neutral: ["Quinn", "Wren", "Soren", "Avery", "Sage", "Lark", "Riven", "Ash", "Tarin", "Devon"],
};

const SURNAMES = [
  "Vance",
  "Mercer",
  "Holloway",
  "Kestrel",
  "Barrow",
  "Ashford",
  "Reyes",
  "Kovacs",
  "Sutton",
  "Voss",
  "Calloway",
  "Morrow",
  "Harlan",
  "Serrano",
  "Cross",
] as const;

const AGE_RANGES_BY_GROUP: Record<RandomAgeGroup, readonly string[]> = {
  child: ["8 years old", "9 years old", "10 years old", "11 years old"],
  teen: ["14 years old", "15 years old", "16 years old", "17 years old"],
  adult: ["Early 20s", "Late 20s", "Early 30s", "Late 30s", "Mid-40s", "Early 50s"],
  elder: ["Mid-60s", "Early 70s", "Late 70s", "Early 80s"],
};

const BUILDS_BY_AGE_AND_GENDER: Record<
  RandomAgeGroup,
  Record<HumanGenderBucket, readonly string[]>
> = {
  child: {
    Female: [
      "Small scrappy child frame, nimble posture, oversized rolled-up sleeves",
      "Slight agile kid build, alert curious stance, quick on her feet",
      "Compact sturdy child frame, earnest shoulders-back posture",
    ],
    Male: [
      "Small scrappy boy frame, nimble posture, oversized rolled-up sleeves",
      "Slight energetic kid build, alert restless stance, dirt-smudged knees",
      "Compact sturdy child frame, earnest squared-up stance",
    ],
    Neutral: [
      "Small scrappy child frame, nimble curious posture, oversized sleeves",
      "Slight agile kid build, bright alert stance",
    ],
  },
  teen: {
    Female: [
      "Lanky growing teenager frame, agile restless stance, lean shoulders",
      "Compact athletic teen build, coiled defiant posture",
      "Slender tall teenager, watchful guarded bearing",
    ],
    Male: [
      "Lanky growing teenage boy frame, wiry arms, restless alert stance",
      "Lean athletic teen build, broad-starting shoulders, guarded posture",
      "Compact nimble teenager, quick-footed coiled stance",
    ],
    Neutral: [
      "Lanky growing teenager frame, lean athletic shoulders, guarded posture",
      "Agile wiry teen build, watchful upright bearing",
    ],
  },
  adult: {
    Female: [
      "Athletic and wiry, alert coiled posture",
      "Lean and tall, quiet deliberate bearing",
      "Compact and agile, poised on the balls of her feet",
      "Slender with strong shoulders and steady upright posture",
      "Weathered and sinewy, scarred hands, calm stillness",
    ],
    Male: [
      "Broad-shouldered and sturdy, grounded heavy stance",
      "Tall and lean, weathered angular frame, watchful posture",
      "Rugged athletic build, scarred forearms, squared shoulders",
      "Wiry and compact, coiled tension, quick-footed stance",
      "Weathered muscular frame, calm imposing presence",
    ],
    Neutral: [
      "Lean and angular, poised quiet bearing",
      "Athletic and wiry, alert balanced stance",
      "Slender with sharp shoulders and calm stillness",
      "Compact and agile, steady watchful posture",
    ],
  },
  elder: {
    Female: [
      "Weathered slender elder frame, dignified upright posture, gnarled capable hands",
      "Compact seasoned elder woman, slight hardened stoop, unshakable calm bearing",
      "Tall sinewy elder frame, quiet commanding stillness and weathered strength",
    ],
    Male: [
      "Broad weathered elder man, slight time-worn stoop, heavy calloused hands",
      "Lean grizzled elder frame, upright disciplined bearing, quiet authority",
      "Sturdy seasoned veteran build, weathered shoulders, calm grounded stance",
    ],
    Neutral: [
      "Weathered lean elder frame, calm dignified stillness, scarred hands",
      "Seasoned upright elder posture, quiet commanding presence",
    ],
  },
};

const FACES_BY_AGE_AND_GENDER: Record<
  RandomAgeGroup,
  Record<HumanGenderBucket, readonly string[]>
> = {
  child: {
    Female: [
      "Bright wide hazel eyes, freckles across nose bridge, earnest fearless expression",
      "Big dark watchful eyes, slight smudge on cheek, determined chin",
      "Clear blue-grey eyes, bandaged scrape on nose, sharp curious gaze",
    ],
    Male: [
      "Bright wide amber eyes, freckles across cheeks, scrappy determined grin",
      "Big dark watchful eyes, dusty smudge on cheek, stubborn focused expression",
      "Clear blue-grey eyes, small scraped chin, alert curious gaze",
    ],
    Neutral: [
      "Bright wide eyes, freckles across nose, earnest curious expression",
      "Watchful dark eyes, windburned cheeks, quiet determined gaze",
    ],
  },
  teen: {
    Female: [
      "Sharp green-grey eyes, faint freckles, guarded defiant expression",
      "Expressive dark eyes, angular youthful jaw, quiet fierce resolve",
      "Warm amber eyes, slight brow scar, restless watchful gaze",
    ],
    Male: [
      "Sharp slate-blue eyes, lean youthful jawline, guarded defiant expression",
      "Deep-set brown eyes, windburned cheeks, stubborn earnest resolve",
      "Bright hazel eyes, faint scar near temple, restless watchful gaze",
    ],
    Neutral: [
      "Sharp grey-green eyes, youthful angular features, guarded expression",
      "Expressive dark eyes, faint freckles, intense quiet determination",
    ],
  },
  adult: {
    Female: [
      "Sharp ocean-blue eyes, weathered cheekbones, guarded expression",
      "Warm amber eyes, faint scar cutting through one eyebrow, wry composure",
      "Deep-set dark eyes, freckles across nose bridge, intense watchful gaze",
      "Cool grey-green eyes, sculpted jawline, tired determination",
      "Expressive hazel eyes, sun-creased corners, quiet unspoken resolve",
    ],
    Male: [
      "Weathered square jaw, deep-set slate-grey eyes, faint scar across cheekbone",
      "Sharp hazel eyes, heavy brow, sun-lined face with steady guarded gaze",
      "Angular nose, piercing dark eyes, stubbled jawline, calm calculating expression",
      "Warm brown eyes, crooked half-smile, windburned cheeks and tired grit",
      "Cool steel-blue eyes, cleft chin, hardened resolute expression",
    ],
    Neutral: [
      "Cool grey-green eyes, strong angular jaw, tired determination",
      "Piercing dark eyes, high cheekbones, calm calculating expression",
      "Warm amber eyes, faint eyebrow scar, quiet unspoken resolve",
    ],
  },
  elder: {
    Female: [
      "Deeply lined sun-weathered face, piercing pale-blue eyes, silver eyebrows, calm wisdom",
      "Warm crinkled dark eyes, high weathered cheekbones, faint old scar, serene authority",
      "Sharp grey-green eyes beneath silver brows, resolute etched expression",
    ],
    Male: [
      "Deeply weathered lined face, heavy silver brows, piercing steel-grey eyes, stoic grit",
      "Sun-creased crow's feet, warm knowing amber eyes, battle-scarred cheekbone",
      "Angular weathered elder face, sunken watchful dark eyes, quiet hard-won calm",
    ],
    Neutral: [
      "Deeply lined weathered face, sharp knowing eyes, serene resolute expression",
      "Sun-weathered cheekbones, pale watchful eyes, quiet unshakable calm",
    ],
  },
};

const HAIR_BY_AGE_AND_GENDER: Record<
  RandomAgeGroup,
  Record<HumanGenderBucket, readonly string[]>
> = {
  child: {
    Female: [
      "Messy chestnut braids with stray windswept wisps",
      "Tangled shoulder-length dark hair held back with a scrap cloth tie",
      "Unruly auburn curls tucked behind both ears",
    ],
    Male: [
      "Unruly shaggy brown hair with a stubborn cowlick",
      "Cropped tousled sandy hair cut uneven and practical",
      "Messy dark curls falling just above his eyebrows",
    ],
    Neutral: [
      "Tousled shaggy dark hair with stray wisps",
      "Cropped messy chestnut curls, practical and unkempt",
    ],
  },
  teen: {
    Female: [
      "Messy dark auburn ponytail with loose face-framing strands",
      "Chin-length windswept black hair tucked behind one ear",
      "Wavy honey-brown hair pulled half-up with a worn leather cord",
    ],
    Male: [
      "Windswept medium-length dark brown hair pushed back from his forehead",
      "Shaggy charcoal hair with uneven layered edges",
      "Cropped wavy sandy-brown hair, practical and low-maintenance",
    ],
    Neutral: [
      "Tousled asymmetric dark undercut with stray wisps",
      "Wavy copper-brown chin-length hair tucked behind both ears",
    ],
  },
  adult: {
    Female: [
      "Dark auburn hair tied back in a messy utilitarian braid with loose strands",
      "Shoulder-length sun-faded chestnut hair tucked behind one ear",
      "Cropped dark wavy bob with a subtle silver streak at the temple",
      "Long windswept black hair pulled into a low weathered knot",
      "Tousled honey-brown hair secured with a worn cloth headband",
    ],
    Male: [
      "Damp windswept dark brown hair and short trimmed stubble",
      "Close-cropped salt-and-pepper hair with weathered temples and short beard",
      "Shaggy charcoal hair pushed back from a lined forehead",
      "Tied-back dark chestnut hair with a rugged short beard",
      "Sun-bleached sandy hair cut uneven and practical, light jaw stubble",
    ],
    Neutral: [
      "Tousled asymmetric dark undercut with stray wisps",
      "Wavy copper-brown chin-length hair tucked behind both ears",
      "Short cropped silver-ash curls, practical and low-maintenance",
      "Shoulder-length windswept obsidian hair tied half-up",
    ],
  },
  elder: {
    Female: [
      "Long silver-white hair woven into a thick weathered braid over one shoulder",
      "Cropped iron-grey and white hair framing a deeply lined face",
      "Swept-back snow-white hair pinned neatly in a worn low bun with loose wisps",
    ],
    Male: [
      "Thinning silver-white hair swept back and a trimmed weathered white beard",
      "Close-cropped iron-grey hair with a rugged salt-and-pepper beard and mustache",
      "Long tied-back grey hair and a seasoned grizzled full beard",
    ],
    Neutral: [
      "Cropped silver-white hair with weathered wisps",
      "Shoulder-length iron-grey hair tied back neatly",
    ],
  },
};

function adaptCreatureForAge(
  chosen: CreatureBlueprint,
  ageGroup: RandomAgeGroup,
): { ageRange: string; buildAndHeight: string; distinctiveDetails: string } {
  if (ageGroup === "child") {
    return {
      ageRange: "Young juvenile / hatchling (small youthful scale)",
      buildAndHeight: `Small, agile juvenile version of this creature — ${chosen.buildAndHeight.toLowerCase()}`,
      distinctiveDetails: `Slightly oversized eyes and limbs, developing markings, ${chosen.distinctiveDetails.toLowerCase()}`,
    };
  }
  if (ageGroup === "teen") {
    return {
      ageRange: "Sub-adult / adolescent (lean growing scale)",
      buildAndHeight: `Lean, lanky adolescent stage — ${chosen.buildAndHeight.toLowerCase()}`,
      distinctiveDetails: `Freshly emerging crests/plates, restless agile energy, ${chosen.distinctiveDetails.toLowerCase()}`,
    };
  }
  if (ageGroup === "elder") {
    return {
      ageRange: "Ancient scarred elder (massive battle-worn alpha)",
      buildAndHeight: `Towering, heavy ancient elder specimen — ${chosen.buildAndHeight.toLowerCase()}`,
      distinctiveDetails: `Silvered weathered hide, deep old battle scars, cracked ancient horns/plates, ${chosen.distinctiveDetails.toLowerCase()}`,
    };
  }
  return {
    ageRange: chosen.ageRange,
    buildAndHeight: chosen.buildAndHeight,
    distinctiveDetails: chosen.distinctiveDetails,
  };
}

interface CreatureBlueprint {
  name: string;
  archetype: string;
  role: CharacterRole;
  ageRange: string;
  buildAndHeight: string;
  faceAndFeatures: string;
  hair: string;
  clothingStyle: string;
  distinctiveDetails: string;
}

const WORLD_CREATURES: Record<WorldSettingPreset, readonly CreatureBlueprint[]> = {
  post_apocalyptic: [
    {
      name: "Ashback Dust-Hound",
      archetype: "Feral Wasteland Stalker",
      role: "foil",
      ageRange: "Mature scarred alpha (~4ft at shoulder)",
      buildAndHeight:
        "Lean, heavily muscled quadrupedal canine predator with elongated forelimbs and bony dorsal ridges",
      faceAndFeatures:
        "Narrow angular skull, sunken pale-amber eyes, notched ears, cracked keratin snout plates",
      hair: "Patchy ash-grey coarse bristles along the spine with weathered scar-lined hide",
      clothingStyle:
        "Natural calcified hide plates, tangled strip of rusted barbed wire and frayed leather collar",
      distinctiveDetails:
        "Chipped lower fang, dry alkali dust caked on paws, jagged old burn scar across ribcage",
    },
    {
      name: "Scrap-Shell Scavenger",
      archetype: "Armored Ruin Symbiote",
      role: "supporting",
      ageRange: "Adult carapace (~5ft tall hunched)",
      buildAndHeight:
        "Hunched six-limbed bipedal-capable insectoid crustacean with heavy domed back shell",
      faceAndFeatures:
        "Cluster of four dark reflective compound eyes, clicking segmented mandibles, sensory antennae",
      hair: "Weathered olive-brown chitin plates fused with scavenged corrugated tin and copper wire",
      clothingStyle:
        "Natural armored shell encrusted with salvaged bolts, leather straps, and dangling brass trinkets",
      distinctiveDetails:
        "Glowing pale green spore moss wedged in shell seams, one prosthetic-like bent metal claw",
    },
    {
      name: "Mire-Lung Brute",
      archetype: "Irradiated Apex Mutant",
      role: "antagonist",
      ageRange: "Elder titan (~8ft tall)",
      buildAndHeight:
        "Massive hunched humanoid-amphibian mutant with oversized forearms and thick corded shoulders",
      faceAndFeatures:
        "Milky cataract-clouded eyes, gill-like throat vents pulsing faintly, heavy prognathous jaw",
      hair: "Cracked slate-grey amphibious hide draped with pale fungal tendrils and dried lichen",
      clothingStyle:
        "Tattered hazmat tarp wrapped around waist, heavy rusted chain bandolier across chest",
      distinctiveDetails:
        "Faint bioluminescent yellow spores rising from shoulder vents, cracked rebar club in fist",
    },
    {
      name: "Glass-Feather Vulture",
      archetype: "Wasteland Carrion Omen",
      role: "supporting",
      ageRange: "Weathered adult (~6ft wingspan)",
      buildAndHeight:
        "Gaunt oversized raptor perched upright on long scaly legs with tattered sweeping wings",
      faceAndFeatures:
        "Hooked obsidian beak, bare crimson wrinkled head, sharp calculating pale-yellow eyes",
      hair: "Ragged charcoal plumage edged with iridescent fused-glass dust and soot",
      clothingStyle:
        "Natural feathered mantle with a salvaged brass signal-tag clamped around one talon",
      distinctiveDetails:
        "Hollow whistle-notches in wingtip feathers, bone shards tangled in neck ruff",
    },
  ],
  cyberpunk: [
    {
      name: "K9-Vex Bio-Hound",
      archetype: "Rogue Security Construct",
      role: "foil",
      ageRange: "Decommissioned Gen-4 unit",
      buildAndHeight:
        "Sleek predatory cybernetic hound with hydraulic carbon-fiber limbs and articulated spine",
      faceAndFeatures:
        "Split optical visor glowing cyan, titanium jaw actuators, exposed synthetic tendon cables",
      hair: "Matte black ballistic polymer casing with rain-streaked chrome joints and scratched decals",
      clothingStyle:
        "Modular tactical chassis plates, neon warning stenciling, frayed fiber-optic tether",
      distinctiveDetails:
        "Cracked left optic flickering amber, street-graffiti stencil sprayed across flank",
    },
    {
      name: "Subgrid Mantis",
      archetype: "Gene-Spliced Tunnel Predator",
      role: "antagonist",
      ageRange: "Lab-grown adult (~7ft tall)",
      buildAndHeight:
        "Whip-thin elongated bio-engineered mantid-humanoid hybrid with serrated forearm blades",
      faceAndFeatures:
        "Triangular iridescent head, six glowing magenta micro-lenses grafted over natural eyes",
      hair: "Translucent wet chitin exoskeleton revealing pulsing synthetic blue veins underneath",
      clothingStyle:
        "Remnants of corporate containment harness and severed neural-inhibitor collar",
      distinctiveDetails: "Dripping neon condensation, barcode tattoo burned into thorax plate",
    },
    {
      name: "Neon Alley Chimera",
      archetype: "Street-Spliced Companion",
      role: "supporting",
      ageRange: "Young splice (~3ft tall)",
      buildAndHeight:
        "Lithe feline-fox hybrid with oversized acoustic ears and articulated metallic tail",
      faceAndFeatures:
        "Glowing bioluminescent teal irises, subtle subdermal LED whiskers, sharp curious gaze",
      hair: "Sleek jet-black synthetic fur with shimmering holographic violet stripes along the back",
      clothingStyle:
        "Worn micro-harness carrying encrypted data chips and a miniature signal jammer",
      distinctiveDetails:
        "One translucent bionic ear showing copper circuitry, faint static aura around tail tip",
    },
  ],
  high_fantasy: [
    {
      name: "Thorn-Antlered Forest Warden",
      archetype: "Ancient Grove Guardian",
      role: "mentor",
      ageRange: "Centuries-old spirit (~9ft tall)",
      buildAndHeight:
        "Towering stag-like bipedal woodland entity woven from living ironwood roots and muscle",
      faceAndFeatures:
        "Carved pale-bone stag skull visage with warm emerald eyes glowing deep in the sockets",
      hair: "Sprawling moss-draped antlers intertwined with blooming silver vines and autumn leaves",
      clothingStyle:
        "Natural bark-plate armor, hanging rune-carved stone talismans, woven lichen cloak",
      distinctiveDetails:
        "Tiny golden fireflies orbiting the antlers, glowing sap seeping from ancient axe scars",
    },
    {
      name: "Obsidian Ember-Wyrmling",
      archetype: "Volcanic Dragonkin",
      role: "foil",
      ageRange: "Juvenile drake (~6ft wingspan)",
      buildAndHeight:
        "Compact quadrupedal winged dragon with muscular shoulders, spiked tail, and hooked talons",
      faceAndFeatures:
        "Crown of swept volcanic horns, molten-gold slit eyes, subtle smoke curling from nostrils",
      hair: "Overlapping matte obsidian scales with faint magma-orange fissures glowing between plates",
      clothingStyle:
        "Natural armored draconic hide and a broken dwarven bronze shackle around one foreleg",
      distinctiveDetails: "Crystalline ember crest along neck, scorched wing-membrane edges",
    },
    {
      name: "Aether-Glass Golem",
      archetype: "Runic Relic Sentinel",
      role: "supporting",
      ageRange: "Forged in the First Age (~7.5ft tall)",
      buildAndHeight:
        "Broad-shouldered humanoid construct carved from weathered basalt bound by floating rune rings",
      faceAndFeatures:
        "Smooth faceless stone helm split by a single vertical slit pulsing with sapphire light",
      hair: "Chiseled moss-touched granite slabs inlaid with tarnished gold arcane filigree",
      clothingStyle:
        "Tattered royal tabard draped over stone pauldrons, carved spell-seals across chest",
      distinctiveDetails:
        "Levitating crystal shards orbiting cracked left elbow, faint blue dust drifting off joints",
    },
    {
      name: "Shadow-Plume Griffin",
      archetype: "High-Peak Hunter",
      role: "supporting",
      ageRange: "Prime adult (~5.5ft at shoulder)",
      buildAndHeight:
        "Regal lion-bodied winged predator with powerful eagle forelegs and sweeping storm-grey wings",
      faceAndFeatures:
        "Razor-sharp silvered beak, fierce golden eyes, feathered ear tufts swept back",
      hair: "Deep midnight-indigo feathers transitioning into tawny scarred mountain-lion fur",
      clothingStyle: "Tooled leather sky-rider breastplate with tarnished brass buckles (no rider)",
      distinctiveDetails: "Notched war-scar across chest, frost crystals clinging to wingtips",
    },
  ],
  east_asian_dynastic: [
    {
      name: "Jade Cloud-Kirin",
      archetype: "Celestial Mountain Guardian",
      role: "mentor",
      ageRange: "Ancient spirit beast (~6ft at shoulder)",
      buildAndHeight:
        "Graceful stag-and-dragon chimeric beast with flowing cloud-like mane and cloven jade hooves",
      faceAndFeatures:
        "Swept gilded antlers, serene luminous amber eyes, curling dragon-whiskers along muzzle",
      hair: "Iridescent celadon-jade scales transitioning into swirling ivory cloud-tufts along fetlocks",
      clothingStyle:
        "Natural celestial mane draped with a weathered crimson temple prayer-ribbon and brass bell",
      distinctiveDetails:
        "Wisps of golden incense mist rising from hooves, delicate carved-jade sheen on antlers",
    },
    {
      name: "Ink-Mist Kitsune",
      archetype: "Trickster Shrine Spirit",
      role: "foil",
      ageRange: "Five-century spirit (~3.5ft tall)",
      buildAndHeight:
        "Lithe oversized fox spirit with five sweeping ink-tipped tails fanning like calligraphy brushstrokes",
      faceAndFeatures:
        "Sharp cunning vermilion-rimmed golden eyes, elongated fox ears, subtle crimson shrine markings",
      hair: "Silky snow-white coat blending into smoky sumi-ink black along paws and tail tips",
      clothingStyle:
        "Tattered vermilion silk shrine scarf knotted around neck with a small cracked jade talisman",
      distinctiveDetails:
        "Faint pale-blue foxfire wisps floating near tail tips, ink-like shadows drifting off fur",
    },
    {
      name: "River-Mist Lung Dragon",
      archetype: "Sovereign River Serpent",
      role: "antagonist",
      ageRange: "Millennia-old wyrm (coiled ~9ft tall)",
      buildAndHeight:
        "Serpentine wingless Eastern dragon coiled upright in mist with four five-clawed limbs",
      faceAndFeatures:
        "Flowing ivory whiskers, swept coral-red antlers, blazing turquoise eyes, proud imperial snout",
      hair: "Layered Prussian-blue and bronze scales with a flowing mane of white river-foam hair",
      clothingStyle:
        "Natural imperial dragon carapace with an ancient tarnished bronze seal-ring around one horn",
      distinctiveDetails:
        "Pearlescent mist curling around claws, faint water-ink ripples shimmering on scales",
    },
    {
      name: "Bamboo-Peak Tengu",
      archetype: "Mountain Sword-Spirit",
      role: "foil",
      ageRange: "Weathered elder spirit (~6.5ft tall)",
      buildAndHeight:
        "Tall winged avian-humanoid mountain warrior with sweeping raven wings and sharp clawed feet",
      faceAndFeatures:
        "Fierce crimson-tinted avian visage, piercing golden eyes, sharp curved dark beak",
      hair: "Dense glossy black flight feathers and wild wind-tossed white mountain hair",
      clothingStyle:
        "Weathered yamabushi mountain-ascetic robes, rope sash, miniature lacquered forehead cap",
      distinctiveDetails:
        "Feathered wind-fan tucked at belt, chipped wooden geta sandals, battle-worn sword scabbard",
    },
  ],
  steampunk_victorian: [
    {
      name: "Brass-Hound Automaton Mk.IV",
      archetype: "Clockwork Detective Hound",
      role: "supporting",
      ageRange: "1889 Foundry Serial #402",
      buildAndHeight:
        "Compact mechanical mastiff built from riveted brass plates, exposed gear trains, and steel pistons",
      faceAndFeatures:
        "Twin magnifying glass-lens optics glowing warm amber, hinged brass jaw with iron teeth",
      hair: "Burnished copper and tarnished brass armor casing with filigree etching and oil patina",
      clothingStyle:
        "Leather pressure-gauge saddlebag strapped around boiler ribcage, miniature brass chimney vent",
      distinctiveDetails:
        "Wisps of white steam venting from shoulder valves, ticking exposed mainspring in chest",
    },
    {
      name: "Aether-Wing Iron Owl",
      archetype: "Clockwork Courier Familiar",
      role: "supporting",
      ageRange: "Guild-crafted antique (~3ft tall)",
      buildAndHeight:
        "Upright articulated mechanical owl with layered copper-foil feathers and brass talons",
      faceAndFeatures:
        "Large brass-rimmed optical lenses with concentric iris shutters, sharp forged beak",
      hair: "Patina-green copper feather plates interleaved with dark blued-steel joints",
      clothingStyle:
        "Small leather dispatch tube clasped beneath its chest, wax-sealed Guild crest",
      distinctiveDetails:
        "Faint blue aether glow pulsing between wing pinions, delicate gold watch-gears visible at neck",
    },
    {
      name: "Soot-Lung Gargoyle",
      archetype: "Chimney-Top Alchemical Chimera",
      role: "antagonist",
      ageRange: "Forgotten alchemical creation (~7ft tall)",
      buildAndHeight:
        "Crouched winged stone-and-iron creature with long clawed arms and soot-stained leathery wings",
      faceAndFeatures:
        "Snarling Victorian grotesque visage, glowing coal-orange eyes, iron-riveted jaw",
      hair: "Cracked weathered limestone hide fused with corroded wrought-iron ribs",
      clothingStyle:
        "Broken copper lightning-rod chains trailing from wrists, verdigris shoulder shackles",
      distinctiveDetails: "Embers smoldering in chest grate, chipped horn tip, coal-smoke halo",
    },
  ],
  space_opera: [
    {
      name: "Vex-Karin Exo-Tracker",
      archetype: "Alien Bounty Symbiote",
      role: "foil",
      ageRange: "Adult hunter (~7ft tall)",
      buildAndHeight:
        "Tall four-armed digitigrade alien humanoid with sleek aerodynamic posture and counterbalancing tail",
      faceAndFeatures:
        "Elongated crest-backed head, four iridescent obsidian eyes, recessed sensory gill slits",
      hair: "Smooth slate-violet bio-chitin plating with bioluminescent cyan migration markings",
      clothingStyle:
        "Minimal vacuum-sealed scout harness, magnetic thigh holsters, weathered star-nomad shoulder cape",
      distinctiveDetails:
        "Faintly glowing pheromone vents along collar, scarred crest fin from zero-G combat",
    },
    {
      name: "Nebula Void-Drifter",
      archetype: "Telepathic Star-Fauna",
      role: "mentor",
      ageRange: "Ancient cosmic juvenile (~6ft tall floating)",
      buildAndHeight:
        "Hovering translucent cephalopod-manta entity with trailing luminescent tendrils and crystalline core",
      faceAndFeatures:
        "Symmetrical pearlescent hood with star-like constellations of golden eyes beneath a glassy membrane",
      hair: "Opalescent indigo-and-rose translucent membranes rippling like silk in zero gravity",
      clothingStyle:
        "Delicate floating golden translation-rings orbiting its mantle (ancient alien technology)",
      distinctiveDetails:
        "Soft stardust motes drifting around tendrils, pulsing violet core heartbeat",
    },
    {
      name: "Krall Armored Sentinel",
      archetype: "Heavy Exo-World Guardian",
      role: "antagonist",
      ageRange: "Veteran caste (~8ft tall)",
      buildAndHeight:
        "Hulking bipedal reptilian-crustacean warrior with thick carapace shoulders and heavy tripod stance",
      faceAndFeatures:
        "Broad armored snout, three amber eyes beneath heavy brow ridge, twin articulated mandibles",
      hair: "Deep rust-red volcanic carapace scarred by plasma burns and mineral deposits",
      clothingStyle:
        "Heavy battered orbital-marine chest rig, glowing energy cell strapped across back",
      distinctiveDetails:
        "Cracked shoulder plate patched with welded titanium alloy, faint heat shimmer",
    },
  ],
  gothic_horror: [
    {
      name: "Hollow-Antler Night Stalker",
      archetype: "Cursed Moorland Apparition",
      role: "antagonist",
      ageRange: "Timeless curse (~8ft tall)",
      buildAndHeight:
        "Unnaturally gaunt elongated bipedal figure with long skeletal limbs and hunched shoulders",
      faceAndFeatures:
        "Pale sunken eyeless sockets dripping shadow, elongated stag-jawed silhouette, eerie stillness",
      hair: "Jagged blackened antlers tangled with tattered burial shroud linen and dead briars",
      clothingStyle:
        "Rotten floor-length Victorian mourning rags clinging to bony frame, rusted iron censer chain",
      distinctiveDetails:
        "Pale spectral mist pooling around bare clawed feet, carved silver ward nailed into collarbone",
    },
    {
      name: "Crypt-Hound of St. Jude",
      archetype: "Graveyard Spectral Beast",
      role: "foil",
      ageRange: "Centuries-bound guardian (~4.5ft at shoulder)",
      buildAndHeight:
        "Massive gaunt wolfhound with visible rib contours, long shadowy mane, and heavy paws",
      faceAndFeatures:
        "Hollow pale-blue glowing eyes, exposed bone-white muzzle markings, ragged torn ears",
      hair: "Matted pitch-black fur shedding wisps of cold graveyard fog",
      clothingStyle:
        "Heavy tarnished silver spiked collar engraved with Latin exorcism wards, snapped iron chain",
      distinctiveDetails: "Frost-rimmed claws, faint spectral candlelight glinting in eyes",
    },
    {
      name: "Moth-Winged Plague Wraith",
      archetype: "Cathedral Belfry Entity",
      role: "antagonist",
      ageRange: "Ageless (~6.5ft tall)",
      buildAndHeight:
        "Slender floating humanoid silhouette wrapped in massive tattered death's-head moth wings",
      faceAndFeatures:
        "Cracked porcelain mask-like face with dark hollow eyes and delicate feathery antennae",
      hair: "Velvety ash-grey wing scales patterned with pale skull markings and soot",
      clothingStyle: "Moth-eaten ecclesiastical black robes and tarnished brass rosary beads",
      distinctiveDetails: "Fine pale dust sifting from wings, elongated ink-stained fingers",
    },
  ],
  solarpunk: [
    {
      name: "Canopy-Glider Fox",
      archetype: "Symbiotic Arboreal Scout",
      role: "supporting",
      ageRange: "Agile adult (~3ft tall)",
      buildAndHeight:
        "Slender fox-lemur hybrid with broad leafy gliding membranes between fore and hind limbs",
      faceAndFeatures:
        "Bright expressive emerald eyes, tufted ears, alert gentle intelligent expression",
      hair: "Sun-warmed terracotta and cream fur dappled with living moss-green camouflage patches",
      clothingStyle:
        "Woven bamboo-fiber courier pouch with a tiny glass seed-vial clipped to chest strap",
      distinctiveDetails:
        "Tail tipped with tiny blooming white blossoms, sunlight catching translucent glide-membrane",
    },
    {
      name: "Terrarium Moss-Golem",
      archetype: "Living Garden Custodian",
      role: "mentor",
      ageRange: "Third-generation bio-construct (~7ft tall)",
      buildAndHeight:
        "Gentle broad-shouldered ceramic-and-wood automaton housing a living glass-domed terrarium torso",
      faceAndFeatures:
        "Warm ivory glazed-ceramic face plate with soft glowing amber optical eyes and serene lines",
      hair: "Lush trailing ferns, creeping ivy, and small sunflowers sprouting from woven willow shoulders",
      clothingStyle:
        "Natural terracotta armor plates inlaid with curved solar-glass panels and brass watering nozzles",
      distinctiveDetails:
        "Dewdrops glistening on chest glass, tiny songbird perched near left shoulder",
    },
    {
      name: "Solar-Winged Atlas Beetle",
      archetype: "Pollinator & Heavy Hauler",
      role: "supporting",
      ageRange: "Mature giant (~4.5ft long)",
      buildAndHeight:
        "Sturdy iridescent giant scarab with sweeping sculpted horns and folded photovoltaic-like wings",
      faceAndFeatures: "Curved emerald-gold horn crest, glossy dark eyes, delicate plumed antennae",
      hair: "Polished iridescent teal-and-copper carapace catching warm golden daylight",
      clothingStyle:
        "Woven hemp saddle-baskets brimming with fresh herbs, tools, and woven solar lanterns",
      distinctiveDetails:
        "Golden pollen dusting forelegs, delicate geometric etchings painted on shell by villagers",
    },
  ],
  noir_midcentury: [
    {
      name: "Dockyard Alley Mastiff",
      archetype: "Battle-Scarred Stray Watchdog",
      role: "supporting",
      ageRange: "Grizzled veteran (~3ft at shoulder)",
      buildAndHeight: "Stocky thick-necked street mastiff with heavy paws and low watchful stance",
      faceAndFeatures:
        "Weathered wrinkled snout, one cloudy blind eye, notched ear, stoic loyal gaze",
      hair: "Rain-soaked brindle charcoal coat speckled with grey around the muzzle",
      clothingStyle: "Cracked brown leather collar with a tarnished brass 1947 harbor license tag",
      distinctiveDetails: "Wet city rain dripping from jowls, old scar across left shoulder",
    },
    {
      name: "Smog-Born Roof Gargoyle",
      archetype: "Art-Deco Urban Myth",
      role: "foil",
      ageRange: "Awakened 1930s stonework (~6.5ft tall)",
      buildAndHeight:
        "Sleek angular Art-Deco sculpted panther-winged sentinel with sharp geometric musculature",
      faceAndFeatures:
        "Chiseled stern limestone visage, glowing amber neon-reflected eyes, sharp brow",
      hair: "Rain-slicked dark soot-stained granite etched with Art-Deco chevron wings",
      clothingStyle:
        "Natural carved stone plumage with a tattered scrap of noir trench-coat snagged on one claw",
      distinctiveDetails:
        "Water streaming off wing ridges, faint cigarette-smoke haze swirling around ankles",
    },
    {
      name: "Speakeasy Raven Familiar",
      archetype: "Ominous Back-Alley Informant",
      role: "supporting",
      ageRange: "Unnaturally old (~2.5ft perched)",
      buildAndHeight: "Oversized glossy black raven with sharp regal posture and uncanny stillness",
      faceAndFeatures:
        "Piercing pale-silver eyes, heavy curved ebony beak, ruffled throat feathers",
      hair: "Rain-beaded iridescent oil-slick black plumage shimmering purple and green",
      clothingStyle: "Tiny tarnished silver key tied to one ankle with red butcher's twine",
      distinctiveDetails:
        "Single stark white feather in left wing, crisp shadows cast on wet concrete",
    },
  ],
  historical: [
    {
      name: "Highland Dire Wolf",
      archetype: "Untamed Frontier Predator",
      role: "foil",
      ageRange: "Prime pack leader (~4ft at shoulder)",
      buildAndHeight:
        "Massive broad-chested northern wolf with heavy ruff, powerful haunches, and commanding stance",
      faceAndFeatures: "Piercing pale-gold eyes, scarred muzzle, intense unblinking gaze",
      hair: "Thick layered silver-grey and black winter pelt dusted with highland frost",
      clothingStyle:
        "Natural wild fur coat with a snapped antique iron arrow-shaft scar across left flank",
      distinctiveDetails: "Mist curling from breath, mud-caked paws, nicked right ear",
    },
    {
      name: "Armored War-Stallion",
      archetype: "Battle-Hardened Charger",
      role: "supporting",
      ageRange: "Veteran destrier (17 hands tall)",
      buildAndHeight:
        "Towering heavily muscled black warhorse with arched neck and iron-shod hooves",
      faceAndFeatures:
        "Fiery dark eyes visible through hinged steel chanfron, flared nostrils, braided mane",
      hair: "Glossy coal-black coat with white blaze and braided war-ribbons",
      clothingStyle:
        "Hammered steel barding plates, crimson wool caparison with faded embroidered heraldry, leather reins",
      distinctiveDetails: "Sword-nicked forehead armor plate, mud-splattered fetlocks",
    },
    {
      name: "Sacred Temple Tiger",
      archetype: "Ancient Jungle Guardian",
      role: "mentor",
      ageRange: "Elder monarch (~4ft at shoulder)",
      buildAndHeight:
        "Enormous powerfully built Bengal tiger with sweeping shoulders and silent predatory grace",
      faceAndFeatures:
        "Deep amber eyes, broad noble head, ancient healed claw-scars across nose bridge",
      hair: "Rich burnt-ochre and ivory coat with bold ink-black stripes",
      clothingStyle:
        "Natural wild coat adorned with a faded ceremonial saffron-and-gold woven neck garland",
      distinctiveDetails:
        "Moss-dusted paws, calm regal bearing, faint incense ash clinging to ruff",
    },
  ],
  modern_contemporary: [
    {
      name: "Subway Tunnel Cryptid",
      archetype: "Urban Legend Anomaly",
      role: "antagonist",
      ageRange: "Unknown (~7ft tall hunched)",
      buildAndHeight:
        "Lanky nocturnal pale-skinned subterranean creature with long grasping fingers and agile crouched build",
      faceAndFeatures:
        "Oversized reflective nocturnal eyes like camera lenses in the dark, sharp sensory ears",
      hair: "Smooth damp charcoal-grey hide mottled with pale concrete-dust markings",
      clothingStyle:
        "Tangled yellow reflective caution tape and frayed copper transit wires caught around shoulders",
      distinctiveDetails:
        "Faint fluorescent subway-light reflection in eyes, damp grime along elongated limbs",
    },
    {
      name: "Alleyway Scarred Wolfhound",
      archetype: "Streetwise Stray Companion",
      role: "supporting",
      ageRange: "6 years old (~3ft at shoulder)",
      buildAndHeight: "Tall scrappy wiry wolfhound mix with alert posture and lean athletic frame",
      faceAndFeatures:
        "Soulful warm brown eyes, shaggy bearded muzzle, one floppy ear and one upright",
      hair: "Tangled salt-and-pepper wiry coat damp from city drizzle",
      clothingStyle:
        "Faded red nylon bandana knotted loosely around neck, worn leather collar with jingling tag",
      distinctiveDetails: "White paw markings, slight limp-favored posture, loyal watchful gaze",
    },
    {
      name: "Bridge-Tower Moth Entity",
      archetype: "Night-Shift Folklore Omen",
      role: "foil",
      ageRange: "Unexplained sighting (~6.5ft tall)",
      buildAndHeight:
        "Broad-winged upright dark silhouette with sweeping feathered moth wings folded like a trenchcoat",
      faceAndFeatures:
        "Twin glowing crimson eyes set into a shadowy feathered head with subtle feathered antennae",
      hair: "Dense charcoal-brown velvety fur and dusty patterned nocturnal wings",
      clothingStyle: "Pure natural cryptid anatomy blending into city steel and fog",
      distinctiveDetails:
        "Faint static halo around wingtips, damp city mist clinging to dark feathers",
    },
  ],
  custom: [
    {
      name: "Cinder-Mane Rift Stalker",
      archetype: "Otherworldly Hunter",
      role: "foil",
      ageRange: "Prime adult (~5ft at shoulder)",
      buildAndHeight:
        "Lithe predatory feline-drake hybrid with sleek muscular limbs and long bladed tail",
      faceAndFeatures: "Angular horned skull, piercing luminescent gold eyes, sharp alert ears",
      hair: "Smoky obsidian fur transitioning into metallic bronze scale-plates along shoulders",
      clothingStyle:
        "Natural armored crest and a weathered leather scout-strap with an ancient brass charm",
      distinctiveDetails:
        "Faint ember glow along spine ridges, scarred foreleg, poised hunter stance",
    },
    {
      name: "Relic Stone Automaton",
      archetype: "Ancient Constructed Guardian",
      role: "mentor",
      ageRange: "Timeless relic (~7.5ft tall)",
      buildAndHeight:
        "Tall sculpted humanoid construct of dark weathered stone inlaid with warm brass joints",
      faceAndFeatures: "Minimal serene carved mask with twin soft cyan optical lenses",
      hair: "Moss-touched dark slate armor plates with fine geometric engravings",
      clothingStyle:
        "Weathered woven traveler mantle draped asymmetrically over one stone shoulder",
      distinctiveDetails:
        "Glowing rune seam down sternum, worn chisel marks and centuries of patina",
    },
    {
      name: "Gale-Winged Sky Lynx",
      archetype: "Agile Winged Companion",
      role: "supporting",
      ageRange: "Young adult (~3.5ft tall)",
      buildAndHeight:
        "Compact winged mountain lynx with tufted ears, feathered pinions, and agile paws",
      faceAndFeatures: "Bright ice-blue eyes, sharp intelligent expression, subtle facial markings",
      hair: "Silver-white spotted coat blending into slate-blue flight feathers",
      clothingStyle: "Lightweight leather courier harness with small brass buckles across chest",
      distinctiveDetails: "Wind-ruffled ear tufts, crisp feather detail, poised alert balance",
    },
  ],
};

const ROLES: readonly CharacterRole[] = [
  "protagonist",
  "deuteragonist",
  "mentor",
  "foil",
  "antagonist",
  "supporting",
];

const INSTINCTS: readonly Exclude<EnneagramInstinct, "">[] = ["sp", "so", "sx"];

function getWorldCreatures(world?: StoryWorld | null): readonly CreatureBlueprint[] {
  const presetKey: WorldSettingPreset = world?.settingPreset ?? "custom";
  return WORLD_CREATURES[presetKey] ?? WORLD_CREATURES.custom;
}

export function generateRandomLookSpec(
  currentSpec: CharacterLookSpec,
  gender: string,
  world?: StoryWorld | null,
  ageGroup: RandomAgeGroup = "adult",
  forceDarkStudio = false,
): CharacterLookSpec {
  const preset = WORLD_PRESETS[world?.settingPreset ?? "custom"] ?? WORLD_PRESETS.custom;
  const backgroundMode = forceDarkStudio
    ? "no_background"
    : (currentSpec.backgroundMode ?? "no_background");
  const cameraView = forceDarkStudio
    ? "three_quarter_turn"
    : (currentSpec.cameraView ?? "three_quarter_turn");
  const lightingMood = backgroundMode === "world_scene" ? pick(preset.curatedLighting) : "";

  if (isCreatureGender(gender)) {
    const creatures = getWorldCreatures(world);
    const chosen = pickDifferent(creatures, (c) => c.buildAndHeight === currentSpec.buildAndHeight);
    const adapted = adaptCreatureForAge(chosen, ageGroup);
    return {
      ...currentSpec,
      backgroundMode,
      cameraView,
      ageRange: adapted.ageRange,
      buildAndHeight: adapted.buildAndHeight,
      faceAndFeatures: chosen.faceAndFeatures,
      hair: chosen.hair,
      clothingStyle: chosen.clothingStyle,
      distinctiveDetails: adapted.distinctiveDetails,
      lightingMood,
      extraPrompt: "",
      worldConflictOverride: "",
    };
  }

  const gKey: HumanGenderBucket =
    gender.toLowerCase() === "female"
      ? "Female"
      : gender.toLowerCase() === "male"
        ? "Male"
        : "Neutral";

  const customFashionWardrobe = (world?.fashionCuratedWardrobe ?? [])
    .map((item) => item.trim())
    .filter(Boolean);
  const customFashionProps = (world?.fashionCuratedProps ?? [])
    .map((item) => item.trim())
    .filter(Boolean);
  const hasCustomFashion = customFashionWardrobe.length > 0;
  const wardrobePool = hasCustomFashion ? customFashionWardrobe : preset.curatedWardrobe;
  const propsPool = customFashionProps.length > 0 ? customFashionProps : preset.curatedProps;

  const baseWardrobe = pick(wardrobePool);
  const clothingStyle =
    ageGroup === "child"
      ? `Child-sized ${hasCustomFashion ? "tailored" : "practical"} ${baseWardrobe.charAt(0).toLowerCase()}${baseWardrobe.slice(1)}`
      : ageGroup === "elder"
        ? `${hasCustomFashion ? "Distinguished, seasoned" : "Well-worn, mended"} ${baseWardrobe.charAt(0).toLowerCase()}${baseWardrobe.slice(1)}`
        : baseWardrobe;

  return {
    ...currentSpec,
    backgroundMode,
    cameraView,
    ageRange: pick(AGE_RANGES_BY_GROUP[ageGroup]),
    buildAndHeight: pick(BUILDS_BY_AGE_AND_GENDER[ageGroup][gKey]),
    faceAndFeatures: pick(FACES_BY_AGE_AND_GENDER[ageGroup][gKey]),
    hair: pick(HAIR_BY_AGE_AND_GENDER[ageGroup][gKey]),
    clothingStyle,
    distinctiveDetails: pick(propsPool),
    lightingMood,
    extraPrompt: "",
    worldConflictOverride: "",
  };
}

export function generateRandomCharacterPatch(
  current: CharacterProfile,
  world?: StoryWorld | null,
  target?: RandomRollTarget,
  ageGroup: RandomAgeGroup = "adult",
): Partial<CharacterProfile> {
  const preset = WORLD_PRESETS[world?.settingPreset ?? "custom"] ?? WORLD_PRESETS.custom;
  const forceDarkStudio = (current.lookVersions?.length ?? 0) === 0;
  const resolvedTarget: RandomRollTarget =
    target ??
    (isCreatureGender(current.gender)
      ? "creature"
      : (current.gender ?? "").trim().toLowerCase() === "male"
        ? "male"
        : "female");

  const enneaNum = pick(ENNEAGRAM_NUMBERS);
  const enneaDef: EnneagramTypeDefinition = ENNEAGRAM_TYPES[enneaNum];
  const wing = pick(enneaDef.wings).wing;
  const instinct = pick(INSTINCTS);
  const enneagram: CharacterEnneagram = {
    type: enneaNum,
    wing,
    instinct,
    customNotes: "",
  };
  const color = pick(CHARACTER_COLORS).hex;

  if (resolvedTarget === "creature") {
    const creatures = getWorldCreatures(world);
    const chosen = pickDifferent(creatures, (c) => c.name === current.name);
    const adapted = adaptCreatureForAge(chosen, ageGroup);
    const backgroundMode = forceDarkStudio
      ? "no_background"
      : (current.lookSpec.backgroundMode ?? "no_background");
    const cameraView = forceDarkStudio
      ? "three_quarter_turn"
      : (current.lookSpec.cameraView ?? "three_quarter_turn");
    const lookSpec: CharacterLookSpec = {
      ...current.lookSpec,
      backgroundMode,
      cameraView,
      ageRange: adapted.ageRange,
      buildAndHeight: adapted.buildAndHeight,
      faceAndFeatures: chosen.faceAndFeatures,
      hair: chosen.hair,
      clothingStyle: chosen.clothingStyle,
      distinctiveDetails: adapted.distinctiveDetails,
      lightingMood: backgroundMode === "world_scene" ? pick(preset.curatedLighting) : "",
      extraPrompt: "",
      worldConflictOverride: "",
    };

    return {
      name: chosen.name,
      gender: "Creature",
      role: chosen.role,
      archetype: chosen.archetype,
      color,
      enneagram,
      lookSpec,
      traits: [...enneaDef.suggestedTraits],
      coreDesire: enneaDef.coreMotivation,
      deepFear: enneaDef.coreFear,
    };
  }

  const genderLabel: HumanGenderBucket = resolvedTarget === "male" ? "Male" : "Female";
  const firstName = pickDifferent(FIRST_NAMES_BY_GENDER[genderLabel], (n) =>
    current.name.startsWith(n),
  );
  const surname = pick(SURNAMES);
  const archetype = pick(ARCHETYPE_PRESETS);
  const role = ageGroup === "elder" && Math.random() < 0.45 ? "mentor" : pick(ROLES);
  const lookSpec = generateRandomLookSpec(
    current.lookSpec,
    genderLabel,
    world,
    ageGroup,
    forceDarkStudio,
  );

  return {
    name: `${firstName} ${surname}`,
    gender: genderLabel,
    role,
    archetype,
    color,
    enneagram,
    lookSpec,
    traits: [...enneaDef.suggestedTraits],
    coreDesire: enneaDef.coreMotivation,
    deepFear: enneaDef.coreFear,
  };
}
