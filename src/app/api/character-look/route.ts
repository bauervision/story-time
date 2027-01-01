import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractGeminiUsage, type ApiUsageEvent } from "@/lib/api-usage";
import { appendServerUsageEvent, computeKeyFingerprint } from "@/lib/api-usage-server";
import {
  buildCharacterLookPrompt,
  isAntagonistAlignedRole,
  LOOK_CAMERA_VIEW_META,
  LOOK_POSE_META,
} from "@/lib/enneagram";
import type {
  CharacterRole,
  EnneagramInstinct,
  EnneagramNumber,
  LookArtStyle,
  LookBackgroundMode,
  LookCameraView,
  LookFraming,
  LookPose,
  StoryWorld,
  WorldSettingPreset,
  WorldTechLevel,
} from "@/types/story";

const DEFAULT_IMAGE_MODEL = "gemini-2.5-flash-image";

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

const lookRequestSchema = z.object({
  storyTitle: z.string().min(1).max(200),
  storyGenre: z.string().max(120).optional().default(""),
  world: z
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
      visualStyle: z
        .enum([
          "cinematic_portrait",
          "toon_animated",
          "stylized_3d",
          "painterly_concept",
          "illustrated_novel",
          "noir_charcoal",
          "comic_graphic",
          "editorial_illustration",
        ])
        .optional()
        .default("cinematic_portrait"),
      name: z.string().max(200).default(""),
      planetOrRealm: z.string().max(200).default(""),
      timePeriod: z.string().max(200).default(""),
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
      climateAndAtmosphere: z.string().max(800).default(""),
      societyAndCulture: z.string().max(800).default(""),
      rulesAndConstraints: z.string().max(800).default(""),
      forbiddenElements: z.array(z.string().max(80)).max(30).default([]),
      fashionReferenceName: z.string().max(120).optional().default(""),
      fashionReferenceNotes: z.string().max(2000).optional().default(""),
    })
    .nullable()
    .optional(),
  character: z.object({
    name: z.string().min(1).max(120),
    role: z.enum(["protagonist", "antagonist", "deuteragonist", "mentor", "foil", "supporting"]),
    gender: z.string().max(80).optional().default(""),
    archetype: z.string().max(300).optional().default(""),
    enneagram: z
      .object({
        type: enneagramNumberSchema.nullable().default(null),
        wing: enneagramNumberSchema.nullable().default(null),
        instinct: z.enum(["sp", "so", "sx", ""]).default(""),
        customNotes: z.string().max(600).default(""),
      })
      .optional()
      .default({ type: null, wing: null, instinct: "", customNotes: "" }),
  }),
  spec: z.object({
    ageRange: z.string().max(120).default(""),
    buildAndHeight: z.string().max(240).default(""),
    faceAndFeatures: z.string().max(400).default(""),
    hair: z.string().max(240).default(""),
    clothingStyle: z.string().max(400).default(""),
    distinctiveDetails: z.string().max(400).default(""),
    artStyle: z
      .enum([
        "cinematic_portrait",
        "toon_animated",
        "stylized_3d",
        "painterly_concept",
        "illustrated_novel",
        "noir_charcoal",
        "comic_graphic",
        "editorial_illustration",
      ])
      .default("cinematic_portrait"),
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
    lightingMood: z.string().max(240).default(""),
    extraPrompt: z.string().max(1000).default(""),
    worldConflictOverride: z.string().max(600).optional().default(""),
  }),
  editInstruction: z.string().max(1000).optional().default(""),
  operationLabel: z.string().max(120).optional().default(""),
  worldStyleReference: z
    .object({
      name: z.string().max(120).optional().default(""),
      notes: z.string().max(2000).optional().default(""),
      imageDataUrl: z.string().max(2_500_000).nullable().optional(),
      blendMode: z.enum(["override", "blend"]).optional().default("override"),
    })
    .nullable()
    .optional(),
  castStyleAnchor: z
    .object({
      name: z.string().max(140).optional().default(""),
      notes: z.string().max(2000).optional().default(""),
      imageDataUrl: z.string().max(2_500_000).nullable().optional(),
      isRestyle: z.boolean().optional().default(false),
    })
    .nullable()
    .optional(),
  baseReference: z
    .object({
      versionId: z.string().max(80),
      versionLabel: z.string().max(40),
      imageDataUrl: z.string().max(4_500_000).nullable().optional(),
    })
    .nullable()
    .optional(),
  wardrobeReference: z
    .object({
      versionId: z.string().max(80),
      versionLabel: z.string().max(40),
      imageDataUrl: z.string().max(4_500_000).nullable().optional(),
    })
    .nullable()
    .optional(),
  markupGuideImageDataUrl: z.string().max(2_500_000).nullable().optional(),
  remixRefs: z
    .array(
      z.object({
        versionId: z.string().max(80),
        versionLabel: z.string().max(40),
        takeWhat: z.string().max(300),
        imageDataUrl: z.string().max(3_500_000).nullable().optional(),
      }),
    )
    .max(4)
    .optional()
    .default([]),
});

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim(),
  );
  if (!match) return null;
  const mimeType = match[1] === "image/jpg" ? "image/jpeg" : match[1]!;
  return { mimeType, data: match[2]! };
}

