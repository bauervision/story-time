import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractGeminiUsage, type ApiUsageEvent } from "@/lib/api-usage";
import { appendServerUsageEvent, computeKeyFingerprint } from "@/lib/api-usage-server";
import { callGeminiTextGenerateContent, getConfiguredTextModel } from "@/lib/gemini-models";

const requestSchema = z.object({
  imageDataUrl: z.string().min(32).max(3_000_000),
  storyTitle: z.string().max(200).optional().default(""),
  mode: z.enum(["world_style", "cast_anchor", "world_fashion"]).optional().default("world_style"),
});

const analysisSchema = z.object({
  suggestedName: z.string(),
  styleDescription: z.string(),
  keyTraits: z.array(z.string()).max(8),
  curatedWardrobe: z.array(z.string()).max(8).optional(),
  curatedProps: z.array(z.string()).max(8).optional(),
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

  const preferredModel = getConfiguredTextModel();
  const keyFingerprint = computeKeyFingerprint(apiKey);
  const startedAt = Date.now();

  const mode = parsed.data.mode;
  const isCastAnchor = mode === "cast_anchor";
  const isWorldFashion = mode === "world_fashion";
  const operationName = isWorldFashion
    ? "World Fashion Analysis"
    : isCastAnchor
      ? "Cast Anchor Calibration"
      : "World Style Analysis";

  const prompt = isWorldFashion
    ? [
        "You are a lead film & worldbuilding costume designer analyzing an uploaded fashion/clothing inspiration image to extract a transferable WORLD FASHION & WARDROBE DESIGN LANGUAGE for an entire fictional world.",
        "",
        "CRITICAL RULES:",
        "- Focus EXCLUSIVELY on clothing, tailoring, fashion ethos, and wearable design language: silhouettes & cuts, signature fabrics & surface textures (e.g. brushed suede, heavy ribbed knit, structured wool, brocade), hardware & closures (e.g. double-row antique brass buttons, exposed metallic zips, sculptural cutouts, high collars), color palette story, footwear style, jewelry/accessory vocabulary, and social/cultural attitude (e.g. regal, modern, aristocratic, aloof, austere).",
        "- STRICTLY IGNORE AND NEVER MENTION camera type, 35mm film, photography vs illustration, CGI, lighting, background walls/streets, or the model's face, hair, skin tone, or gender — this Fashion DNA will be rendered inside ANY artistic medium (stylized 2.5D CGI, Toon, Noir, Painterly, etc.) and adapted across ALL genders, ages, and roles in the story!",
        "- Translate the inspiration into a rich world-wide couture vocabulary (NOT a copy of one single dress/skirt) so male, female, elder, teen, aristocratic, and working characters all look like they come from the same fashion world.",
        "- Also generate 6 distinct, evocative curatedWardrobe outfit ideas (spanning varied silhouettes, coats, tunics, trousers, dresses, and status tiers inspired by this world's dress code) and 5 curatedProps accessories/status details.",
        "",
        "Respond ONLY with valid JSON matching this exact shape:",
        "{",
        '  "suggestedName": "Short 2-4 word fashion direction name (e.g. Regal Modern Suede Couture, Neo-Aristocratic Military Chic, High-Collar Velvet Tailoring)",',
        '  "styleDescription": "3-4 rich, concrete costume-direction sentences describing the world\'s silhouettes, fabrics, tailoring cuts, signature hardware/trims, color stories, footwear, and status attitude so any character in this world dresses coherently in this universe (with ZERO photography or art-medium words).",',
        '  "keyTraits": ["4-6 concise fashion tags, e.g. Structured suede & ribbed knit, Double-row brass buttons, High-collar architectural cuts, Monochromatic moss & gold, Aloof modern-regal tailoring"],',
        '  "curatedWardrobe": ["6 concise full-outfit ideas (each 6-14 words) adapted for varied characters in this fashion world"],',
        '  "curatedProps": ["5 concise matching accessories/jewelry/status props (each 3-8 words)"]',
        "}",
      ].join("\n")
    : isCastAnchor
      ? [
          "You are a lead character art director calibrating a strict, repeatable RENDERING SHADER & PIPELINE SPEC from an approved Cast Style Anchor character render so EVERY other character in this story — including children, teens, adults, elders, and creatures — looks rendered by the EXACT same engine, lighting rig, and production studio.",
          "",
          "CRITICAL ANTI-DRIFT & CROSS-AGE PARITY RULES:",
          "- Pin down the EXACT rendering engine & realism-vs-stylization calibration with explicit exclusions! Example: 'High-detail AAA Unreal-Engine / cinematic 3D CGI character render with realistic human proportions, micro-woven fabric shaders, leather grain, and subsurface skin shading — NOT 2D digital illustration, NOT painterly storybook art, NOT flat cel-shaded cartoon.'",
          "- Explicitly specify MATERIAL & SURFACE SHADER DENSITY: how fabric weaves, leather wear, metal sheen, hair strands, and skin shading/pores look — and explicitly state this exact shader fidelity applies identically to children, teens, elders, and adults without softening into 2D illustration.",
          "- Explicitly specify the exact STUDIO LIGHTING RIG: key-light warmth/direction, shadow contrast depth, and rim-light color/intensity (e.g. warm directional overhead-front key light paired with subtle cool slate-teal rim separation on dark navy studio backdrop).",
          "- NEVER mention this specific character's gender, age, facial likeness, hair color, skin tone, clothing, weapons, or body build — we are applying this exact rendering pipeline to completely different individuals.",
          "",
          "Respond ONLY with valid JSON matching this exact shape:",
          "{",
          '  "suggestedName": "Short 2-4 word rendering style name (e.g. AAA Cinematic 3D CGI, Arcane Painterly 2.5D, Graphic Ink & Wash)",',
          '  "styleDescription": "3-4 concrete, anti-drift art-direction sentences locking the exact rendering engine & realism level (with explicit NOT exclusions), material/fabric/skin shader fidelity across ALL ages (including children without cartoonifying), and the exact studio key/rim lighting rig.",',
          '  "keyTraits": ["4-6 concrete tags, e.g. AAA cinematic 3D CGI, NOT 2D storybook painting, Subsurface skin & fabric weave, Warm key + subtle cool rim light, Identical shader across all ages"]',
          "}",
        ].join("\n")
      : [
          "You are an expert art director analyzing an uploaded reference image to extract its transferable VISUAL ART STYLE DNA for rendering an entire cast of characters in the exact same artistic style without drifting between photorealism, concept art, and cartoon.",
          "",
          "CRITICAL ANTI-DRIFT RULES:",
          "- Pin down the EXACT realism-vs-stylization level with explicit exclusions! State clearly what medium it IS and what it is NOT (e.g., 'Stylized painterly 2.5D illustration — NOT live-action photography and NOT flat 2D anime').",
          "- Focus STRICTLY on transferable artistic execution: medium (e.g. gouache & ink, stylized 2.5D painted CGI, oil painting, cel-shaded 2D animation, woodblock print, charcoal sketch), linework weight/character, brushwork texture, facial/eye proportion stylization, skin & fabric shading finish, color palette harmony/saturation, and surface grain.",
          "- Do NOT describe the specific characters, their clothing, weapons, gender, or specific background objects/props/wind/dramatic scene lighting in the image (we want to apply this artistic style consistently to completely different characters on clean studio sheets).",
          "- Write a vivid, concrete, immediately editable prompt-ready style guide so an image generator reliably reproduces this artist's unmistakable visual look across every character.",
          "",
          "Respond ONLY with valid JSON matching this exact shape:",
          "{",
          '  "suggestedName": "Short 2-4 word style name (e.g. East-Asian Gouache & Ink, Stylized Painterly 2.5D, Woodblock Chiaroscuro)",',
          '  "styleDescription": "3-4 concrete, specific sentences locking the exact realism level (with explicit NOT exclusions), medium, linework/brushwork, facial/eye stylization, shading finish, color harmony, and surface texture so every character rendered matches this exact artistic look.",',
          '  "keyTraits": ["4-6 concise style tags, e.g. Fine tapered ink contours, Matte gouache brushwork, NOT photorealistic, Stylized expressive eyes, Textured paper grain"]',
          "}",
        ].join("\n");

  try {
    const { response, modelUsed: model } = await callGeminiTextGenerateContent({
      apiKey,
      preferredModel,
      body: {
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
      },
    });

    const durationMs = Math.max(1, Date.now() - startedAt);

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      const usageEvent: ApiUsageEvent = {
        id: `usage-${randomUUID().slice(0, 12)}`,
        timestamp: new Date().toISOString(),
        endpoint: "world-style-analyze",
        operation: operationName,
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
          error: `Gemini Vision (${model}) returned ${response.status}. ${errorText.slice(0, 140)}`,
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
        operation: operationName,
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
