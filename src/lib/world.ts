import type {
  CharacterLookSpec,
  LookArtStyle,
  StoryWorld,
  WorldSettingPreset,
  WorldTechLevel,
} from "@/types/story";

export interface WorldPresetDefinition {
  id: WorldSettingPreset;
  label: string;
  shortLabel: string;
  tagline: string;
  accent: string;
  defaultPlanet: string;
  defaultEra: string;
  defaultTech: WorldTechLevel;
  defaultAtmosphere: string;
  defaultSociety: string;
  recommendedArtStyle: LookArtStyle;
  curatedWardrobe: string[];
  curatedProps: string[];
  curatedLighting: string[];
  curatedVisualHints: string[];
  conflictRules: Array<{
    id: string;
    label: string;
    patterns: RegExp[];
    reason: string;
    suggestion: string;
    quickReplacement?: string;
  }>;
}

export const WORLD_TECH_LABELS: Record<WorldTechLevel, string> = {
  "": "Unspecified",
  stone_ancient: "Ancient / Bronze & Iron",
  mythic_antiquity: "Mythic Antiquity / Gods & Legends",
  medieval_preindustrial: "Medieval / Western Feudal",
  east_asian_imperial: "East Asian Imperial / Feudal (Dynastic, Edo, Silk & Steel)",
  wuxia_martial: "Wuxia / Martial Arts, Sects & Qi",
  xianxia_mythic: "Xianxia / Eastern Mythic & Spirit Cultivation",
  age_of_sail_gunpowder: "Age of Sail / Black-Powder & Flintlock (1600s–1700s)",
  industrial_clockwork: "Industrial / Gaslamp & Clockwork",
  modern: "Contemporary / Modern",
  scavenged_salvage: "Scavenged / Post-Collapse Salvage",
  near_future_cyber: "Near-Future / Cybernetic",
  interstellar_ftl: "Interstellar / Deep Space",
  magic_arcane: "High Arcane / Western Magic-Driven",
  elemental_spiritual: "Elemental / Animist & Spirit-Bound",
  magitech_hybrid: "Magitech / Arcane-Industrial Hybrid",
  biotech_organic: "Biotech / Living Organic Technology",
};