function extractImageAndText(payload: unknown): {
  imageDataUrl: string | null;
  modelNote: string;
} {
  if (!payload || typeof payload !== "object") {
    return { imageDataUrl: null, modelNote: "" };
  }
  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return { imageDataUrl: null, modelNote: "" };
  }

  let imageDataUrl: string | null = null;
  const notes: string[] = [];

  for (const candidate of candidates) {
    const parts = (
      candidate as {
        content?: {
          parts?: Array<{
            text?: unknown;
            inlineData?: { mimeType?: unknown; data?: unknown };
            inline_data?: { mime_type?: unknown; data?: unknown };
          }>;
        };
      }
    )?.content?.parts;

    if (!Array.isArray(parts)) continue;
    for (const part of parts) {
      if (typeof part?.text === "string" && part.text.trim()) {
        notes.push(part.text.trim());
      }
      const inline = part?.inlineData ?? part?.inline_data;
      if (!imageDataUrl && inline && typeof inline.data === "string" && inline.data.length > 0) {
        const mime =
          "mimeType" in inline && typeof inline.mimeType === "string"
            ? inline.mimeType
            : "mime_type" in inline && typeof inline.mime_type === "string"
              ? inline.mime_type
              : "image/png";
        imageDataUrl = `data:${mime};base64,${inline.data}`;
      }
    }
  }

  return { imageDataUrl, modelNote: notes.join(" ").slice(0, 400) };
}

