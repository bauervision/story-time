import { NextResponse } from "next/server";
import { getModelPricing } from "@/lib/api-usage";
import {
  clearServerUsageEvents,
  computeKeyFingerprint,
  readServerUsageEvents,
} from "@/lib/api-usage-server";

const DEFAULT_IMAGE_MODEL = "gemini-2.5-flash-image";
const DEFAULT_TEXT_MODEL = "gemini-2.5-flash";

export async function GET() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const imageModel = process.env.GEMINI_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL;
  const textModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_TEXT_MODEL;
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
