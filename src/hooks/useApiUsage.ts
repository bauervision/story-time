"use client";

import { useCallback, useEffect, useState } from "react";
import type { ApiUsageEvent } from "@/lib/api-usage";
import {
  API_USAGE_UPDATED_EVENT,
  clearClientUsageEvents,
  loadApiUsagePrefs,
  loadClientUsageEvents,
  mergeUsageEvents,
  saveApiUsagePrefs,
  saveClientUsageEvents,
  type ApiUsagePrefs,
} from "@/lib/api-usage-client";

export interface ApiServerStatus {
  checked: boolean;
  configured: boolean;
  keyFingerprint: string | null;
  imageModel: string;
  imageModelUnitCostUsd: number;
  textModel: string;
  textModelUnitCostUsd: number;
}

const INITIAL_SERVER_STATUS: ApiServerStatus = {
  checked: false,
  configured: false,
  keyFingerprint: null,
  imageModel: "gemini-2.5-flash-image",
  imageModelUnitCostUsd: 0.039,
  textModel: "gemini-2.5-flash",
  textModelUnitCostUsd: 0.0012,
};

export function useApiUsage() {
  const [events, setEvents] = useState<ApiUsageEvent[]>([]);
  const [serverInfo, setServerInfo] = useState<ApiServerStatus>(INITIAL_SERVER_STATUS);
  const [prefs, setPrefs] = useState<ApiUsagePrefs>(() => ({
    budgetCapUsd: 10,
    imageGenPaused: false,
  }));
  const [loading, setLoading] = useState(false);

  const syncFromLocalAndServer = useCallback(async (fetchServer: boolean) => {
    const localEvents = loadClientUsageEvents();
    setPrefs(loadApiUsagePrefs());
    setEvents(localEvents);

    if (!fetchServer) return;
    setLoading(true);
    try {
      const response = await fetch("/api/usage", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as {
        configured?: boolean;
        keyFingerprint?: string | null;
        imageModel?: string;
        imageModelUnitCostUsd?: number;
        textModel?: string;
        textModelUnitCostUsd?: number;
        events?: ApiUsageEvent[];
      };

      setServerInfo({
        checked: true,
        configured: Boolean(data.configured),
        keyFingerprint: data.keyFingerprint ?? null,
        imageModel: data.imageModel ?? INITIAL_SERVER_STATUS.imageModel,
        imageModelUnitCostUsd:
          typeof data.imageModelUnitCostUsd === "number"
            ? data.imageModelUnitCostUsd
            : INITIAL_SERVER_STATUS.imageModelUnitCostUsd,
        textModel: data.textModel ?? INITIAL_SERVER_STATUS.textModel,
        textModelUnitCostUsd:
          typeof data.textModelUnitCostUsd === "number"
            ? data.textModelUnitCostUsd
            : INITIAL_SERVER_STATUS.textModelUnitCostUsd,
      });

      const merged = mergeUsageEvents(data.events ?? [], loadClientUsageEvents());
      saveClientUsageEvents(merged);
      setEvents(merged);
    } catch {
      setServerInfo((prev) => ({ ...prev, checked: true }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void syncFromLocalAndServer(true);
    const onUpdated = () => {
      setEvents(loadClientUsageEvents());
      setPrefs(loadApiUsagePrefs());
    };
    window.addEventListener(API_USAGE_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(API_USAGE_UPDATED_EVENT, onUpdated);
  }, [syncFromLocalAndServer]);

  const setBudgetCapUsd = useCallback((budgetCapUsd: number) => {
    if (!Number.isFinite(budgetCapUsd) || budgetCapUsd <= 0) return;
    const next = saveApiUsagePrefs({ budgetCapUsd });
    setPrefs(next);
  }, []);

  const setImageGenPaused = useCallback((imageGenPaused: boolean) => {
    const next = saveApiUsagePrefs({ imageGenPaused });
    setPrefs(next);
  }, []);

  const clearAllUsage = useCallback(async () => {
    clearClientUsageEvents();
    setEvents([]);
    try {
      await fetch("/api/usage", { method: "DELETE" });
    } catch {
      // Ignore network errors when clearing server log.
    }
  }, []);

  const refresh = useCallback(() => {
    void syncFromLocalAndServer(true);
  }, [syncFromLocalAndServer]);

  return {
    events,
    serverInfo,
    prefs,
    loading,
    refresh,
    setBudgetCapUsd,
    setImageGenPaused,
    clearAllUsage,
  };
}
