import type { StoryProject } from "@/types/story";

export type ApiUsageEndpoint =
  "character-look" | "character-check" | "world-style-analyze" | "world-map";

export interface ApiUsageEvent {
  id: string;
  timestamp: string;
  endpoint: ApiUsageEndpoint;
  operation: string;
  model: string;
  keyFingerprint: string;
  status: "ok" | "error";
  httpStatus: number;
  durationMs: number;
  characterName?: string;
  storyTitle?: string;
  aspectRatio?: string;
  referenceImages?: number;
  promptTokens: number;
  outputTextTokens: number;
  outputImageTokens: number;
  thinkingTokens: number;
  totalTokens: number;
  imagesGenerated: number;
  estimatedCostUsd: number;
  costSource: "exact_tokens" | "fallback_estimate";
  errorMessage?: string;
}

export interface ModelPricingSpec {
  id: string;
  label: string;
  shortLabel: string;
  kind: "image" | "text";
  /** USD per 1,000,000 input tokens (text + reference images) */
  inputPerMillionUsd: number;
  /** USD per 1,000,000 output text + thinking tokens */
  outputTextPerMillionUsd: number;
  /** USD per 1,000,000 output image tokens (0 for text-only models) */
  outputImagePerMillionUsd: number;
  /** Default image output token count if API omits modality breakdown */
  defaultImageOutputTokens: number;
  /** Typical cost per single 1K/standard image or per Character Check */
  typicalUnitCostUsd: number;
  notes: string;
}

/**
 * Official Google AI Studio paid-tier reference rates (USD).
 * Actual billing depends on your Google AI Studio tier (free tier vs paid) and output resolution.
 */
export const MODEL_PRICING_CATALOG: ModelPricingSpec[] = [
  {
    id: "gemini-3-pro-image",
    label: "Gemini 3 Pro Image",
    shortLabel: "3 Pro Image",
    kind: "image",
    inputPerMillionUsd: 2.0,
    outputTextPerMillionUsd: 12.0,
    outputImagePerMillionUsd: 120.0,
    defaultImageOutputTokens: 1120,
    typicalUnitCostUsd: 0.134,
    notes: "Highest visual fidelity (~$0.134 per 1K/2K render; $2/1M in, $120/1M image out).",
  },
  {
    id: "gemini-3.1-flash-image-preview",
    label: "Gemini 3.1 Flash Image",
    shortLabel: "3.1 Flash Img",
    kind: "image",
    inputPerMillionUsd: 0.5,
    outputTextPerMillionUsd: 3.0,
    outputImagePerMillionUsd: 60.0,
    defaultImageOutputTokens: 1120,
    typicalUnitCostUsd: 0.067,
    notes: "Fast & ~50% cheaper (~$0.067 per 1K render; $0.50/1M in, $60/1M image out).",
  },
  {
    id: "gemini-2.5-flash-image",
    label: "Gemini 2.5 Flash Image",
    shortLabel: "2.5 Flash Img",
    kind: "image",
    inputPerMillionUsd: 0.3,
    outputTextPerMillionUsd: 2.5,
    outputImagePerMillionUsd: 30.0,
    defaultImageOutputTokens: 1290,
    typicalUnitCostUsd: 0.039,
    notes: "Legacy budget image tier (~$0.039 per render; $0.30/1M in, $30/1M image out).",
  },
  {
    id: "gemini-2.5-flash",
    label: "Gemini 2.5 Flash (Text)",
    shortLabel: "2.5 Flash",
    kind: "text",
    inputPerMillionUsd: 0.3,
    outputTextPerMillionUsd: 2.5,
    outputImagePerMillionUsd: 0,
    defaultImageOutputTokens: 0,
    typicalUnitCostUsd: 0.0012,
    notes: "Character Check text critiques (~$0.001 per check; $0.30/1M in, $2.50/1M out).",
  },
  {
    id: "gemini-2.5-pro",
    label: "Gemini 2.5 Pro (Text)",
    shortLabel: "2.5 Pro",
    kind: "text",
    inputPerMillionUsd: 1.25,
    outputTextPerMillionUsd: 10.0,
    outputImagePerMillionUsd: 0,
    defaultImageOutputTokens: 0,
    typicalUnitCostUsd: 0.005,
    notes: "Higher-reasoning text model (~$0.005 per check; $1.25/1M in, $10/1M out).",
  },
  {
    id: "gemini-2.0-flash",
    label: "Gemini 2.0 Flash (Text)",
    shortLabel: "2.0 Flash",
    kind: "text",
    inputPerMillionUsd: 0.1,
    outputTextPerMillionUsd: 0.4,
    outputImagePerMillionUsd: 0,
    defaultImageOutputTokens: 0,
    typicalUnitCostUsd: 0.0003,
    notes: "Ultra-low-cost text tier (~$0.0003 per check; $0.10/1M in, $0.40/1M out).",
  },
];

