import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractGeminiUsage, type ApiUsageEvent } from "@/lib/api-usage";
import { appendServerUsageEvent, computeKeyFingerprint } from "@/lib/api-usage-server";
import { buildWorldMapPrompt } from "@/lib/world-map";
import type {
  LookArtStyle,
  StoryWorld,
  WorldMapLevel,
  WorldMapStyle,
  WorldSettingPreset,
  WorldTechLevel,
} from "@/types/story";

const DEFAULT_IMAGE_MODEL = "gemini-2.5-flash-image";

const selectionBoxSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  width: z.number().min(1).max(100),
  height: z.number().min(1).max(100),
});

const worldMapRequestSchema = z.object({
  storyTitle: z.string().min(1).max(200),
  storyGenre: z.string().max(120).optional().default(""),
  world: z
    .object({
      settingPreset: z.string().default("custom"),
      visualStyle: z.string().optional().default("cinematic_portrait"),
      name: z.string().max(200).default(""),
      planetOrRealm: z.string().max(200).default(""),
      timePeriod: z.string().max(200).default(""),
      techLevel: z.string().default(""),
      climateAndAtmosphere: z.string().max(800).default(""),
      societyAndCulture: z.string().max(800).default(""),
      rulesAndConstraints: z.string().max(800).default(""),
      forbiddenElements: z.array(z.string().max(80)).max(30).default([]),
    })
    .nullable()
    .optional(),
  mode: z.enum(["fresh", "edit_area", "edit_full", "zoom_in"]).default("fresh"),
  level: z.enum(["world", "continent", "region"]).default("world"),
  mapName: z.string().max(200).default("World Map"),
  parentMapName: z.string().max(200).optional().default(""),
  mapStyle: z
    .enum([
      "parchment_atlas",
      "ink_wash_scroll",
      "fantasy_illustrated",
      "topographic_satellite",
      "tactical_dark",
    ])
    .default("parchment_atlas"),
  terrainPrompt: z.string().max(1500).optional().default(""),
  editInstruction: z.string().max(1200).optional().default(""),
  selectionBox: selectionBoxSchema.nullable().optional(),
  baseMapDataUrl: z.string().max(4_500_000).nullable().optional(),
  annotatedGuideDataUrl: z.string().max(4_500_000).nullable().optional(),
  parentCropDataUrl: z.string().max(4_500_000).nullable().optional(),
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

  const parsed = worldMapRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid world map request payload.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const {
    storyTitle,
    storyGenre,
    world,
    mode,
    level,
    mapName,
    parentMapName,
    mapStyle,
    terrainPrompt,
    editInstruction,
    selectionBox,
    baseMapDataUrl,
    annotatedGuideDataUrl,
    parentCropDataUrl,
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
        locations: [],
        updatedAt: "",
      }
    : null;

  const promptUsed = buildWorldMapPrompt({
    storyTitle,
    storyGenre,
    world: normalizedWorld,
    level: level as WorldMapLevel,
    mapName,
    parentMapName,
    mapStyle: mapStyle as WorldMapStyle,
    terrainPrompt,
    editInstruction,
    selectionBox: selectionBox ?? null,
    mode,
  });

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured in .env.local. Add a server-side key to render maps, or upload your own map artwork.",
        code: "AI_NOT_CONFIGURED",
        promptUsed,
      },
      { status: 503 },
    );
  }

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  let referenceImagesCount = 0;

  if (mode === "edit_area" && baseMapDataUrl && annotatedGuideDataUrl) {
    const cleanBase = parseDataUrl(baseMapDataUrl);
    const guide = parseDataUrl(annotatedGuideDataUrl);
    if (cleanBase && guide) {
      referenceImagesCount += 2;
      parts.push({
        text: "IMAGE 1 — CLEAN CURRENT MAP (preserve every region outside the selection identically to this image):",
      });
      parts.push({ inlineData: { mimeType: cleanBase.mimeType, data: cleanBase.data } });
      parts.push({
        text: "IMAGE 2 — SELECTION GUIDE (edit ONLY inside the bright magenta rectangle, and completely remove the magenta border in the final map):",
      });
      parts.push({ inlineData: { mimeType: guide.mimeType, data: guide.data } });
    }
  } else if (mode === "edit_full" && baseMapDataUrl) {
    const cleanBase = parseDataUrl(baseMapDataUrl);
    if (cleanBase) {
      referenceImagesCount += 1;
      parts.push({ text: "CURRENT MAP TO REVISE:" });
      parts.push({ inlineData: { mimeType: cleanBase.mimeType, data: cleanBase.data } });
    }
  } else if (mode === "zoom_in" && parentCropDataUrl) {
    const crop = parseDataUrl(parentCropDataUrl);
    if (crop) {
      referenceImagesCount += 1;
      parts.push({
        text: "CROPPED REGION FROM PARENT MAP (expand this exact geography into a higher-detail zoomed map):",
      });
      parts.push({ inlineData: { mimeType: crop.mimeType, data: crop.data } });
    }
  }

  parts.push({ text: promptUsed });

  const operation =
    mode === "edit_area"
      ? `Map Area Edit (${level})`
      : mode === "zoom_in"
        ? `Zoom Map (${level})`
        : mode === "edit_full"
          ? `Map Revision (${level})`
          : `Generate Map (${level})`;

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
            aspectRatio: "16:9",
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
        endpoint: "world-map",
        operation,
        model,
        keyFingerprint,
        status: "error",
        httpStatus: response.status,
        durationMs,
        characterName: mapName,
        storyTitle,
        aspectRatio: "16:9",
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
          error: `Gemini Map API returned ${response.status}. Verify GEMINI_API_KEY and GEMINI_IMAGE_MODEL (${model}) in .env.local.`,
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
      endpoint: "world-map",
      operation,
      model,
      keyFingerprint,
      status: imageDataUrl ? "ok" : "error",
      httpStatus: response.status,
      durationMs,
      characterName: mapName,
      storyTitle,
      aspectRatio: "16:9",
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
            "Gemini responded without a map image. Try rephrasing your geography description.",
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
    return NextResponse.json(
      { error: "Could not reach Gemini Image API from the server.", promptUsed },
      { status: 502 },
    );
  }
}
