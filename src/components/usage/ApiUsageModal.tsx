"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Download,
  ExternalLink,
  ImageIcon,
  KeyRound,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Scale,
} from "lucide-react";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { Modal } from "@/components/ui/Modal";
import type { ApiServerStatus } from "@/hooks/useApiUsage";
import {
  formatCompactUsd,
  formatTokenCount,
  formatUsd,
  getModelPricing,
  MODEL_PRICING_CATALOG,
  scanPriorWorkspaceRenders,
  type ApiUsageEvent,
} from "@/lib/api-usage";
import type { ApiUsagePrefs } from "@/lib/api-usage-client";
import type { StoryProject } from "@/types/story";

interface ApiUsageModalProps {
  open: boolean;
  onClose: () => void;
  stories: StoryProject[];
  events: ApiUsageEvent[];
  serverInfo: ApiServerStatus;
  prefs: ApiUsagePrefs;
  loading: boolean;
  onRefresh: () => void;
  onSetBudgetCap: (amountUsd: number) => void;
  onSetImageGenPaused: (paused: boolean) => void;
  onClearAll: () => Promise<void>;
}

type LogFilter = "all" | "images" | "text" | "errors";

const BUDGET_PRESETS = [2, 5, 10, 25];

function formatRelativeTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const diffSec = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function ApiUsageModal({
  open,
  onClose,
  stories,
  events,
  serverInfo,
  prefs,
  loading,
  onRefresh,
  onSetBudgetCap,
  onSetImageGenPaused,
  onClearAll,
}: ApiUsageModalProps) {
  const [filter, setFilter] = useState<LogFilter>("all");

  const stats = useMemo(() => {
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayCutoff = startOfToday.getTime();
    const sevenDaysCutoff = now - 7 * 24 * 60 * 60 * 1000;

    let todayCost = 0;
    let todayCalls = 0;
    let weekCost = 0;
    let weekCalls = 0;
    let totalCost = 0;
    let imageCalls = 0;
    let imageSuccess = 0;
    let imageCost = 0;
    let textCalls = 0;
    let textCost = 0;
    let errorCalls = 0;
    let promptTokens = 0;
    let outputImageTokens = 0;
    let outputTextTokens = 0;

    for (const ev of events) {
      const ts = Date.parse(ev.timestamp);
      const cost = Number.isFinite(ev.estimatedCostUsd) ? ev.estimatedCostUsd : 0;

      totalCost += cost;
      promptTokens += ev.promptTokens || 0;
      outputImageTokens += ev.outputImageTokens || 0;
      outputTextTokens += (ev.outputTextTokens || 0) + (ev.thinkingTokens || 0);

      if (ev.status === "error") errorCalls += 1;

      if (ev.endpoint === "character-look" || ev.endpoint === "world-map") {
        imageCalls += 1;
        imageCost += cost;
        if (ev.status === "ok" && ev.imagesGenerated > 0) imageSuccess += 1;
      } else {
        textCalls += 1;
        textCost += cost;
      }

      if (Number.isFinite(ts) && ts >= todayCutoff) {
        todayCost += cost;
        todayCalls += 1;
      }
      if (Number.isFinite(ts) && ts >= sevenDaysCutoff) {
        weekCost += cost;
        weekCalls += 1;
      }
    }

    return {
      todayCost,
      todayCalls,
      weekCost,
      weekCalls,
      totalCost,
      totalCalls: events.length,
      imageCalls,
      imageSuccess,
      imageCost,
      textCalls,
      textCost,
      errorCalls,
      promptTokens,
      outputImageTokens,
      outputTextTokens,
      avgImageCost: imageSuccess > 0 ? imageCost / imageSuccess : serverInfo.imageModelUnitCostUsd,
    };
  }, [events, serverInfo.imageModelUnitCostUsd]);

  const priorEstimate = useMemo(
    () => scanPriorWorkspaceRenders(stories, events),
    [stories, events],
  );

  const combinedTotalCost = stats.totalCost + priorEstimate.estimatedCostUsd;
  const combinedImageCount = stats.imageSuccess + priorEstimate.untrackedRenderCount;
  const budgetPct = Math.min(100, Math.round((combinedTotalCost / prefs.budgetCapUsd) * 100));
  const overBudget = combinedTotalCost >= prefs.budgetCapUsd;

  // Comparison volume: use user's actual render count if >= 5, otherwise show a 25-render projection
  const compareVolume = combinedImageCount >= 5 ? combinedImageCount : 25;
  const isProjectedVolume = combinedImageCount < 5;

  const activeImagePricing = getModelPricing(serverInfo.imageModel);
  const comparisonRows = useMemo(() => {
    const proImg = MODEL_PRICING_CATALOG[0]!;
    const flash31Img = MODEL_PRICING_CATALOG[1]!;
    const flash25Img = MODEL_PRICING_CATALOG[2]!;
    const flashText = MODEL_PRICING_CATALOG[3]!;
    return [
      {
        id: proImg.id,
        label: "Gemini 3 Pro Image",
        tag: "Highest Quality",
        unitCost: proImg.typicalUnitCostUsd,
        totalForVolume: compareVolume * proImg.typicalUnitCostUsd,
        active: activeImagePricing.id === proImg.id,
      },
      {
        id: flash31Img.id,
        label: "Gemini 3.1 Flash Image",
        tag: "~50% Cheaper",
        unitCost: flash31Img.typicalUnitCostUsd,
        totalForVolume: compareVolume * flash31Img.typicalUnitCostUsd,
        active: activeImagePricing.id === flash31Img.id,
      },
      {
        id: flash25Img.id,
        label: "Gemini 2.5 Flash Image",
        tag: "~71% Cheaper",
        unitCost: flash25Img.typicalUnitCostUsd,
        totalForVolume: compareVolume * flash25Img.typicalUnitCostUsd,
        active: activeImagePricing.id === flash25Img.id,
      },
      {
        id: "text-only",
        label: "Text-Only (Blueprints + Checks)",
        tag: "~99% Cheaper",
        unitCost: flashText.typicalUnitCostUsd,
        totalForVolume: compareVolume * flashText.typicalUnitCostUsd,
        active: prefs.imageGenPaused,
      },
    ];
  }, [activeImagePricing.id, compareVolume, prefs.imageGenPaused]);

  const filteredEvents = useMemo(() => {
    if (filter === "images")
      return events.filter((e) => e.endpoint === "character-look" || e.endpoint === "world-map");
    if (filter === "text")
      return events.filter((e) => e.endpoint !== "character-look" && e.endpoint !== "world-map");
    if (filter === "errors") return events.filter((e) => e.status === "error");
    return events;
  }, [events, filter]);

  function handleExportUsageJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      keyFingerprint: serverInfo.keyFingerprint,
      imageModel: serverInfo.imageModel,
      textModel: serverInfo.textModel,
      totals: {
        trackedCalls: stats.totalCalls,
        trackedEstimatedCostUsd: Number(stats.totalCost.toFixed(6)),
        priorUntrackedRenders: priorEstimate.untrackedRenderCount,
        priorEstimatedCostUsd: priorEstimate.estimatedCostUsd,
      },
      events,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `story-time-api-usage-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Gemini API Usage & Cost Analysis"
      subtitle="Live token & cost telemetry for your server-side GEMINI_API_KEY across Look Studio and Character Check."
      size="2xl"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportUsageJson}
              disabled={events.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#263149] bg-[#141A29] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-indigo-400/60 hover:text-white disabled:opacity-40 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export Log
            </button>
            {events.length > 0 && (
              <InlineConfirm
                compact
                label="Reset Log"
                confirmLabel="Clear All"
                onConfirm={() => void onClearAll()}
              />
            )}
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://aistudio.google.com/usage"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#263149] bg-[#141A29] px-3 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-400/60 hover:text-sky-200 transition-colors"
            >
              Google AI Studio Billing
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3.5">
        {/* Top Key & Model Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#222B3F] bg-[#0B0F18] px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-medium ${
                serverInfo.configured
                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-600/40 bg-slate-800/60 text-slate-400"
              }`}
            >
              <KeyRound className="h-3 w-3" />
              {serverInfo.configured
                ? `GEMINI_API_KEY Active (${serverInfo.keyFingerprint ?? "configured"})`
                : "No GEMINI_API_KEY Configured"}
            </span>
            <span className="rounded-md border border-indigo-400/30 bg-indigo-500/10 px-2 py-0.5 font-mono text-[11px] text-indigo-200">
              Image: {serverInfo.imageModel} (~{formatUsd(serverInfo.imageModelUnitCostUsd)}/img)
            </span>
            <span className="rounded-md border border-[#242E44] bg-[#121724] px-2 py-0.5 font-mono text-[11px] text-slate-300">
              Text: {serverInfo.textModel} (~{formatUsd(serverInfo.textModelUnitCostUsd)}/check)
            </span>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-[#263149] bg-[#141A29] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-indigo-400/60 hover:text-white transition-colors"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* 4 Compact KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-[#222B3F] bg-[#0D121E] p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Today (Live Tracked)
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold text-slate-100 font-mono">
                {formatUsd(stats.todayCost)}
              </span>
              <span className="text-[11px] text-slate-400">{stats.todayCalls} calls</span>
            </div>
            <div className="mt-1 text-[10px] text-slate-500">
              Last 7d: {formatUsd(stats.weekCost)} ({stats.weekCalls})
            </div>
          </div>

          <div className="rounded-xl border border-[#222B3F] bg-[#0D121E] p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Est. Total Spend
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold text-indigo-200 font-mono">
                {formatUsd(combinedTotalCost)}
              </span>
              <span className="text-[11px] text-slate-400">
                {combinedImageCount} img · {stats.textCalls} txt
              </span>
            </div>
            <div className="mt-1 text-[10px] text-slate-500">
              Avg ~{formatUsd(stats.avgImageCost)}/img
              {stats.errorCalls > 0 ? ` · ${stats.errorCalls} err` : ""}
            </div>
          </div>

          <div className="rounded-xl border border-[#222B3F] bg-[#0D121E] p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Tracked Tokens
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-lg font-bold text-slate-100 font-mono">
                {formatTokenCount(
                  stats.promptTokens + stats.outputImageTokens + stats.outputTextTokens,
                )}
              </span>
              <span className="text-[11px] text-slate-400">
                {formatTokenCount(stats.promptTokens)} in
              </span>
            </div>
            <div className="mt-1 text-[10px] text-slate-500">
              {formatTokenCount(stats.outputImageTokens)} img out ·{" "}
              {formatTokenCount(stats.outputTextTokens)} txt out
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              overBudget
                ? "border-rose-500/45 bg-rose-950/20"
                : budgetPct >= 75
                  ? "border-amber-500/40 bg-amber-950/15"
                  : "border-[#222B3F] bg-[#0D121E]"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Soft Budget Cap
              </span>
              <div className="flex items-center gap-1">
                {BUDGET_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => onSetBudgetCap(amt)}
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                      prefs.budgetCapUsd === amt
                        ? "bg-indigo-500/30 text-indigo-100 font-semibold"
                        : "text-slate-400 hover:bg-[#192136] hover:text-slate-200"
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#182032]">
              <div
                style={{ width: `${budgetPct}%` }}
                className={`h-full rounded-full transition-all ${
                  overBudget ? "bg-rose-400" : budgetPct >= 75 ? "bg-amber-400" : "bg-emerald-400"
                }`}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10px]">
              <span className={overBudget ? "text-rose-300 font-semibold" : "text-slate-400"}>
                {budgetPct}% of ${prefs.budgetCapUsd}
              </span>
              <button
                type="button"
                onClick={() => onSetImageGenPaused(!prefs.imageGenPaused)}
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-semibold transition-colors ${
                  prefs.imageGenPaused
                    ? "border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
                    : "border-[#2A354E] bg-[#141A29] text-slate-300 hover:border-amber-400/50 hover:text-amber-200"
                }`}
              >
                {prefs.imageGenPaused ? (
                  <>
                    <PlayCircle className="h-3 w-3" />
                    Resume Images
                  </>
                ) : (
                  <>
                    <PauseCircle className="h-3 w-3" />
                    Text-Only Mode
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Prior Untracked Renders Banner (honest estimate of renders generated before v0.10.0) */}
        {priorEstimate.untrackedRenderCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-[11px] text-amber-100">
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              Detected <strong>{priorEstimate.untrackedRenderCount}</strong> earlier AI renders
              already saved in your stories (~{formatUsd(priorEstimate.estimatedCostUsd)} est.
              across {priorEstimate.byModel.map((m) => `${m.count}× ${m.model}`).join(", ")}). All
              new calls log exact Gemini token counts below.
            </span>
          </div>
        )}

        {/* Two-Column Analysis Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Left: Model Cost Comparison & What-If */}
          <div className="lg:col-span-5 rounded-xl border border-[#222B3F] bg-[#0B0F18] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-100">
                Model Cost Comparison ({compareVolume}{" "}
                {isProjectedVolume ? "est. renders" : "your renders"})
              </h3>
              <span className="text-[10px] text-slate-500">Paid-tier rates</span>
            </div>

            <div className="space-y-1.5">
              {comparisonRows.map((row) => (
                <div
                  key={row.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                    row.active
                      ? "border-indigo-400/45 bg-indigo-500/12"
                      : "border-[#1D2538] bg-[#101522]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-semibold text-slate-100">{row.label}</span>
                      {row.active && (
                        <span className="rounded bg-indigo-500/30 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-100 shrink-0">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      ~{formatUsd(row.unitCost)}/call · {row.tag}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-bold text-slate-100">
                      {formatCompactUsd(row.totalForVolume)}
                    </div>
                    <div className="text-[9px] text-slate-500">for {compareVolume}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-[#1E2638] bg-[#0F1422] px-2.5 py-2 text-[11px] text-slate-400 leading-relaxed">
              <strong className="text-slate-200">Want lower cost without removing images?</strong>{" "}
              Set{" "}
              <code className="rounded bg-[#090C14] px-1 py-0.5 font-mono text-[10px] text-sky-300">
                GEMINI_IMAGE_MODEL=gemini-3.1-flash-image-preview
              </code>{" "}
              in <code className="font-mono text-[10px] text-slate-300">.env.local</code> (~50%
              cheaper than Pro), or toggle <strong>Text-Only Mode</strong> above to pause image
              calls anytime.
            </div>
          </div>

          {/* Right: Live API Call Log (internal scroll for unbounded list) */}
          <div className="lg:col-span-7 flex flex-col rounded-xl border border-[#222B3F] bg-[#0B0F18] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2638] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                <Activity className="h-3.5 w-3.5 text-indigo-400" />
                Live API Call Log ({filteredEvents.length})
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-[#1E2638] bg-[#101522] p-0.5 text-[10px]">
                {(
                  [
                    { id: "all", label: `All (${events.length})` },
                    { id: "images", label: `Images (${stats.imageCalls})` },
                    { id: "text", label: `Text (${stats.textCalls})` },
                    { id: "errors", label: `Errors (${stats.errorCalls})` },
                  ] as Array<{ id: LogFilter; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                      filter === tab.id
                        ? "bg-indigo-500/25 text-indigo-100"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[260px] overflow-y-auto divide-y divide-[#171E2E]">
              {filteredEvents.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-slate-500">
                  {events.length === 0
                    ? "No live API calls recorded yet since telemetry started. Generate a character look or run a Character Check to see exact token & cost metrics here."
                    : "No calls match this filter."}
                </div>
              ) : (
                filteredEvents.map((ev) => {
                  const isImage = ev.endpoint === "character-look" || ev.endpoint === "world-map";
                  return (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs hover:bg-[#101625] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                            ev.status === "error"
                              ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                              : isImage
                                ? "border-indigo-400/35 bg-indigo-500/15 text-indigo-300"
                                : "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                          }`}
                        >
                          {isImage ? (
                            <ImageIcon className="h-3 w-3" />
                          ) : (
                            <Scale className="h-3 w-3" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-medium text-slate-100">
                              {ev.operation}
                            </span>
                            {ev.characterName && (
                              <span className="truncate text-[10px] text-slate-400">
                                · {ev.characterName}
                              </span>
                            )}
                            {ev.status === "error" && (
                              <span className="rounded bg-rose-500/20 px-1 py-0.5 font-mono text-[9px] font-semibold text-rose-300 shrink-0">
                                {ev.errorMessage || `HTTP ${ev.httpStatus}`}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                            <span className="font-mono text-slate-400">
                              {getModelPricing(ev.model).shortLabel}
                            </span>
                            <span>·</span>
                            <span>
                              {formatTokenCount(ev.promptTokens)} in /{" "}
                              {formatTokenCount(
                                ev.outputImageTokens + ev.outputTextTokens + ev.thinkingTokens,
                              )}{" "}
                              out
                            </span>
                            <span>·</span>
                            <span>{(ev.durationMs / 1000).toFixed(1)}s</span>
                            <span>·</span>
                            <span>{formatRelativeTime(ev.timestamp)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className={`font-mono text-xs font-semibold ${
                            ev.status === "error" ? "text-slate-500" : "text-slate-100"
                          }`}
                        >
                          {formatUsd(ev.estimatedCostUsd)}
                        </div>
                        <div className="text-[9px] text-slate-500">
                          {ev.costSource === "exact_tokens" ? "exact tok" : "est."}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