export function getModelPricing(modelId: string): ModelPricingSpec {
  const normalized = (modelId || "").trim().toLowerCase();

  // Exact match first
  const exact = MODEL_PRICING_CATALOG.find((m) => m.id.toLowerCase() === normalized);
  if (exact) return exact;

  // Pattern matching for preview/dated suffixes (e.g. gemini-3-pro-image-preview)
  if (normalized.includes("3-pro") && normalized.includes("image")) {
    return MODEL_PRICING_CATALOG[0]!;
  }
  if (normalized.includes("3.1-flash") && normalized.includes("image")) {
    return MODEL_PRICING_CATALOG[1]!;
  }
  if (normalized.includes("2.5-flash") && normalized.includes("image")) {
    return MODEL_PRICING_CATALOG[2]!;
  }
  if (normalized.includes("image")) {
    // Unknown image model — default conservatively to 3.1 Flash Image pricing
    return {
      ...MODEL_PRICING_CATALOG[1]!,
      id: modelId,
      label: modelId,
      shortLabel: modelId.replace(/^gemini-/, ""),
    };
  }
  if (
    normalized.includes("2.5-pro") ||
    normalized.includes("3-pro") ||
    normalized.includes("pro")
  ) {
    return {
      ...MODEL_PRICING_CATALOG[4]!,
      id: modelId,
      label: modelId,
      shortLabel: modelId.replace(/^gemini-/, ""),
    };
  }
  if (normalized.includes("2.0-flash")) {
    return MODEL_PRICING_CATALOG[5]!;
  }
  return {
    ...MODEL_PRICING_CATALOG[3]!,
    id: modelId || MODEL_PRICING_CATALOG[3]!.id,
    label: modelId || MODEL_PRICING_CATALOG[3]!.label,
    shortLabel: (modelId || "flash").replace(/^gemini-/, ""),
  };
}

interface GeminiModalityTokenDetail {
  modality?: unknown;
  tokenCount?: unknown;
}

interface GeminiUsageMetadata {
  promptTokenCount?: unknown;
  candidatesTokenCount?: unknown;
  thoughtsTokenCount?: unknown;
  totalTokenCount?: unknown;
  candidatesTokensDetails?: unknown;
}

function asNonNegativeInt(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
}

export function extractGeminiUsage(
  payload: unknown,
  model: string,
  imagesGenerated: number,
): {
  promptTokens: number;
  outputTextTokens: number;
  outputImageTokens: number;
  thinkingTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  costSource: "exact_tokens" | "fallback_estimate";
} {
  const pricing = getModelPricing(model);
  const rawMeta =
    payload && typeof payload === "object"
      ? ((payload as { usageMetadata?: GeminiUsageMetadata }).usageMetadata ?? null)
      : null;

  const promptTokens = asNonNegativeInt(rawMeta?.promptTokenCount);
  const candidatesTokens = asNonNegativeInt(rawMeta?.candidatesTokenCount);
  const thinkingTokens = asNonNegativeInt(rawMeta?.thoughtsTokenCount);
  const totalFromApi = asNonNegativeInt(rawMeta?.totalTokenCount);

  let outputImageTokens = 0;
  let outputTextTokens = 0;
  let hasModalityBreakdown = false;

  if (Array.isArray(rawMeta?.candidatesTokensDetails)) {
    for (const entry of rawMeta.candidatesTokensDetails as GeminiModalityTokenDetail[]) {
      const modality = typeof entry?.modality === "string" ? entry.modality.toUpperCase() : "";
      const count = asNonNegativeInt(entry?.tokenCount);
      if (modality === "IMAGE") {
        outputImageTokens += count;
        hasModalityBreakdown = true;
      } else if (count > 0) {
        outputTextTokens += count;
        hasModalityBreakdown = true;
      }
    }
  }

  let costSource: "exact_tokens" | "fallback_estimate" = "exact_tokens";

  if (!hasModalityBreakdown) {
    if (imagesGenerated > 0 && pricing.kind === "image") {
      if (candidatesTokens > 0) {
        // When Gemini returns candidatesTokenCount without modality split on an image call,
        // almost all candidate tokens are the generated image.
        outputImageTokens = candidatesTokens;
      } else {
        outputImageTokens = imagesGenerated * pricing.defaultImageOutputTokens;
        costSource = "fallback_estimate";
      }
    } else {
      outputTextTokens = candidatesTokens;
      if (promptTokens === 0 && candidatesTokens === 0) {
        costSource = "fallback_estimate";
      }
    }
  }

  const totalTokens =
    totalFromApi > 0
      ? totalFromApi
      : promptTokens + outputTextTokens + outputImageTokens + thinkingTokens;

  let estimatedCostUsd =
    (promptTokens / 1_000_000) * pricing.inputPerMillionUsd +
    ((outputTextTokens + thinkingTokens) / 1_000_000) * pricing.outputTextPerMillionUsd +
    (outputImageTokens / 1_000_000) * pricing.outputImagePerMillionUsd;

  if (estimatedCostUsd === 0 && imagesGenerated > 0 && pricing.kind === "image") {
    estimatedCostUsd = imagesGenerated * pricing.typicalUnitCostUsd;
    costSource = "fallback_estimate";
  }

  return {
    promptTokens,
    outputTextTokens,
    outputImageTokens,
    thinkingTokens,
    totalTokens,
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(6)),
    costSource,
  };
}

