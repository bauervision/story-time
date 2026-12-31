import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractGeminiUsage, type ApiUsageEvent } from "@/lib/api-usage";
import { appendServerUsageEvent, computeKeyFingerprint } from "@/lib/api-usage-server";

const requestSchema = z.object({
  imageDataUrl: z.string().min(32).max(3_000_000),
  storyTitle: z.string().max(200).optional().default(""),
});

const analysisSchema = z.object({
  suggestedName: z.string(),
  styleDescription: z.string(),
  keyTraits: z.array(z.string()).max(8),
});

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim(),
  );
  if (!match) return null;
  const mimeType = match[1] === "image/jpg" ? "image/jpeg" : match[1]!;
  return { mimeType, data: match[2]! };
}

function extractCandidateText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const first = candidates[0] as { content?: { parts?: Array<{ text?: unknown }> } };
  const parts = first?.content?.parts;
  if (!Array.isArray(parts)) return null;
  const texts = parts.map((p) => (typeof p?.text === "string" ? p.text : "")).filter(Boolean);
  return texts.length > 0 ? texts.join("\n") : null;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured in .env.local. You can still write a manual style description below.",
        code: "AI_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid style reference image payload." }, { status: 400 });
  }

  const parsedImage = parseDataUrl(parsed.data.imageDataUrl);
  if (!parsedImage) {
    return NextResponse.json({ error: "Unsupported image format." }, { status: 400 });
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const keyFingerprint = computeKeyFingerprint(apiKey);
  const startedAt = Date.now();

  const prompt = [
    "You are an expert art director analyzing an uploaded reference image to extract its transferable VISUAL ART STYLE DNA for rendering new characters in the exact same artistic style.",
    "",
    "CRITICAL RULES:",
    "- Focus STRICTLY on artistic execution: medium (e.g. gouache & ink, oil painting, cel-shaded 2D animation, woodblock print, charcoal sketch, 3D stylized render), linework weight/character, brushwork texture, how faces/eyes/skin are shaded and stylized, lighting approach, color palette harmony/saturation, and surface/paper/canvas grain.",
    "- Do NOT describe the specific characters, their clothing, weapons, gender, or specific background objects/props in the image (we want to apply this artistic style to completely different characters).",
    "- Write a vivid, concrete, immediately editable prompt-ready style guide so an image generator reliably reproduces this artist's unmistakable visual look.",
    "",
    "Respond ONLY with valid JSON matching this exact shape:",
    "{",
    '  "suggestedName": "Short 2-4 word style name (e.g. East-Asian Gouache & Ink, Woodblock Chiaroscuro, Arcane Painterly)",',
    '  "styleDescription": "2-4 rich, specific sentences describing medium, linework, brushwork, facial/eye stylization, shading, color palette, and surface texture so any character rendered with this description matches this artwork\'s exact artistic look.",',
    '  "keyTraits": ["4-6 concise style tags, e.g. Fine tapered ink contours, Matte gouache brushwork, Luminous blush skin shading, Vermilion & teal palette, Textured paper grain"]',
    "}",
  ].join("\n");

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { inlineData: { mimeType: parsedImage.mimeType, data: parsedImage.data } },
              { text: prompt },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: "application/json",
        },
      }),
    });

    const durationMs = Math.max(1, Date.now() - startedAt);

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      const usageEvent: ApiUsageEvent = {
        id: `usage-${randomUUID().slice(0, 12)}`,
        timestamp: new Date().toISOString(),
        endpoint: "world-style-analyze",
        operation: "World Style Analysis",
        model,
        keyFingerprint,
        status: "error",
        httpStatus: response.status,
        durationMs,
        storyTitle: parsed.data.storyTitle || undefined,
        referenceImages: 1,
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
          error: `Gemini Vision returned ${response.status}.`,
          detail: errorText.slice(0, 260),
          usageEvent,
        },
        { status: 502 },
      );
    }

    const payload: unknown = await response.json();
    const usage = extractGeminiUsage(payload, model, 0);
    const rawText = extractCandidateText(payload);

    if (!rawText) {
      const usageEvent: ApiUsageEvent = {
        id: `usage-${randomUUID().slice(0, 12)}`,
        timestamp: new Date().toISOString(),
        endpoint: "world-style-analyze",
        operation: "World Style Analysis",
        model,
        keyFingerprint,
        status: "error",
        httpStatus: response.status,
        durationMs,
        storyTitle: parsed.data.storyTitle || undefined,
        referenceImages: 1,
        promptTokens: usage.promptTokens,
        outputTextTokens: usage.outputTextTokens,
        outputImageTokens: 0,
        thinkingTokens: usage.thinkingTokens,
        totalTokens: usage.totalTokens,
        imagesGenerated: 0,
        estimatedCostUsd: usage.estimatedCostUsd,
        costSource: usage.costSource,
        errorMessage: "Empty response",
      };
      await appendServerUsageEvent(usageEvent);
      return NextResponse.json(
        { error: "Gemini returned an empty analysis.", usageEvent },
        { status: 502 },
      );
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    const parsedJson: unknown = JSON.parse(cleaned);
    const result = analysisSchema.safeParse(parsedJson);

    const usageEvent: ApiUsageEvent = {
      id: `usage-${randomUUID().slice(0, 12)}`,
      timestamp: new Date().toISOString(),
      endpoint: "world-style-analyze",
      operation: "World Style Analysis",
      model,
      keyFingerprint,
      status: result.success ? "ok" : "error",
      httpStatus: response.status,
      durationMs,
      storyTitle: parsed.data.storyTitle || undefined,
      referenceImages: 1,
      promptTokens: usage.promptTokens,
      outputTextTokens: usage.outputTextTokens,
      outputImageTokens: 0,
      thinkingTokens: usage.thinkingTokens,
      totalTokens: usage.totalTokens,
      imagesGenerated: 0,
      estimatedCostUsd: usage.estimatedCostUsd,
      costSource: usage.costSource,
      errorMessage: result.success ? undefined : "Unexpected JSON shape",
    };
    await appendServerUsageEvent(usageEvent);

    if (!result.success) {
      return NextResponse.json(
        { error: "Gemini returned an unexpected style analysis format.", usageEvent },
        { status: 502 },
      );
    }

    return NextResponse.json({
      analysis: result.data,
      model,
      usageEvent,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not reach Gemini Vision API from the server." },
      { status: 502 },
    );
  }
}