export const WORLD_PRESETS: Record<WorldSettingPreset, WorldPresetDefinition> = {
  post_apocalyptic: {
    id: "post_apocalyptic",
    label: "Post-Apocalyptic",
    shortLabel: "Post-Apoc",
    tagline: "Ruined civilization, scarce resources, weathered survival",
    accent: "#FB923C",
    defaultPlanet: "Earth (Post-Collapse)",
    defaultEra: "Decades after the Collapse",
    defaultTech: "scavenged_salvage",
    defaultAtmosphere: "Dust-choked horizons, overgrown highways, rust, harsh sun",
    defaultSociety: "Barter enclaves, scavenger crews, fiercely guarded water and shelter",
    recommendedArtStyle: "cinematic_portrait",
    curatedWardrobe: [
      "Patched leather duster over faded thermal layers",
      "Scavenged canvas utility vest with mismatched buckles",
      "Sun-bleached linen dust wraps & reinforced work boots",
      "Oil-stained mechanic coveralls tied at the waist",
      "Road-scrap shoulder guard over worn denim jacket",
      "Tattered hooded poncho with makeshift waterproof seams",
    ],
    curatedProps: [
      "Cracked respirator mask slung around neck",
      "Scratched aviator goggles & brass compass",
      "Dented metal canteen with scratched tally marks",
      "Wrapped knuckles & jury-rigged multitool belt",
      "Repurposed canvas courier pack with rope coils",
      "Faded pre-collapse locket or cracked wristwatch",
    ],
    curatedLighting: [
      "Hazy amber dust-storm afternoon light",
      "Warm flickering barrel-fire dusk against ruined concrete",
      "Harsh bleached desert sun with deep gritty shadows",
      "Overcast ash-grey sky in a flooded overpass",
    ],
    curatedVisualHints: [
      "Weathered skin, sun lines, dust in clothing folds",
      "Visible repairs, stitching, tape, or sun-faded fabric",
    ],
    conflictRules: [
      {
        id: "postapoc-business",
        label: "Crisp business / luxury formal wear",
        patterns: [
          /\bbusiness\s*(class|casual|suit|attire|wear)\b/i,
          /\b(sharp[- ]?dressed|tailored|bespoke|three[- ]?piece)\s*(suit|blazer|tuxedo|attire)\b/i,
          /\b(tuxedo|ballgown|evening gown|designer heels|silk tie|press(ed)?\s*shirt|cufflinks|luxury\s*suit)\b/i,
          /\bcorporate\s*(suit|attire|wear)\b/i,
        ],
        reason:
          "Pristine business or luxury formal attire clashes with a scavenged post-apocalyptic world unless the character belongs to an insulated bunker elite or wears it damaged/ironically.",
        suggestion:
          "Swap for weathered survival layers, or add an intentional contrast note (e.g. 'untouched vault aristocrat' or 'frayed pre-collapse suit worn over boots').",
        quickReplacement:
          "Patched leather duster over worn thermal layers and scavenged canvas utility vest",
      },
      {
        id: "postapoc-clean-futuristic",
        label: "Pristine high-tech / holographic gear",
        patterns: [
          /\b(holographic|sleek\s*chrome|pristine\s*spacesuit|nano[- ]?suit|luxury\s*smartwatch)\b/i,
        ],
        reason:
          "Clean, mass-manufactured futuristic tech conflicts with post-collapse scarcity and salvage aesthetics.",
        suggestion:
          "Describe it as cracked, jury-rigged pre-collapse salvage with exposed wiring and scuffs.",
      },
    ],
  },
  cyberpunk: {
    id: "cyberpunk",
    label: "Cyberpunk / Near-Future",
    shortLabel: "Cyberpunk",
    tagline: "High-tech megacities, neon rain, corporate stratification",
    accent: "#38BDF8",
    defaultPlanet: "Earth — Megacity Sprawl",
    defaultEra: "Late 21st Century",
    defaultTech: "near_future_cyber",
    defaultAtmosphere: "Neon-lit rain, towering arcologies, steam vents, chrome & concrete",
    defaultSociety: "Megacorporations above, street runners, fixers, and augmented crews below",
    recommendedArtStyle: "cinematic_portrait",
    curatedWardrobe: [
      "Matte-black techwear rain shell with high structured collar",
      "Sharp minimalist corporate neo-blazer with metallic seams",
      "Weathered synthetic-leather runner jacket with subtle holo-piping",
      "Layered urban tactical streetwear & waterproof cargo harness",
      "Translucent vinyl trench over dark knit turtleneck",
    ],
    curatedProps: [
      "Subtle neural interface port behind the ear",
      "Tint-shifting AR visor glasses",
      "Encrypted data-slate & micro-cable wrist spool",
      "Brushed-titanium prosthetic fingers",
      "Rain-beaded transit pass & burner comm",
    ],
    curatedLighting: [
      "Wet cyan and magenta neon reflections on dark alley pavement",
      "Cold sterile white skylight inside a corporate sky-lobby",
      "Sodium streetlamp haze cutting through midnight drizzle",
    ],
    curatedVisualHints: [
      "Rain sheen on fabric, crisp synthetic textures, glowing ambient bounce light",
    ],
    conflictRules: [
      {
        id: "cyberpunk-medieval",
        label: "Medieval armor / archaic fantasy gear",
        patterns: [
          /\b(chainmail|plate\s*armor|knight('s)?\s*armor|wizard\s*robe|medieval\s*tunic|broad\s*sword|quiver\s*of\s*arrows)\b/i,
        ],
        reason:
          "Medieval armor or archaic robes clash with a near-future cyberpunk megacity unless worn as theatrical street-gang iconography.",
        suggestion:
          "Adapt into carbon-weave urban armor, techwear cloak, or add a note explaining why they wear archaic gear.",
        quickReplacement:
          "Matte-black techwear rain shell with high structured collar and subtle reflective seams",
      },
    ],
  },
  high_fantasy: {
    id: "high_fantasy",
    label: "High Fantasy",
    shortLabel: "Fantasy",
    tagline: "Ancient realms, craft guilds, kingdoms, and living magic",
    accent: "#A78BFA",
    defaultPlanet: "Fictional Fantasy Realm",
    defaultEra: "Age of Kingdoms / Arcane Era",
    defaultTech: "magic_arcane",
    defaultAtmosphere: "Mist-veiled highlands, lantern-lit stone cities, ancient forests",
    defaultSociety: "Noble houses, wandering guilds, oath-bound orders, and arcane scholars",
    recommendedArtStyle: "painterly_concept",
    curatedWardrobe: [
      "Travel-worn hooded wool cloak clasped with a bronze brooch",
      "Embroidered linen tunic beneath a laced leather jerkin",
      "Structured noble doublet with silver thread & high cuffs",
      "Riveted brigandine armor over quilted gambeson",
      "Layered scholar's robes with ink-stained sleeves and belt pouches",
      "Dyed silk sash and flowing desert nomad wraps",
    ],
    curatedProps: [
      "Carved bone or runed silver signet ring",
      "Wax-sealed leather scroll tube & herb pouch",
      "Weathered oak staff or ornate hilt at the hip",
      "Brass astrolabe amulet & braided leather cords",
      "Small glass phial glowing faintly with alchemical salt",
    ],
    curatedLighting: [
      "Warm hearthfire & candlelit tavern chiaroscuro",
      "Golden hour light filtering through ancient forest canopy",
      "Cool silver moonlight over misty stone battlements",
    ],
    curatedVisualHints: [
      "Natural woven fabrics (wool, linen, hand-tooled leather), handmade metalwork",
    ],
    conflictRules: [
      {
        id: "fantasy-modern-business",
        label: "Modern corporate / contemporary clothing",
        patterns: [
          /\b(business\s*(class|suit|attire)|three[- ]?piece\s*suit|necktie|blazer|tuxedo|hoodie|jeans|sneakers|t-shirt|tracksuit|windbreaker|puffer\s*jacket)\b/i,
        ],
        reason:
          "Modern mass-manufactured garments (business suits, hoodies, jeans, sneakers) break immersion in a High Fantasy world.",
        suggestion:
          "Switch to tailored doublets, wool cloaks, embroidered tunics, or guild robes—or note if this is an isekai/portal-fantasy fish-out-of-water.",
        quickReplacement:
          "Travel-worn hooded wool cloak over an embroidered linen tunic and laced leather jerkin",
      },
      {
        id: "fantasy-modern-tech",
        label: "Modern electronics / firearms",
        patterns: [
          /\b(smartphone|iphone|laptop|earbuds|headphones|smartwatch|sunglasses|neon\s*sign|tactical\s*rifle)\b/i,
        ],
        reason:
          "Modern digital devices or contemporary sunglasses clash with pre-industrial fantasy worldbuilding.",
        suggestion:
          "Replace with an arcane focus, crystal lens, wax-sealed ledger, or runed trinket.",
      },
    ],
  },
  steampunk_victorian: {
    id: "steampunk_victorian",
    label: "Victorian / Gaslamp & Clockwork",
    shortLabel: "Gaslamp",
    tagline: "Brass precision, foggy harbors, archives, steam & intrigue",
    accent: "#FBBF24",
    defaultPlanet: "Earth (Alternate 19th Century)",
    defaultEra: "Late 1800s / Gaslamp Era",
    defaultTech: "industrial_clockwork",
    defaultAtmosphere: "Coal-smoke fog, gaslit cobblestones, brass instruments, salt spray",
    defaultSociety: "Guild charters, industrial magnates, archivists, dockworkers, and inventors",
    recommendedArtStyle: "painterly_concept",
    curatedWardrobe: [
      "Tailored navy wool greatcoat with brass buttons & high collar",
      "Charcoal velvet waistcoat, cravat, and structured frock coat",
      "Salt-stained oilskin harbor coat over coarse knit sweater",
      "High-collared linen blouse, leather surveyor harness & tweed skirt",
      "Soot-smudged leather mechanic apron over rolled shirtsleeves",
    ],
    curatedProps: [
      "Brass vernier caliper or folding pocket compass",
      "Wire-rimmed reading spectacles & gold pocket-watch chain",
      "Leather-bound field ledger & ink-stained fingers",
      "Brass-framed magnifying monocle or clockwork key",
      "Wax-stamped Guild seal ring",
    ],
    curatedLighting: [
      "Warm amber gaslamp glow cutting through blue harbor fog",
      "Rain-streaked skylight over a brass-and-mahogany archive",
      "Flickering furnace glow inside a steam workshop",
    ],
    curatedVisualHints: [
      "Heavy wool, brass hardware, starched collars, tactile hand-crafted patina",
    ],
    conflictRules: [
      {
        id: "steampunk-modern-casual",
        label: "21st-century streetwear / digital tech",
        patterns: [
          /\b(hoodie|sneakers|baseball\s*cap|yoga\s*pants|smartphone|earbuds|smartwatch|hologram|cybernetic\s*implant)\b/i,
        ],
        reason:
          "Modern athletic streetwear or digital gadgets clash with a 19th-century gaslamp/clockwork world.",
        suggestion:
          "Swap for wool coats, waistcoats, leather workwear, brass optics, or clockwork tools.",
        quickReplacement:
          "Tailored wool greatcoat with brass buttons over a structured linen shirt and leather satchel",
      },
    ],
  },
  space_opera: {
    id: "space_opera",
    label: "Space Opera / Off-World",
    shortLabel: "Space Opera",
    tagline: "Frontier moons, orbital stations, starship crews & alien skies",
    accent: "#2DD4BF",
    defaultPlanet: "Off-World Colony / Orbital Station",
    defaultEra: "Far Future / Interstellar Era",
    defaultTech: "interstellar_ftl",
    defaultAtmosphere: "Pressurized bulkheads, binary sunsets, sterile starports, frontier dust",
    defaultSociety: "Starship guilds, planetary coalitions, smugglers, and deep-space explorers",
    recommendedArtStyle: "cinematic_portrait",
    curatedWardrobe: [
      "Weathered flight suit with magnetic seal collar and mission patches",
      "Asymmetric diplomatic tunic in deep indigo with metallic trim",
      "Modular EVA undersuit beneath a worn frontier canvas jacket",
      "Minimalist starship officer's coat with rank piping",
      "Insulated vacuum-rated cargo vest over ribbed spacer knit",
    ],
    curatedProps: [
      "Mag-lock wrist telemetry band & cracked helmet visor",
      "Engraved star-chart data chip on a braided cord",
      "Zero-G utility tether clipped to hip",
      "Bioluminescent alien specimen vial",
      "Holographic clearance badge",
    ],
    curatedLighting: [
      "Cool starship cockpit instrument glow against deep space darkness",
      "Twin-sun crimson horizon on a terraformed frontier moon",
      "Warm amber airlock warning lights across brushed titanium",
    ],
    curatedVisualHints: ["Functional seams, magnetic clasps, subtle wear from long voyages"],
    conflictRules: [
      {
        id: "space-archaic",
        label: "Pure medieval / rustic peasant attire",
        patterns: [
          /\b(medieval\s*peasant|chainmail\s*hauberk|victorian\s*hoop\s*skirt|powdered\s*wig)\b/i,
        ],
        reason:
          "Strictly historical earthwear may feel out of place aboard starships unless belonging to an isolated colony culture.",
        suggestion:
          "Blend traditional silhouettes with spacer fabrics, seal collars, or note the colony's heritage.",
      },
    ],
  },
  modern_contemporary: {
    id: "modern_contemporary",
    label: "Modern Contemporary",
    shortLabel: "Modern",
    tagline: "Present-day cities, towns, offices, and grounded realism",
    accent: "#818CF8",
    defaultPlanet: "Earth",
    defaultEra: "Present Day",
    defaultTech: "modern",
    defaultAtmosphere: "City storefronts, rainy cafés, suburban dusk, sunlit apartments",
    defaultSociety: "Everyday contemporary institutions, workplaces, families, and subcultures",
    recommendedArtStyle: "cinematic_portrait",
    curatedWardrobe: [
      "Sharp tailored charcoal blazer over crisp minimalist tee",
      "Relaxed olive utility jacket, worn denim & leather boots",
      "Oversized knit cardigan over soft linen shirt",
      "Structured wool trench coat with cashmere scarf",
      "Well-loved flannel overshirt and vintage canvas sneakers",
    ],
    curatedProps: [
      "Battered moleskine notebook & fountain pen",
      "Minimalist silver watch & tortoiseshell glasses",
      "Canvas tote stuffed with folders & coffee cup",
      "Worn messenger bag & enamel lapel pin",
    ],
    curatedLighting: [
      "Soft overcast window light in a quiet coffee shop",
      "Warm late-afternoon golden hour along a brick street",
      "Cool subway fluorescent glow at dusk",
    ],
    curatedVisualHints: ["Natural contemporary fabrics, authentic everyday wear and posture"],
    conflictRules: [
      {
        id: "modern-fantasy-armor",
        label: "Medieval armor / sci-fi spacesuit",
        patterns: [
          /\b(plate\s*armor|chainmail|wizard\s*staff|laser\s*rifle|space\s*helmet|cybernetic\s*jaw)\b/i,
        ],
        reason:
          "Fantasy armor or sci-fi hardware breaks grounded modern realism unless it's a costume or prop.",
        suggestion:
          "Swap for contemporary wardrobe & everyday props, or clarify that it's a stage/cosplay element.",
      },
    ],
  },
  historical: {
    id: "historical",
    label: "Historical Period",
    shortLabel: "Historical",
    tagline: "Period-authentic dress, real-world eras, grounded history",
    accent: "#EAB308",
    defaultPlanet: "Earth",
    defaultEra: "Specify century / decade (e.g. 1920s, 1780s, Ancient Rome)",
    defaultTech: "medieval_preindustrial",
    defaultAtmosphere: "Candlelit parlors, timber ports, sun-baked stone courtyards",
    defaultSociety: "Strict social rank, guild traditions, local honor codes, letters & rumor",
    recommendedArtStyle: "illustrated_novel",
    curatedWardrobe: [
      "Hand-woven wool cloak over natural undyed linen shirt",
      "Tailored period coat with bone buttons & woolen trousers",
      "Layered cotton bodice, woven shawl, and practical apron",
      "Embroidered silk tunic with woven belt & leather sandals",
    ],
    curatedProps: [
      "Wax-sealed parchment letters & iron key ring",
      "Carved wooden rosary, signet, or family heirloom brooch",
      "Woven basket or hand-stitched leather satchel",
    ],
    curatedLighting: [
      "Soft north-facing painter's window daylight (Vermeer style)",
      "Warm beeswax candlelight with deep Rembrandt shadows",
      "Pale winter morning mist across stone architecture",
    ],
    curatedVisualHints: ["Authentic natural fibers, no zippers or synthetic sheen"],
    conflictRules: [
      {
        id: "historical-modern",
        label: "Anachronistic modern clothing or tech",
        patterns: [
          /\b(business\s*class\s*attire|hoodie|sneakers|zipper|nylon|velcro|smartphone|laptop|smartwatch|neon|sunglasses|baseball\s*cap|t-shirt)\b/i,
        ],
        reason:
          "Modern clothing, synthetic materials, or electronics are anachronistic in a historical period setting.",
        suggestion:
          "Use period-appropriate natural fabrics (wool, linen, silk, leather) and era-authentic accessories.",
        quickReplacement: "Hand-woven wool coat over natural linen shirt with bone buttons",
      },
    ],
  },
  noir_midcentury: {
    id: "noir_midcentury",
    label: "Noir / Mid-Century",
    shortLabel: "Noir",
    tagline: "1940s–1950s rain-slick streets, Venetian blinds & moral shadows",
    accent: "#94A3B8",
    defaultPlanet: "Earth",
    defaultEra: "1940s–1950s",
    defaultTech: "modern",
    defaultAtmosphere: "Wet asphalt, cigarette smoke, neon diner glow, Venetian blind shadows",
    defaultSociety: "Corrupt precincts, jazz clubs, smoky newsrooms, and private detectives",
    recommendedArtStyle: "noir_charcoal",
    curatedWardrobe: [
      "Belted gabardine trench coat with upturned collar & felt fedora",
      "Double-breasted chalk-stripe wool suit & silk tie",
      "Structured 1940s tailored skirt suit with satin gloves",
      "Rolled-sleeve Oxford shirt, leather suspenders & worn vest",
    ],
    curatedProps: [
      "Engraved silver lighter & crumpled matchbook",
      "Press card tucked into hatband & pocket notepad",
      "Vintage leather briefcase & fountain pen",
    ],
    curatedLighting: [
      "High-contrast Venetian blind light bars across half the face",
      "Rainy streetlamp chiaroscuro reflecting off wet trench coat",
      "Smoky amber jazz-club rim light",
    ],
    curatedVisualHints: [
      "Sharp mid-century tailoring, heavy wool/gabardine drape, dramatic shadow",
    ],
    conflictRules: [
      {
        id: "noir-modern-tech",
        label: "Modern smartphones / sci-fi / fantasy gear",
        patterns: [
          /\b(smartphone|smartwatch|earbuds|hologram|cybernetic|hoodie|sneakers|plate\s*armor|wizard)\b/i,
        ],
        reason:
          "21st-century gadgets, modern athletic wear, or fantasy gear clash with classic 1940s–50s Noir.",
        suggestion:
          "Swap for mid-century tailoring, trench coats, pocket notebooks, or rotary/analog props.",
      },
    ],
  },
  solarpunk: {
    id: "solarpunk",
    label: "Solarpunk / Eco-Future",
    shortLabel: "Solarpunk",
    tagline: "Living architecture, sunlit glass, craft-tech & hopeful renewal",
    accent: "#34D399",
    defaultPlanet: "Earth (Restored Future)",
    defaultEra: "Mid-22nd Century",
    defaultTech: "near_future_cyber",
    defaultAtmosphere: "Vine-draped glass towers, rooftop orchards, warm sunlight, ceramic & brass",
    defaultSociety: "Cooperative guilds, community stewards, ecological engineers, artisans",
    recommendedArtStyle: "editorial_illustration",
    curatedWardrobe: [
      "Breathable botanical-dyed linen tunic with woven utility straps",
      "Lightweight solar-weave jacket in sage & ochre with ceramic clasps",
      "Patchwork artisan overalls with tool pockets and embroidered cuffs",
      "Flowing asymmetrical wrap coat in terracotta and cream",
    ],
    curatedProps: [
      "Compact botanical sensor wand & seed vials",
      "Hand-carved wooden solar tablet & woven satchel",
      "Brass-and-ceramic water tester clipped to belt",
    ],
    curatedLighting: [
      "Warm sunlit conservatory light through lush botanical glass",
      "Golden morning breeze on a terraced garden skybridge",
    ],
    curatedVisualHints: ["Warm earth & botanical palette, handcrafted organic-meets-clean-tech"],
    conflictRules: [
      {
        id: "solarpunk-grimdark",
        label: "Grimdark wasteland / dystopian corporate armor",
        patterns: [
          /\b(spiked\s*scrap\s*armor|blood[- ]?soaked\s*rags|gas\s*mask|toxic\s*sludge)\b/i,
        ],
        reason:
          "Bleak post-collapse wasteland armor clashes with Solarpunk's restorative, sunlit ecological world.",
        suggestion:
          "Shift toward woven craft-tech, botanical textiles, or explain they come from an unreclaimed border zone.",
      },
    ],
  },
  gothic_horror: {
    id: "gothic_horror",
    label: "Gothic Horror",
    shortLabel: "Gothic",
    tagline: "Crumbling estates, candlelight, dread & ancestral secrets",
    accent: "#FB7185",
    defaultPlanet: "Earth (Fog-Bound Province)",
    defaultEra: "19th Century or Timeless Gothic",
    defaultTech: "industrial_clockwork",
    defaultAtmosphere: "Storm-lashed cliffs, candlelit crypts, velvet decay, cold mist",
    defaultSociety:
      "Secretive estates, superstitious villages, occult scholars, and grieving heirs",
    recommendedArtStyle: "noir_charcoal",
    curatedWardrobe: [
      "High-collared black wool mourning coat with jet buttons",
      "Faded burgundy velvet waistcoat and ruffled linen cuffs",
      "Heavy hooded storm cape over dark lace-trimmed dress",
      "Weathered physician's coat with stained leather satchel",
    ],
    curatedProps: [
      "Tarnished silver candelabra or iron skeleton key",
      "Cracked mourning locket & leather-bound grimoire",
      "Glass storm lantern casting pale cold light",
    ],
    curatedLighting: [
      "Single flickering candle illuminating pale shadows in a dark hall",
      "Cold blue lightning flash through tall leaded-glass windows",
    ],
    curatedVisualHints: ["Muted ink, bone, and crimson tones; heavy antique fabrics; tense gaze"],
    conflictRules: [
      {
        id: "gothic-bright-modern",
        label: "Bright modern casual / corporate attire",
        patterns: [
          /\b(neon\s*hoodie|sneakers|business\s*class\s*attire|hawaiian\s*shirt|tracksuit|smartphone|smartwatch)\b/i,
        ],
        reason:
          "Bright modern casual or corporate wear breaks the moody antique atmosphere of Gothic Horror.",
        suggestion: "Try dark antique wool coats, mourning attire, or stormy period silhouettes.",
      },
    ],
  },
  east_asian_dynastic: {
    id: "east_asian_dynastic",
    label: "East Asian Imperial / Wuxia",
    shortLabel: "East Asian",
    tagline: "Dynastic courts, misty peaks, silk & steel, martial sects & spirits",
    accent: "#F43F5E",
    defaultPlanet: "Earth (Historical / Mythic East Asia)",
    defaultEra: "1700s — Late Imperial / Edo Era",
    defaultTech: "east_asian_imperial",
    defaultAtmosphere:
      "Misty karst mountain peaks, vermilion temple eaves, bamboo groves, lantern-lit river towns",
    defaultSociety:
      "Imperial court bureaucracy, wandering martial sects, river merchant guilds, ancestral shrine orders",
    recommendedArtStyle: "illustrated_novel",
    curatedWardrobe: [
      "Embroidered vermilion & indigo silk robes with layered sash",
      "Weathered traveler haori over dark martial tunic & cloth leg wraps",
      "Lacquered lamellar shoulder armor over pleated hakama & straw sandals",
      "Woven bamboo conical hat with rain-stained linen cloak",
      "Scholar's brocade robe with wide flowing sleeves and jade waist pendant",
      "Tattered mountain-sect martial robes tied with hemp cord",
    ],
    curatedProps: [
      "Tasseled jian straight-sword or curved dao in lacquered scabbard",
      "Carved jade clan pendant & folded iron war-fan",
      "Calligraphy paper spirit talismans tucked into sash",
      "Gourd flask slung from braided crimson cord",
      "Bamboo flute and weathered tea-house straw hat",
    ],
    curatedLighting: [
      "Misty mountain dawn breaking through drifting pine clouds",
      "Warm crimson paper-lantern glow in a rain-slick courtyard",
      "Golden autumn ginkgo light across temple steps",
      "Silvery moonlight over a quiet bamboo forest",
    ],
    curatedVisualHints: [
      "Flowing silk, lacquered wood, hammered bronze, natural ink & mineral pigment tones",
    ],
    conflictRules: [
      {
        id: "eastasian-modern",
        label: "Modern western streetwear / electronics",
        patterns: [
          /\b(sneakers|hoodie|jeans|t-shirt|smartphone|headphones|sunglasses|baseball\s*cap|business\s*suit|neon\s*jacket)\b/i,
        ],
        reason:
          "Modern western streetwear or electronics clash with an Imperial / Wuxia East Asian setting.",
        suggestion:
          "Swap for layered silk/linen robes, martial tunics, straw hats, or lacquered armor.",
        quickReplacement:
          "Weathered indigo martial tunic with layered silk sash, cloth leg wraps, and lacquered scabbard",
      },
    ],
  },
  custom: {
    id: "custom",
    label: "Custom World",
    shortLabel: "Custom",
    tagline: "Define your own planet, era, rules, and visual language",
    accent: "#A78BFA",
    defaultPlanet: "",
    defaultEra: "",
    defaultTech: "",
    defaultAtmosphere: "",
    defaultSociety: "",
    recommendedArtStyle: "cinematic_portrait",
    curatedWardrobe: [
      "Signature layered travel coat with practical pockets",
      "Structured ceremonial tunic reflecting local guild status",
      "Weathered workwear adapted to the local climate",
    ],
    curatedProps: [
      "Tool of their trade tucked at their belt",
      "Personal keepsake tied to their backstory",
    ],
    curatedLighting: [
      "Atmospheric golden-hour rim light",
      "Moody indoor lamplight with rich shadow contrast",
    ],
    curatedVisualHints: [],
    conflictRules: [],
  },
};

export const WORLD_PRESET_ORDER: WorldSettingPreset[] = [
  "post_apocalyptic",
  "high_fantasy",
  "east_asian_dynastic",
  "cyberpunk",
  "steampunk_victorian",
  "space_opera",
  "modern_contemporary",
  "historical",
  "noir_midcentury",
  "solarpunk",
  "gothic_horror",
  "custom",
];

export function createEmptyWorld(): StoryWorld {
  return {
    settingPreset: "custom",
    visualStyle: "cinematic_portrait",
    styleReferenceId: null,
    styleReferenceName: "",
    styleReferenceNotes: "",
    styleReferenceDataUrl: null,
    styleReferenceBlend: "override",
    castStyleAnchorCharacterId: null,
    castStyleAnchorVersionId: null,
    castStyleAnchorName: "",
    castStyleAnchorNotes: "",
    castStyleAnchorDataUrl: null,
    fashionReferenceName: "",
    fashionReferenceNotes: "",
    fashionReferenceDataUrl: null,
    fashionCuratedWardrobe: [],
    fashionCuratedProps: [],
    name: "",
    planetOrRealm: "",
    timePeriod: "",
    techLevel: "",
    climateAndAtmosphere: "",
    societyAndCulture: "",
    rulesAndConstraints: "",
    forbiddenElements: [],
    locations: [],
    updatedAt: new Date().toISOString(),
  };
}

export function isWorldConfigured(world?: StoryWorld | null): boolean {
  if (!world) return false;
  return Boolean(
    world.settingPreset !== "custom" ||
    world.styleReferenceDataUrl ||
    world.castStyleAnchorDataUrl ||
    world.fashionReferenceDataUrl ||
    Boolean(world.fashionReferenceNotes?.trim()) ||
    world.name.trim() ||
    world.planetOrRealm.trim() ||
    world.timePeriod.trim() ||
    world.climateAndAtmosphere.trim() ||
    world.societyAndCulture.trim() ||
    world.forbiddenElements.length > 0,
  );
}

export interface WorldLookConflict {
  id: string;
  fieldLabel: string;
  matchedText: string;
  title: string;
  reason: string;
  suggestion: string;
  quickReplacement?: string;
}

export function detectWorldLookConflicts(
  world: StoryWorld | undefined | null,
  spec: CharacterLookSpec,
): WorldLookConflict[] {
  if (!world || !isWorldConfigured(world)) return [];

  const fieldsToInspect: Array<{ label: string; value: string }> = [
    { label: "Wardrobe", value: spec.clothingStyle ?? "" },
    { label: "Details / Props", value: spec.distinctiveDetails ?? "" },
    { label: "Extra Direction", value: spec.extraPrompt ?? "" },
    { label: "Lighting & Atmosphere", value: spec.lightingMood ?? "" },
  ];

  const conflicts: WorldLookConflict[] = [];
  const seen = new Set<string>();
  const preset = WORLD_PRESETS[world.settingPreset];

  // 1. Preset-based consistency rules
  for (const rule of preset.conflictRules) {
    for (const field of fieldsToInspect) {
      if (!field.value.trim()) continue;
      for (const regex of rule.patterns) {
        const match = field.value.match(regex);
        if (match && !seen.has(rule.id)) {
          seen.add(rule.id);
          conflicts.push({
            id: rule.id,
            fieldLabel: field.label,
            matchedText: match[0],
            title: `${rule.label} in ${preset.label}`,
            reason: rule.reason,
            suggestion: rule.suggestion,
            quickReplacement: rule.quickReplacement,
          });
        }
      }
    }
  }

  // 2. Tech-level cross-check (even for Custom worlds!)
  if (world.techLevel === "stone_ancient" || world.techLevel === "medieval_preindustrial") {
    const techRegex =
      /\b(smartphone|laptop|neon|hologram|laser|business\s*suit|tuxedo|hoodie|sneakers)\b/i;
    for (const field of fieldsToInspect) {
      const match = field.value.match(techRegex);
      if (match && !seen.has("tech-preindustrial")) {
        seen.add("tech-preindustrial");
        conflicts.push({
          id: "tech-preindustrial",
          fieldLabel: field.label,
          matchedText: match[0],
          title: `Modern item in ${WORLD_TECH_LABELS[world.techLevel]} world`,
          reason: `"${match[0]}" clashes with your world's ${WORLD_TECH_LABELS[world.techLevel]} technology level.`,
          suggestion:
            "Replace with pre-industrial materials/items or mark as an intentional story exception.",
        });
      }
    }
  }

  // 3. Custom user-defined forbidden / "Does Not Exist Here" world terms
  for (const term of world.forbiddenElements ?? []) {
    const cleaned = term.trim();
    if (!cleaned) continue;
    const escaped = cleaned.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    for (const field of fieldsToInspect) {
      const match = field.value.match(regex);
      const id = `forbidden-${cleaned.toLowerCase()}`;
      if (match && !seen.has(id)) {
        seen.add(id);
        conflicts.push({
          id,
          fieldLabel: field.label,
          matchedText: match[0],
          title: `Marked as absent from this world`,
          reason: `Your World Designer lists "${cleaned}" as something that does not exist or is forbidden in ${world.name || "this world"}.`,
          suggestion:
            "Remove it from the character's look or add an intentional exception explaining how they possess it.",
        });
      }
    }
  }

  return conflicts;
}

export function formatWorldSummaryForPrompt(world?: StoryWorld | null): string {
  if (!world || !isWorldConfigured(world)) return "";
  const preset = WORLD_PRESETS[world.settingPreset];
  const parts = [
    world.settingPreset !== "custom" ? `Setting Archetype: ${preset.label}` : "",
    world.name ? `World / Location: ${world.name}` : "",
    world.planetOrRealm ? `Planet / Realm: ${world.planetOrRealm}` : "",
    world.timePeriod ? `Time Period / Era: ${world.timePeriod}` : "",
    world.techLevel ? `Technology / Magic Level: ${WORLD_TECH_LABELS[world.techLevel]}` : "",
    world.climateAndAtmosphere ? `Atmosphere & Environment: ${world.climateAndAtmosphere}` : "",
    world.societyAndCulture ? `Society & Culture: ${world.societyAndCulture}` : "",
    world.rulesAndConstraints ? `World Rules: ${world.rulesAndConstraints}` : "",
    world.forbiddenElements.length > 0
      ? `Elements that do NOT exist here: ${world.forbiddenElements.join(", ")}`
      : "",
  ].filter(Boolean);

  return parts.join("\n- ");
}