export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "$0.00";
  if (amount < 0.01) return `$${amount.toFixed(4)}`;
  if (amount < 10) return `$${amount.toFixed(3)}`;
  return `$${amount.toFixed(2)}`;
}

export function formatCompactUsd(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "$0.00";
  if (amount < 0.01) return "<$0.01";
  return `$${amount.toFixed(2)}`;
}

export function formatTokenCount(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) return "0";
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(2)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}k`;
  return String(Math.round(tokens));
}

export interface PriorWorkspaceRenderEstimate {
  untrackedRenderCount: number;
  estimatedCostUsd: number;
  byModel: Array<{ model: string; count: number; estimatedCostUsd: number }>;
}

/**
 * Inspects existing AI-generated character look versions already saved in the user's stories
 * that were created before live API usage telemetry was introduced, so the user gets an honest
 * picture of renders they already generated.
 */
export function scanPriorWorkspaceRenders(
  stories: StoryProject[],
  trackedEvents: ApiUsageEvent[],
): PriorWorkspaceRenderEstimate {
  const trackedLookTimestamps = trackedEvents
    .filter((e) => e.endpoint === "character-look" && e.status === "ok")
    .map((e) => Date.parse(e.timestamp))
    .filter((ms) => Number.isFinite(ms));

  const byModelMap = new Map<string, { count: number; cost: number }>();
  let untrackedRenderCount = 0;
  let estimatedCostUsd = 0;

  for (const story of stories) {
    if (story.isExample) continue;
    for (const char of story.characters) {
      for (const ver of char.lookVersions ?? []) {
        if (ver.source !== "ai") continue;
        const verMs = Date.parse(ver.createdAt);
        // If a tracked event occurred within +/- 25 seconds of this version's creation, assume already tracked
        const matchedTracked =
          Number.isFinite(verMs) &&
          trackedLookTimestamps.some((tMs) => Math.abs(tMs - verMs) < 25_000);
        if (matchedTracked) continue;

        const modelName = ver.model?.trim() || "gemini-2.5-flash-image";
        const pricing = getModelPricing(modelName);
        const unitCost = pricing.typicalUnitCostUsd;

        untrackedRenderCount += 1;
        estimatedCostUsd += unitCost;
        const existing = byModelMap.get(modelName) ?? { count: 0, cost: 0 };
        byModelMap.set(modelName, {
          count: existing.count + 1,
          cost: existing.cost + unitCost,
        });
      }
    }
  }

  return {
    untrackedRenderCount,
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(4)),
    byModel: Array.from(byModelMap.entries())
      .map(([model, info]) => ({
        model,
        count: info.count,
        estimatedCostUsd: Number(info.cost.toFixed(4)),
      }))
      .sort((a, b) => b.estimatedCostUsd - a.estimatedCostUsd),
  };
}
