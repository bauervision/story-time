import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { extractGeminiUsage, type ApiUsageEvent } from "@/lib/api-usage";
import { appendServerUsageEvent, computeKeyFingerprint } from "@/lib/api-usage-server";

const requestSchema = z.object({
  storyTitle: z.string().min(1).max(200),
  storyGenre: z.string().max(120).optional().default(""),
  worldSummary: z.string().max(1500).optional().default(""),
  scenario: z.string().min(4).max(3000),
  character: z.object({
    name: z.string().min(1).max(120),
    role: z.string().max(60),
    gender: z.string().max(80).optional().default(""),
    archetype: z.string().max(300),
    enneagramSummary: z.string().max(600).optional().default(""),
    traits: z.array(z.string().max(60)).max(20),
    temperament: z.string().max(600),
    coreDesire: z.string().max(600),
    deepFear: z.string().max(600),
    moralCompass: z.string().max(600),
    underPressure: z.string().max(800),
    linesNeverCrossed: z.string().max(800),
    voiceNotes: z.string().max(800),
    sampleQuote: z.string().max(500),
    arcStart: z.string().max(500),
    arcMidpoint: z.string().max(500),
    arcEnd: z.string().max(500),
  }),
  sceneContext: z
    .object({
      title: z.string().max(200),
      act: z.string().max(60),
      beatType: z.string().max(60),
      summary: z.string().max(1000),
      content: z.string().max(5000),
      stateEntering: z.string().max(500).optional().default(""),
      arcShift: z.string().max(500).optional().default(""),
    })
    .nullable()
    .optional(),
  upstreamBeats: z
    .array(
      z.object({
        title: z.string().max(200),
        summary: z.string().max(600),
        arcShift: z.string().max(400).optional().default(""),
      }),
    )
    .max(12)
    .optional()
    .default([]),
});

const aiResponseSchema = z.object({
  verdict: z.enum(["aligned", "tension", "out_of_character"]),
  summary: z.string(),
  supportingTraits: z.array(z.string()),
  frictionPoints: z.array(z.string()),
  likelyResponse: z.string(),
  sampleDialogue: z.string(),
});