export async function GET() {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL;
  return NextResponse.json({ aiConfigured: configured, model });
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = lookRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid character look payload.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const {
    storyTitle,
    storyGenre,
    world,
    character,
    spec,
    remixRefs,
    editInstruction,
    operationLabel,
    worldStyleReference,
    castStyleAnchor,
    baseReference,
    wardrobeReference,
    markupGuideImageDataUrl,
  } = parsed.data;
  const normalizedWorld: StoryWorld | null = world
    ? {
        settingPreset: world.settingPreset as WorldSettingPreset,
        visualStyle: world.visualStyle as LookArtStyle,
        name: world.name,
        planetOrRealm: world.planetOrRealm,
        timePeriod: world.timePeriod,
        techLevel: world.techLevel as WorldTechLevel,
        climateAndAtmosphere: world.climateAndAtmosphere,
        societyAndCulture: world.societyAndCulture,
        rulesAndConstraints: world.rulesAndConstraints,
        forbiddenElements: world.forbiddenElements,
        fashionReferenceName: world.fashionReferenceName,
        fashionReferenceNotes: world.fashionReferenceNotes,
        locations: [],
        updatedAt: "",
      }
    : null;

  const promptUsed = buildCharacterLookPrompt({
    character: {
      name: character.name,
      role: character.role as CharacterRole,
      gender: character.gender,
      archetype: character.archetype,
      enneagram: {
        type: character.enneagram.type as EnneagramNumber | null,
        wing: character.enneagram.wing as EnneagramNumber | null,
        instinct: character.enneagram.instinct as EnneagramInstinct,
        customNotes: character.enneagram.customNotes,
      },
    },
    storyTitle,
    storyGenre,
    world: normalizedWorld,
    spec: {
      ...spec,
      artStyle: spec.artStyle as LookArtStyle,
      framing: spec.framing as LookFraming,
      cameraView: spec.cameraView as LookCameraView,
      pose: spec.pose as LookPose,
      backgroundMode: spec.backgroundMode as LookBackgroundMode,
    },
    remixRefs: remixRefs.map((r) => ({
      versionId: r.versionId,
      versionLabel: r.versionLabel,
      takeWhat: r.takeWhat,
    })),
    editInstruction,
    baseVersionLabel: baseReference?.versionLabel,
    customStyleReference:
      worldStyleReference?.imageDataUrl || worldStyleReference?.notes?.trim()
        ? {
            name: worldStyleReference.name,
            notes: worldStyleReference.notes,
            blendMode: worldStyleReference.blendMode,
          }
        : null,
    castStyleAnchor:
      castStyleAnchor?.imageDataUrl || castStyleAnchor?.notes?.trim()
        ? {
            name: castStyleAnchor.name,
            notes: castStyleAnchor.notes,
            isRestyle: castStyleAnchor.isRestyle,
          }
        : null,
    lockedWardrobe:
      wardrobeReference?.imageDataUrl && !baseReference?.imageDataUrl
        ? { versionLabel: wardrobeReference.versionLabel }
        : null,
    hasMarkupGuide: Boolean(markupGuideImageDataUrl),
  });

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured in .env.local. Add a server-side key to generate AI portraits, or upload a reference image / save this look blueprint below.",
        code: "AI_NOT_CONFIGURED",
        promptUsed,
      },
      { status: 503 },
    );
  }

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  // Attach Cast Style Anchor FIRST when active (1:1 studio character rendering pipeline lock!)
  let attachedCastStyleAnchor = false;
  if (castStyleAnchor?.imageDataUrl) {
    const parsedCastAnchor = parseDataUrl(castStyleAnchor.imageDataUrl);
    if (parsedCastAnchor) {
      attachedCastStyleAnchor = true;
      const anchorName = castStyleAnchor.name?.trim() || "Cast Style Anchor";
      parts.push({
        text: castStyleAnchor.isRestyle
          ? `CAST STYLE ANCHOR IMAGE ["${anchorName}"] — TARGET RENDERING SHADER & STUDIO LIGHTING ONLY: Match THIS image's EXACT rendering engine, surface material fidelity (fabric weave, leather grain, metal wear, skin subsurface shading), realism-vs-stylization level, shadow contrast, and studio key/rim lighting rig when repainting the character from the Base Reference Image below — apply IDENTICAL texture fidelity even if the target character is a child, teen, elder, or different gender (NEVER soften a child into 2D illustration if this anchor is cinematic 3D/photoreal CGI!).${castStyleAnchor.notes?.trim() ? ` Rendering DNA: ${castStyleAnchor.notes.trim()}` : ""} DO NOT copy this anchor character's face likeness, cheekbones, age, hair, or clothes — transfer ONLY the rendering shader and lighting rig.`
          : `CAST STYLE ANCHOR IMAGE ["${anchorName}"] — REQUIRED CAST-WIDE RENDERING SHADER & STUDIO LIGHTING PIPELINE: This approved character from the same story defines the EXACT rendering medium, surface micro-texture density (fabric weave, leather grain, hair strands, skin shading/subsurface scattering), realism-vs-stylization calibration, figure scale, and studio key/rim lighting rig that EVERY cast member must share — INCLUDING children, teens, elders, and other genders (NEVER downgrade or cartoonify a child/teen into 2D painted illustration if this anchor is cinematic 3D/photoreal CGI!).${castStyleAnchor.notes?.trim() ? ` Rendering DNA: ${castStyleAnchor.notes.trim()}` : ""} CRITICAL ANTI-CLONE RULE: Depict a 100% DIFFERENT, visually distinct individual with their own unique facial bone structure, nose, jaw, eyes, hair, age, build, and outfit — NEVER clone this anchor character's face likeness!`,
      });
      parts.push({
        inlineData: {
          mimeType: parsedCastAnchor.mimeType,
          data: parsedCastAnchor.data,
        },
      });
    }
  }

  // Attach World Visual Style Reference only when no Cast Style Anchor AND no Locked Wardrobe image is already locking the pipeline
  let attachedWorldStyleRef = false;
  if (
    !attachedCastStyleAnchor &&
    !(wardrobeReference?.imageDataUrl && !baseReference?.imageDataUrl) &&
    worldStyleReference?.imageDataUrl
  ) {
    const parsedStyleRef = parseDataUrl(worldStyleReference.imageDataUrl);
    if (parsedStyleRef) {
      attachedWorldStyleRef = true;
      const isBlend = worldStyleReference.blendMode === "blend";
      parts.push({
        text: isBlend
          ? `WORLD VISUAL STYLE REFERENCE IMAGE${worldStyleReference.name ? ` ["${worldStyleReference.name}"]` : ""} — BLEND WITH SELECTED PRESET STYLE: Fuse this artwork's brushwork, line weight, facial/eye stylization, shading texture, and color mood harmoniously with the base Visual Style preset specified in the prompt below.${worldStyleReference.notes?.trim() ? ` Key style DNA to blend in: ${worldStyleReference.notes.trim()}` : ""} DO NOT copy the specific people, outfits, poses, close-up/portrait crop, white/cream borders, comic panel boxes, decorative frames, dramatic scene spotlights, wind effects, or background scenery from this image — render strictly FULL-BLEED edge-to-edge using the exact framing specified below.`
          : `WORLD VISUAL STYLE REFERENCE IMAGE${worldStyleReference.name ? ` ["${worldStyleReference.name}"]` : ""} — THIS IMAGE DEFINES THE REQUIRED ARTISTIC STYLE: Replicate this exact artistic medium, brushwork, line weight, facial/eye stylization, shading, color palette harmony, and surface texture when drawing the new character below.${worldStyleReference.notes?.trim() ? ` Key style DNA to match closely: ${worldStyleReference.notes.trim()}` : ""} DO NOT copy the specific people, outfits, poses, close-up/portrait crop, white/cream borders, comic panel boxes, decorative frames, dramatic scene spotlights, wind effects, or background scenery from this image — transfer ONLY the unmistakable artistic style onto a FULL-BLEED edge-to-edge render using the exact framing specified below.`,
      });
      parts.push({
        inlineData: {
          mimeType: parsedStyleRef.mimeType,
          data: parsedStyleRef.data,
        },
      });
    }
  }

  // Attach Locked Wardrobe Reference image when doing a Fresh pass while preserving an exact approved outfit
  const resolvedViewForCaption: LookCameraView =
    spec.cameraView === "three_quarter_turn"
      ? isAntagonistAlignedRole(character.role as CharacterRole)
        ? "three_quarter_left"
        : "three_quarter_right"
      : (spec.cameraView as LookCameraView);
  const targetViewCaption = LOOK_CAMERA_VIEW_META[resolvedViewForCaption]?.label ?? spec.cameraView;
  const targetPoseCaption = LOOK_POSE_META[spec.pose as LookPose]?.label ?? spec.pose;

  let attachedWardrobeRef = false;
  if (!baseReference?.imageDataUrl && wardrobeReference?.imageDataUrl) {
    const parsedWardrobe = parseDataUrl(wardrobeReference.imageDataUrl);
    if (parsedWardrobe) {
      attachedWardrobeRef = true;
      parts.push({
        text: `LOCKED WARDROBE REFERENCE IMAGE [${wardrobeReference.versionLabel}] — 100% VERBATIM OUTFIT LOCK + FRESH POSE RE-STAGING: Copy EVERY SINGLE garment piece from [${wardrobeReference.versionLabel}] identically (exact closed/wrapped front construction — NEVER open a closed wrap into an open coat; exact colors & embroidery — NEVER shift teal/green to purple; exact waist sash, layered sleeves/bracers, brass chain & pouch, trousers, and boots) and keep the exact artistic rendering style & character likeness. CRITICAL POSE BREAK: Completely DISCARD [${wardrobeReference.versionLabel}]'s old pose and camera angle — re-stage the entire figure freshly into "${targetViewCaption}" (${targetPoseCaption}) with a clear 30–35° body turn and direct soulful eye contact with the camera!`,
      });
      parts.push({
        inlineData: {
          mimeType: parsedWardrobe.mimeType,
          data: parsedWardrobe.data,
        },
      });
    }
  }

  // Attach Base Reference image when directing an iterative update, cast restyle, or 3D turnaround/re-pose
  if (baseReference?.imageDataUrl) {
    const parsedBase = parseDataUrl(baseReference.imageDataUrl);
    if (parsedBase) {
      const isHeroRotate =
        resolvedViewForCaption === "three_quarter_right" ||
        resolvedViewForCaption === "three_quarter_left";
      parts.push({
        text:
          attachedCastStyleAnchor && castStyleAnchor?.isRestyle
            ? `Base Reference Image [${baseReference.versionLabel}] — TARGET CHARACTER DESIGN TO PRESERVE: Keep this character's exact identity, face structure, age, hair, build, and outfit/gear, while COMPLETELY repainting them into the exact artistic rendering style and studio lighting of the Cast Style Anchor image above.${editInstruction?.trim() ? ` Also apply: ${editInstruction.trim()}` : ""}`
            : editInstruction?.trim()
              ? `Base Reference Image [${baseReference.versionLabel}] — keep this character's exact identity and apply the requested edit: ${editInstruction.trim()}`
              : isHeroRotate
                ? `Base Reference Image [${baseReference.versionLabel}] — MANDATORY 35° CAMERA ROTATION & RE-POSE (DO NOT RETURN A STRAIGHT-ON FRONT COPY!): Keep this character's exact identity, face, hair, artistic rendering style, and 100% verbatim outfit/accessories from [${baseReference.versionLabel}], BUT PHYSICALLY ROTATE THEIR ENTIRE BODY 35 DEGREES TO THE ${resolvedViewForCaption === "three_quarter_right" ? "VIEWER'S RIGHT (left shoulder clearly closer to camera, right shoulder receding back)" : "VIEWER'S LEFT (right shoulder clearly closer to camera, left shoulder receding back)"} into a natural, grounded 3/4 hero stance (${targetPoseCaption}) with weight shifted onto one leg and head turned toward the camera making direct soulful eye contact!`
                : `Base Reference Image [${baseReference.versionLabel}] — MANDATORY TURNAROUND ROTATION TO "${targetViewCaption}" (${targetPoseCaption}): Keep this character's exact identity, face, hair, artistic style, and 100% verbatim outfit from [${baseReference.versionLabel}], rotated cleanly into "${targetViewCaption}" (${targetPoseCaption}) — do NOT copy the old camera angle of [${baseReference.versionLabel}].`,
      });
      parts.push({
        inlineData: {
          mimeType: parsedBase.mimeType,
          data: parsedBase.data,
        },
      });
    }
  }

  // Attach user-painted Visual Placement Guide overlay (bright green strokes showing exact pixel path)
  let attachedMarkupGuide = false;
  if (markupGuideImageDataUrl) {
    const parsedGuide = parseDataUrl(markupGuideImageDataUrl);
    if (parsedGuide) {
      attachedMarkupGuide = true;
      parts.push({
        text: `VISUAL PLACEMENT GUIDE OVERLAY — FOLLOW THE BRIGHT NEON-GREEN (#22FF66) STROKES FOR EXACT POSITION & DIRECTION: The user painted neon-green guide strokes directly onto this copy of the character to mark the EXACT pixel path, slope, and canvas side for the requested edit (${editInstruction?.trim() || "follow the painted placement guide"}). Place the requested feature strictly along the green strokes (and remove any previous misplaced version of that feature), using the clean Base Reference Image above for exact likeness and art style. CRITICAL: NEVER render any neon-green paint or guide strokes in your final output image.`,
      });
      parts.push({
        inlineData: {
          mimeType: parsedGuide.mimeType,
          data: parsedGuide.data,
        },
      });
    }
  }

  for (const ref of remixRefs) {
    if (!ref.imageDataUrl) continue;
    const parsedImage = parseDataUrl(ref.imageDataUrl);
    if (!parsedImage) continue;
    parts.push({
      text: `Reference Image [${ref.versionLabel}] — borrow specifically: ${ref.takeWhat || "visual likeness and tone"}`,
    });
    parts.push({
      inlineData: {
        mimeType: parsedImage.mimeType,
        data: parsedImage.data,
      },
    });
  }

  parts.push({ text: promptUsed });

  // Aspect ratio matched to framing & pose so the character fills the tall Character Stage cleanly:
  // - Front/Back T-Pose -> 1:1 (room for outstretched hands without cropping)
  // - Full Body (Natural / A-Pose / Action / Side Profile) -> 9:16 (tall head-to-boots stage fit)
  // - 3/4 Body or Close Portrait -> 3:4
  const needsWideTposeFrame =
    spec.pose === "t_pose" && (spec.cameraView === "front" || spec.cameraView === "back");
  const aspectRatio = needsWideTposeFrame ? "1:1" : spec.framing === "full_body" ? "9:16" : "3:4";
  const referenceImagesCount =
    (attachedCastStyleAnchor ? 1 : 0) +
    (attachedWorldStyleRef ? 1 : 0) +
    (attachedWardrobeRef ? 1 : 0) +
    (baseReference?.imageDataUrl ? 1 : 0) +
    (attachedMarkupGuide ? 1 : 0) +
    remixRefs.filter((r) => Boolean(r.imageDataUrl)).length;
  const resolvedOperation =
    operationLabel.trim() ||
    (attachedCastStyleAnchor && castStyleAnchor?.isRestyle
      ? `Restyle -> ${castStyleAnchor.name || "Cast Anchor"}`
      : editInstruction.trim()
        ? "Direct Update"
        : baseReference?.imageDataUrl
          ? `Turnaround (${spec.cameraView})`
          : remixRefs.length > 0
            ? `Remix (${remixRefs.length} refs)`
            : `Clean Fresh (${spec.cameraView})`);
  const keyFingerprint = computeKeyFingerprint(apiKey);
  const startedAt = Date.now();

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseModalities: ["TEXT", "IMAGE"],
          imageConfig: {
            aspectRatio,
          },
        },
      }),
    });

    const durationMs = Math.max(1, Date.now() - startedAt);

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      const usageEvent: ApiUsageEvent = {
        id: `usage-${randomUUID().slice(0, 12)}`,
        timestamp: new Date().toISOString(),
        endpoint: "character-look",
        operation: resolvedOperation,
        model,
        keyFingerprint,
        status: "error",
        httpStatus: response.status,
        durationMs,
        characterName: character.name,
        storyTitle,
        aspectRatio,
        referenceImages: referenceImagesCount,
        promptTokens: 0,
        outputTextTokens: 0,
        outputImageTokens: 0,
        thinkingTokens: 0,
        totalTokens: 0,
        imagesGenerated: 0,
        estimatedCostUsd: 0,
        costSource: "exact_tokens",
        errorMessage: `HTTP ${response.status}`,
      };
      await appendServerUsageEvent(usageEvent);
      return NextResponse.json(
        {
          error: `Gemini Image API returned ${response.status}. Verify GEMINI_API_KEY and GEMINI_IMAGE_MODEL (${model}) in .env.local.`,
          detail: errorText.slice(0, 320),
          promptUsed,
          usageEvent,
        },
        { status: 502 },
      );
    }

    const payload: unknown = await response.json();
    const { imageDataUrl, modelNote } = extractImageAndText(payload);
    const usage = extractGeminiUsage(payload, model, imageDataUrl ? 1 : 0);

    const usageEvent: ApiUsageEvent = {
      id: `usage-${randomUUID().slice(0, 12)}`,
      timestamp: new Date().toISOString(),
      endpoint: "character-look",
      operation: resolvedOperation,
      model,
      keyFingerprint,
      status: imageDataUrl ? "ok" : "error",
      httpStatus: response.status,
      durationMs,
      characterName: character.name,
      storyTitle,
      aspectRatio,
      referenceImages: referenceImagesCount,
      promptTokens: usage.promptTokens,
      outputTextTokens: usage.outputTextTokens,
      outputImageTokens: usage.outputImageTokens,
      thinkingTokens: usage.thinkingTokens,
      totalTokens: usage.totalTokens,
      imagesGenerated: imageDataUrl ? 1 : 0,
      estimatedCostUsd: usage.estimatedCostUsd,
      costSource: usage.costSource,
      errorMessage: imageDataUrl ? undefined : "No image returned",
    };
    await appendServerUsageEvent(usageEvent);

    if (!imageDataUrl) {
      return NextResponse.json(
        {
          error:
            modelNote ||
            "Gemini responded without an image. Try softening the description or checking GEMINI_IMAGE_MODEL.",
          promptUsed,
          usageEvent,
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      imageDataUrl,
      promptUsed,
      model,
      modelNote,
      usageEvent,
    });
  } catch {
    const usageEvent: ApiUsageEvent = {
      id: `usage-${randomUUID().slice(0, 12)}`,
      timestamp: new Date().toISOString(),
      endpoint: "character-look",
      operation: resolvedOperation,
      model,
      keyFingerprint,
      status: "error",
      httpStatus: 0,
      durationMs: Math.max(1, Date.now() - startedAt),
      characterName: character.name,
      storyTitle,
      aspectRatio,
      referenceImages: referenceImagesCount,
      promptTokens: 0,
      outputTextTokens: 0,
      outputImageTokens: 0,
      thinkingTokens: 0,
      totalTokens: 0,
      imagesGenerated: 0,
      estimatedCostUsd: 0,
      costSource: "exact_tokens",
      errorMessage: "Network error",
    };
    await appendServerUsageEvent(usageEvent);
    return NextResponse.json(
      { error: "Could not reach Gemini Image API from the server.", promptUsed, usageEvent },
      { status: 502 },
    );
  }
}
