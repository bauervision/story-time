import type { ApiUsageEvent } from "@/lib/api-usage";

const USAGE_STORAGE_KEY = "story-time:api-usage:v1";
const PREFS_STORAGE_KEY = "story-time:api-usage-prefs:v1";
const MAX_CLIENT_EVENTS = 1000;

export const API_USAGE_UPDATED_EVENT = "story-time:api-usage-updated";

export interface ApiUsagePrefs {
  budgetCapUsd: number;
  imageGenPaused: boolean;
}

const DEFAULT_PREFS: ApiUsagePrefs = {
  budgetCapUsd: 10,
  imageGenPaused: false,
};

function notifyUsageUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(API_USAGE_UPDATED_EVENT));
}

export function loadClientUsageEvents(): ApiUsageEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(USAGE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ApiUsageEvent[]) : [];
  } catch {
    return [];
  }
}

export function saveClientUsageEvents(events: ApiUsageEvent[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      USAGE_STORAGE_KEY,
      JSON.stringify(events.slice(0, MAX_CLIENT_EVENTS)),
    );
  } catch {
    // Ignore localStorage quota errors.
  }
}

export function mergeUsageEvents(
  primary: ApiUsageEvent[],
  secondary: ApiUsageEvent[],
): ApiUsageEvent[] {
  const map = new Map<string, ApiUsageEvent>();
  for (const ev of [...primary, ...secondary]) {
    if (!ev || typeof ev.id !== "string") continue;
    if (!map.has(ev.id)) {
      map.set(ev.id, ev);
    }
  }
  return Array.from(map.values())
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, MAX_CLIENT_EVENTS);
}

export function recordClientUsageEvent(event: ApiUsageEvent | null | undefined): void {
  if (!event || typeof window === "undefined") return;
  const existing = loadClientUsageEvents();
  const merged = mergeUsageEvents([event], existing);
  saveClientUsageEvents(merged);
  notifyUsageUpdated();
}

export function clearClientUsageEvents(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(USAGE_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  notifyUsageUpdated();
}

export function loadApiUsagePrefs(): ApiUsagePrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ApiUsagePrefs>;
    return {
      budgetCapUsd:
        typeof parsed.budgetCapUsd === "number" && parsed.budgetCapUsd > 0
          ? parsed.budgetCapUsd
          : DEFAULT_PREFS.budgetCapUsd,
      imageGenPaused: Boolean(parsed.imageGenPaused),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveApiUsagePrefs(patch: Partial<ApiUsagePrefs>): ApiUsagePrefs {
  const next: ApiUsagePrefs = {
    ...loadApiUsagePrefs(),
    ...patch,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors.
    }
    notifyUsageUpdated();
  }
  return next;
}
