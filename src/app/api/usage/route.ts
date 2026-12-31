import { NextResponse } from "next/server";
import { getModelPricing } from "@/lib/api-usage";
import {
  clearServerUsageEvents,
  computeKeyFingerprint,
  readServerUsageEvents,
} from "@/lib/api-usage-server";

import { getConfiguredTextModel } from "@/lib/gemini-models";

const DEFAULT_IMAGE_MODEL = "gemini-2.5-flash-image";

export async function GET() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const imageModel = process.env.GEMINI_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL;
  const textModel = getConfiguredTextModel();
  const events = await readServerUsageEvents();

  return NextResponse.json({
    configured: Boolean(apiKey),
    keyFingerprint: apiKey ? computeKeyFingerprint(apiKey) : null,
    imageModel,
    imageModelUnitCostUsd: getModelPricing(imageModel).typicalUnitCostUsd,
    textModel,
    textModelUnitCostUsd: getModelPricing(textModel).typicalUnitCostUsd,
    events,
  });
}

export async function DELETE() {
  await clearServerUsageEvents();
  return NextResponse.json({ cleared: true });
}