export async function GET() {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  return NextResponse.json({ aiConfigured: configured, model });
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured in .env.local. Add a server-side key to enable AI critiques, or use the Structured Codex Check.",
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
    return NextResponse.json(
      { error: "Invalid character check payload.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { storyTitle, storyGenre, worldSummary, scenario, character, sceneContext, upstreamBeats } =
    parsed.data;
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

  const upstreamText =
    upstreamBeats.length > 0
      ? upstreamBeats
          .map(
            (b, i) =>
              `${i + 1}. "${b.title}": ${b.summary}${b.arcShift ? ` (Character shift: ${b.arcShift})` : ""}`,
          )
          .join("\n")
      : "None provided.";

  const sceneText = sceneContext
    ? [
        `Scene: "${sceneContext.title}" (${sceneContext.act} / ${sceneContext.beatType})`,
        `Summary: ${sceneContext.summary}`,
        sceneContext.stateEntering ? `State entering scene: ${sceneContext.stateEntering}` : "",
        sceneContext.arcShift ? `Planned arc shift: ${sceneContext.arcShift}` : "",
        sceneContext.content ? `Draft notes:\n${sceneContext.content.slice(0, 1500)}` : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "General character question (not tied to a specific plot node).";

  const prompt = [
    `You are a sharp, constructive story editor evaluating character consistency against a Story Codex.`,
    `Story: "${storyTitle}"${storyGenre ? ` (${storyGenre})` : ""}`,
    worldSummary ? `\nSTORY WORLD CONTEXT:\n- ${worldSummary}` : "",
    ``,
    `CHARACTER CODEX PROFILE:`,
    `- Name: ${character.name} (${character.role}${character.gender ? `, ${character.gender}` : ""})`,
    `- Archetype: ${character.archetype || "Unspecified"}`,
    character.enneagramSummary ? `- Enneagram Profile: ${character.enneagramSummary}` : "",
    `- Traits: ${character.traits.join(", ") || "Unspecified"}`,
    `- Temperament: ${character.temperament || "Unspecified"}`,
    `- Core Desire: ${character.coreDesire || "Unspecified"}`,
    `- Deep Fear: ${character.deepFear || "Unspecified"}`,
    `- Moral Compass: ${character.moralCompass || "Unspecified"}`,
    `- Under Pressure: ${character.underPressure || "Unspecified"}`,
    `- Lines Never Crossed / Triggers: ${character.linesNeverCrossed || "Unspecified"}`,
    `- Voice Notes: ${character.voiceNotes || "Unspecified"}`,
    `- Sample Quote: ${character.sampleQuote || "Unspecified"}`,
    `- Arc Trajectory: Start="${character.arcStart}" -> Midpoint="${character.arcMidpoint}" -> End="${character.arcEnd}"`,
    ``,
    `UPSTREAM PLOT FLOW LEADING HERE:`,
    upstreamText,
    ``,
    `CURRENT SCENE CONTEXT:`,
    sceneText,
    ``,
    `QUESTION / PROPOSED ACTION TO EVALUATE:`,
    scenario,
    ``,
    `Respond ONLY with valid JSON matching this exact shape:`,
    `{`,
    `  "verdict": "aligned" | "tension" | "out_of_character",`,
    `  "summary": "2 concise sentences explaining why this does or does not fit the character right now.",`,
    `  "supportingTraits": ["2-4 brief points from the Codex that support this reaction"],`,
    `  "frictionPoints": ["2-4 brief points from the Codex or arc that push against it"],`,
    `  "likelyResponse": "Concrete suggestion for how the character would actually behave, hesitate, or deflect in this moment.",`,
    `  "sampleDialogue": "One crisp in-character line of dialogue matching their voice notes."`,
    `}`,
  ].join("\n");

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
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.45,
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
        endpoint: "character-check",
        operation: "AI Character Check",
        model,
        keyFingerprint,
        status: "error",
        httpStatus: response.status,
        durationMs,
        characterName: character.name,
        storyTitle,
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
          error: `Gemini API returned ${response.status}. Verify GEMINI_API_KEY and GEMINI_MODEL in .env.local.`,
          detail: errorText.slice(0, 300),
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
        endpoint: "character-check",
        operation: "AI Character Check",
        model,
        keyFingerprint,
        status: "error",
        httpStatus: response.status,
        durationMs,
        characterName: character.name,
        storyTitle,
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
        { error: "Gemini API returned an empty response.", usageEvent },
        { status: 502 },
      );
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    const parsedJson: unknown = JSON.parse(cleaned);
    const result = aiResponseSchema.safeParse(parsedJson);

    const usageEvent: ApiUsageEvent = {
      id: `usage-${randomUUID().slice(0, 12)}`,
      timestamp: new Date().toISOString(),
      endpoint: "character-check",
      operation: "AI Character Check",
      model,
      keyFingerprint,
      status: result.success ? "ok" : "error",
      httpStatus: response.status,
      durationMs,
      characterName: character.name,
      storyTitle,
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
        { error: "Gemini returned an unexpected JSON shape.", usageEvent },
        { status: 502 },
      );
    }

    return NextResponse.json({ result: result.data, model, usageEvent });
  } catch {
    const usageEvent: ApiUsageEvent = {
      id: `usage-${randomUUID().slice(0, 12)}`,
      timestamp: new Date().toISOString(),
      endpoint: "character-check",
      operation: "AI Character Check",
      model,
      keyFingerprint,
      status: "error",
      httpStatus: 0,
      durationMs: Math.max(1, Date.now() - startedAt),
      characterName: character.name,
      storyTitle,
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
      { error: "Could not reach Gemini API from the server.", usageEvent },
      { status: 502 },
    );
  }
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
