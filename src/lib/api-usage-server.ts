import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { ApiUsageEvent } from "@/lib/api-usage";

const USAGE_LOG_PATH = path.join(process.cwd(), ".story-time-usage.json");
const MAX_STORED_EVENTS = 1000;

interface UsageFilePayload {
  schemaVersion: 1;
  events: ApiUsageEvent[];
}

/**
 * Returns a non-reversible 8-char fingerprint of the configured API key so the UI
 * can show whether the key changed without ever sending raw key characters to the browser.
 */
export function computeKeyFingerprint(apiKey?: string | null): string {
  const trimmed = apiKey?.trim();
  if (!trimmed) return "unconfigured";
  const digest = createHash("sha256").update(trimmed).digest("hex");
  return `key#${digest.slice(0, 8)}`;
}

export async function readServerUsageEvents(): Promise<ApiUsageEvent[]> {
  try {
    const raw = await fs.readFile(USAGE_LOG_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<UsageFilePayload>;
    if (!Array.isArray(parsed.events)) return [];
    return parsed.events;
  } catch {
    return [];
  }
}

export async function appendServerUsageEvent(event: ApiUsageEvent): Promise<void> {
  try {
    const existing = await readServerUsageEvents();
    const next = [event, ...existing.filter((item) => item.id !== event.id)].slice(
      0,
      MAX_STORED_EVENTS,
    );
    const payload: UsageFilePayload = {
      schemaVersion: 1,
      events: next,
    };
    await fs.writeFile(USAGE_LOG_PATH, JSON.stringify(payload, null, 2), "utf8");
  } catch {
    // Ignore filesystem errors in read-only/serverless environments;
    // client localStorage still records the returned usageEvent.
  }
}

export async function clearServerUsageEvents(): Promise<void> {
  try {
    const payload: UsageFilePayload = {
      schemaVersion: 1,
      events: [],
    };
    await fs.writeFile(USAGE_LOG_PATH, JSON.stringify(payload, null, 2), "utf8");
  } catch {
    // Ignore filesystem errors in read-only environments.
  }
}
