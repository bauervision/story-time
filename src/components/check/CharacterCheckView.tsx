"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Quote,
  Scale,
  ShieldAlert,
  Sparkles,
  Wand2,
} from "lucide-react";
import { CharacterAvatar } from "@/components/codex/CharacterAvatar";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import type { ApiUsageEvent } from "@/lib/api-usage";
import { recordClientUsageEvent } from "@/lib/api-usage-client";
import { VERDICT_META } from "@/lib/constants";
import { ENNEAGRAM_TYPES, formatEnneagramBadge, formatEnneagramName } from "@/lib/enneagram";
import { getUpstreamNodes, orderNodesTopologically } from "@/lib/graph";
import { formatWorldSummaryForPrompt } from "@/lib/world";
import type { CharacterCheckRecord, CheckVerdict, StoryProject } from "@/types/story";

interface CharacterCheckViewProps {
  story: StoryProject;
  initialCharacterId: string | null;
  initialNodeId: string | null;
  onSaveCheck: (record: Omit<CharacterCheckRecord, "id" | "createdAt">) => void;
  onDeleteCheck: (checkId: string) => void;
  onJumpToNode: (nodeId: string) => void;
  onJumpToCharacter: (characterId: string) => void;
}

interface AiCritiqueResult {
  verdict: CheckVerdict;
  summary: string;
  supportingTraits: string[];
  frictionPoints: string[];
  likelyResponse: string;
  sampleDialogue: string;
}

const SAMPLE_PROMPTS = [
  "Hides a dangerous truth to shield someone they care about",
  "Loses their temper and confronts the antagonist in public",
  "Accepts a tempting compromise that violates their own code",
  "Walks away from the mission when the personal cost gets too high",
];

export function CharacterCheckView({
  story,
  initialCharacterId,
  initialNodeId,
  onSaveCheck,
  onDeleteCheck,
  onJumpToNode,
  onJumpToCharacter,
}: CharacterCheckViewProps) {
  const [characterId, setCharacterId] = useState<string>(
    initialCharacterId ?? story.characters[0]?.id ?? "",
  );
  const [nodeId, setNodeId] = useState<string>(initialNodeId ?? "");
  const [scenario, setScenario] = useState("");
  const [mobileCodexOpen, setMobileCodexOpen] = useState(false);

  // Structured manual verdict state
  const [manualVerdict, setManualVerdict] = useState<CheckVerdict>("tension");
  const [manualNote, setManualNote] = useState("");
  const [manualLikelyResponse, setManualLikelyResponse] = useState("");

  // AI critique state
  const [aiStatus, setAiStatus] = useState<{
    checked: boolean;
    configured: boolean;
    model: string;
  }>({ checked: false, configured: false, model: "gemini-2.5-flash" });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiCritiqueResult | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (initialCharacterId) setCharacterId(initialCharacterId);
  }, [initialCharacterId]);

  useEffect(() => {
    if (initialNodeId !== null) setNodeId(initialNodeId);
  }, [initialNodeId]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/character-check")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { aiConfigured?: boolean; model?: string } | null) => {
        if (!cancelled && data) {
          setAiStatus({
            checked: true,
            configured: Boolean(data.aiConfigured),
            model: data.model ?? "gemini-2.5-flash",
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAiStatus((prev) => ({ ...prev, checked: true, configured: false }));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const orderedNodes = useMemo(
    () => orderNodesTopologically(story.nodes, story.edges),
    [story.nodes, story.edges],
  );

  const selectedCharacter = useMemo(
    () => story.characters.find((c) => c.id === characterId) ?? story.characters[0] ?? null,
    [story.characters, characterId],
  );

  const selectedNode = useMemo(
    () => story.nodes.find((n) => n.id === nodeId) ?? null,
    [story.nodes, nodeId],
  );

  const upstreamNodes = useMemo(() => {
    if (!selectedNode) return [];
    return getUpstreamNodes(selectedNode.id, story.nodes, story.edges);
  }, [selectedNode, story.nodes, story.edges]);

  const currentBeat =
    selectedNode && selectedCharacter
      ? selectedNode.characterBeats[selectedCharacter.id]
      : undefined;

  async function runAiCritique() {
    if (!selectedCharacter || !scenario.trim()) return;
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    setSavedNotice(false);

    try {
      const enneaDef = selectedCharacter.enneagram?.type
        ? ENNEAGRAM_TYPES[selectedCharacter.enneagram.type]
        : null;
      const enneaBadge = formatEnneagramBadge(selectedCharacter.enneagram);
      const enneagramSummary = enneaDef
        ? `${enneaBadge} (${enneaDef.name}) — Core Motivation: ${enneaDef.coreMotivation} Core Fear: ${enneaDef.coreFear} Blind Spot: ${enneaDef.blindSpot}${selectedCharacter.enneagram.customNotes ? ` Story nuance: ${selectedCharacter.enneagram.customNotes}` : ""}`
        : "";

      const response = await fetch("/api/character-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyTitle: story.title,
          storyGenre: story.genre,
          worldSummary: formatWorldSummaryForPrompt(story.world),
          scenario: scenario.trim(),
          character: {
            name: selectedCharacter.name,
            role: selectedCharacter.role,
            gender: selectedCharacter.gender ?? "",
            archetype: selectedCharacter.archetype,
            enneagramSummary,
            traits: selectedCharacter.traits,
            temperament: selectedCharacter.temperament,
            coreDesire: selectedCharacter.coreDesire,
            deepFear: selectedCharacter.deepFear,
            moralCompass: selectedCharacter.moralCompass,
            underPressure: selectedCharacter.underPressure,
            linesNeverCrossed: selectedCharacter.linesNeverCrossed,
            voiceNotes: selectedCharacter.voiceNotes,
            sampleQuote: selectedCharacter.sampleQuote,
            arcStart: selectedCharacter.arcStart,
            arcMidpoint: selectedCharacter.arcMidpoint,
            arcEnd: selectedCharacter.arcEnd,
          },
          sceneContext: selectedNode
            ? {
                title: selectedNode.title,
                act: selectedNode.act,
                beatType: selectedNode.beatType,
                summary: selectedNode.summary,
                content: selectedNode.content,
                stateEntering: currentBeat?.stateEntering ?? "",
                arcShift: currentBeat?.arcShift ?? "",
              }
            : null,
          upstreamBeats: upstreamNodes.map((u) => ({
            title: u.title,
            summary: u.summary,
            arcShift: u.characterBeats[selectedCharacter.id]?.arcShift ?? "",
          })),
        }),
      });

      const payload = (await response.json()) as {
        result?: AiCritiqueResult;
        error?: string;
        usageEvent?: ApiUsageEvent;
      };

      if (payload.usageEvent) {
        recordClientUsageEvent(payload.usageEvent);
      }

      if (!response.ok || !payload.result) {
        setAiError(payload.error ?? "AI critique failed.");
        return;
      }

      setAiResult(payload.result);
    } catch {
      setAiError("Network error while calling /api/character-check.");
    } finally {
      setAiLoading(false);
    }
  }

  function handleSaveAiVerdict() {
    if (!selectedCharacter || !aiResult) return;
    onSaveCheck({
      characterId: selectedCharacter.id,
      nodeId: selectedNode?.id ?? null,
      scenario: scenario.trim(),
      verdict: aiResult.verdict,
      mode: "ai",
      summary: aiResult.summary,
      supportingTraits: aiResult.supportingTraits,
      frictionPoints: aiResult.frictionPoints,
      likelyResponse: aiResult.likelyResponse,
      sampleDialogue: aiResult.sampleDialogue,
    });
    setSavedNotice(true);
  }

  function handleSaveManualVerdict(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedCharacter || !scenario.trim()) return;
    onSaveCheck({
      characterId: selectedCharacter.id,
      nodeId: selectedNode?.id ?? null,
      scenario: scenario.trim(),
      verdict: manualVerdict,
      mode: "structured",
      summary: manualNote.trim() || VERDICT_META[manualVerdict].summaryText,
      supportingTraits: selectedCharacter.traits.slice(0, 3),
      frictionPoints: selectedCharacter.linesNeverCrossed
        ? [selectedCharacter.linesNeverCrossed]
        : [],
      likelyResponse: manualLikelyResponse.trim(),
      sampleDialogue: "",
    });
    setManualNote("");
    setManualLikelyResponse("");
    setSavedNotice(true);
  }

  if (story.characters.length === 0) {
    return (
      <div className="flex h-full items-center justify-center bg-[#090B10] p-8 text-center">
        <div className="max-w-md space-y-3">
          <Scale className="mx-auto h-8 w-8 text-indigo-400" />
          <h2 className="text-lg font-semibold text-slate-100">No Characters in Codex Yet</h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            Craft at least one character in the Character Codex so you can test whether they would
            actually respond a certain way in your scenes.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col lg:flex-row overflow-y-auto lg:overflow-hidden bg-[#090B10]">
      {/* Left Column: Scenario Builder & Check Controls */}
      <div className="flex w-full lg:h-full lg:w-[460px] shrink-0 flex-col border-b lg:border-b-0 lg:border-r border-[#1E2638] bg-[#0D111A] lg:overflow-y-auto p-4 sm:p-5 space-y-4 sm:space-y-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Scale className="h-4 w-4 text-indigo-400" />
              Would They Respond Like This?
            </h2>
            {aiStatus.checked && (
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                  aiStatus.configured
                    ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                    : "border-slate-600/40 bg-slate-800/60 text-slate-400"
                }`}
              >
                {aiStatus.configured ? `AI Ready (${aiStatus.model})` : "Structured Mode"}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400 leading-relaxed">
            Pressure-test any scene beat, reaction, or line of dialogue against your Character Codex
            and upstream plot flow.
          </p>
        </div>

        {/* Step 1: Character Picker */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            1. Character Under Review
          </label>
          <div className="flex flex-wrap gap-1.5">
            {story.characters.map((char) => {
              const active = selectedCharacter?.id === char.id;
              return (
                <button
                  key={char.id}
                  type="button"
                  onClick={() => {
                    setCharacterId(char.id);
                    setAiResult(null);
                    setSavedNotice(false);
                  }}
                  style={
                    active
                      ? {
                          borderColor: `${char.color}80`,
                          backgroundColor: `${char.color}1F`,
                        }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "text-white"
                      : "border-[#242E44] bg-[#121724] text-slate-400 hover:border-slate-500 hover:text-slate-200"
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: char.color }} />
                  {char.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Quick Peek of Character Guardrails right above the scenario input */}
        {selectedCharacter && (
          <div className="lg:hidden rounded-xl border border-[#222B3F] bg-[#111623]">
            <button
              type="button"
              onClick={() => setMobileCodexOpen((prev) => !prev)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-slate-200"
            >
              <span className="inline-flex items-center gap-2">
                <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
                Quick Peek: {selectedCharacter.name}&apos;s Guardrails
              </span>
              {mobileCodexOpen ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>
            {mobileCodexOpen && (
              <div className="border-t border-[#1E2638] px-3.5 py-3 space-y-1.5 text-xs text-slate-300">
                <p>
                  <span className="text-slate-400">Traits: </span>
                  {selectedCharacter.traits.join(" · ") || "None"}
                </p>
                {selectedCharacter.underPressure && (
                  <p>
                    <span className="text-amber-300/90">Under pressure: </span>
                    {selectedCharacter.underPressure}
                  </p>
                )}
                {selectedCharacter.linesNeverCrossed && (
                  <p className="text-rose-200/90">
                    <span className="text-rose-400">Won&apos;t cross: </span>
                    {selectedCharacter.linesNeverCrossed}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Optional Plot Node Context */}
        <div className="space-y-1.5">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            2. Plot Node Context (Optional)
          </label>
          <select
            value={nodeId}
            onChange={(e) => {
              setNodeId(e.target.value);
              setAiResult(null);
              setSavedNotice(false);
            }}
            className="w-full rounded-xl border border-[#242E44] bg-[#121724] px-3 py-2 text-xs text-slate-200 focus:border-indigo-400 focus:outline-none"
          >
            <option value="">General question (no specific plot node)</option>
            {orderedNodes.map((n) => (
              <option key={n.id} value={n.id}>
                [{n.act || n.beatType}] {n.title}
              </option>
            ))}
          </select>
          {selectedNode && upstreamNodes.length > 0 && (
            <p className="text-[11px] text-slate-400">
              Includes <span className="text-indigo-300 font-medium">{upstreamNodes.length}</span>{" "}
              upstream plot {upstreamNodes.length === 1 ? "beat" : "beats"} leading into this scene.
            </p>
          )}
        </div>

        {/* Step 3: Scenario / Proposed Reaction */}
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            3. Proposed Reaction, Choice, or Dialogue
          </label>
          <textarea
            rows={4}
            value={scenario}
            onChange={(e) => {
              setScenario(e.target.value);
              setSavedNotice(false);
            }}
            placeholder={`e.g. "When Julian offers ${selectedCharacter?.name ?? "her"} the Deputy Seal, she slams the ledger shut and threatens to expose him on the spot."`}
            className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3.5 py-2.5 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setScenario(sample)}
                className="rounded-lg border border-[#222B3F] bg-[#121724] px-2.5 py-1 text-[11px] text-slate-400 hover:border-indigo-400/50 hover:text-slate-200 transition-colors text-left"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>

        {/* Step 4A: AI Codex Critique Button */}
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-200">
              <Wand2 className="h-3.5 w-3.5" />
              AI Codex Critique (Gemini)
            </span>
            <button
              type="button"
              disabled={!scenario.trim() || aiLoading || !selectedCharacter}
              onClick={() => void runAiCritique()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-45 transition-colors"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Evaluating...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Run AI Check
                </>
              )}
            </button>
          </div>
          {!aiStatus.configured && aiStatus.checked && (
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Optional: Add{" "}
              <code className="rounded bg-[#0A0E17] px-1 py-0.5 font-mono text-[10px] text-indigo-200">
                GEMINI_API_KEY
              </code>{" "}
              to{" "}
              <code className="rounded bg-[#0A0E17] px-1 py-0.5 font-mono text-[10px] text-indigo-200">
                .env.local
              </code>{" "}
              and restart the dev server to enable AI critiques. You can log structured verdicts
              below anytime.
            </p>
          )}
          {aiError && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
              {aiError}
            </div>
          )}
        </div>

        {/* Step 4B: Structured Manual Verdict Logger */}
        <form
          onSubmit={handleSaveManualVerdict}
          className="rounded-xl border border-[#222B3F] bg-[#111623] p-3.5 space-y-3"
        >
          <span className="block text-xs font-semibold text-slate-200">
            Structured Codex Verdict (Always Available)
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(["aligned", "tension", "out_of_character"] as CheckVerdict[]).map((v) => {
              const meta = VERDICT_META[v];
              const active = manualVerdict === v;
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => setManualVerdict(v)}
                  className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors ${
                    active
                      ? meta.badgeClass
                      : "border-[#242E44] bg-[#0B0F18] text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
          <textarea
            rows={2}
            value={manualNote}
            onChange={(e) => setManualNote(e.target.value)}
            placeholder="Why does this fit or clash with their Codex guardrails?"
            className="w-full resize-none rounded-lg border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <input
            type="text"
            value={manualLikelyResponse}
            onChange={(e) => setManualLikelyResponse(e.target.value)}
            placeholder="Alternative beat or tell they'd show instead (optional)..."
            className="w-full rounded-lg border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            {savedNotice ? (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Saved to Check Log
              </span>
            ) : (
              <span className="text-[11px] text-slate-500">Links automatically to node</span>
            )}
            <button
              type="submit"
              disabled={!scenario.trim() || !selectedCharacter}
              className="rounded-lg border border-[#2B3752] bg-[#192136] px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-indigo-400 disabled:opacity-40 transition-colors shrink-0"
            >
              Log Verdict
            </button>
          </div>
        </form>
      </div>

      {/* Right Column: Live Codex Lens + AI Output + Saved Check History */}
      <div className="w-full lg:flex-1 lg:h-full lg:overflow-y-auto p-4 sm:p-6 space-y-5">
        {/* AI Critique Output Card (shown first when active so mobile users see it immediately) */}
        {aiResult && (
          <div className="rounded-2xl border border-indigo-400/40 bg-[#121829] p-4 sm:p-5 space-y-4 shadow-xl shadow-indigo-950/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-300" />
                <h3 className="text-sm font-semibold text-white">Gemini Codex Verdict</h3>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${VERDICT_META[aiResult.verdict].badgeClass}`}
                >
                  {VERDICT_META[aiResult.verdict].label}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSaveAiVerdict}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                Save to Check Log
              </button>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">{aiResult.summary}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3.5 space-y-1.5">
                <div className="font-semibold text-emerald-300">What Supports This</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-200">
                  {aiResult.supportingTraits.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 p-3.5 space-y-1.5">
                <div className="font-semibold text-amber-300">Friction / Codex Clashes</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-200">
                  {aiResult.frictionPoints.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl border border-[#242F49] bg-[#0B0F18] p-3.5 space-y-2">
              <div className="text-xs font-semibold text-indigo-300">
                Likely In-Character Reaction
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">{aiResult.likelyResponse}</p>
              {aiResult.sampleDialogue && (
                <div className="flex items-start gap-2 pt-2 border-t border-[#1D2537]">
                  <Quote className="h-3.5 w-3.5 text-indigo-400 shrink-0 mt-0.5" />
                  <p className="font-serif italic text-sm text-slate-100">
                    &ldquo;{aiResult.sampleDialogue}&rdquo;
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Live Codex Lens */}
        {selectedCharacter && (
          <div className="rounded-2xl border border-[#232D42] bg-[#101522] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <CharacterAvatar character={selectedCharacter} size="md" preferFullRes />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="truncate text-sm font-semibold text-slate-100">
                      {selectedCharacter.name} — Live Codex Lens
                    </h3>
                    {formatEnneagramName(selectedCharacter.enneagram) && (
                      <span
                        title={formatEnneagramBadge(selectedCharacter.enneagram) ?? undefined}
                        className="rounded bg-indigo-500/20 border border-indigo-400/30 px-1.5 py-0.5 text-[11px] font-medium text-indigo-200"
                      >
                        {formatEnneagramName(selectedCharacter.enneagram)}
                      </span>
                    )}
                  </div>
                  {selectedCharacter.enneagram?.type && (
                    <p className="text-[11px] text-slate-400 truncate">
                      Blind spot: {ENNEAGRAM_TYPES[selectedCharacter.enneagram.type].blindSpot}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onJumpToCharacter(selectedCharacter.id)}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200 shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Edit
              </button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3.5 space-y-2">
                <p className="text-slate-300">
                  <span className="font-semibold text-slate-400">Traits: </span>
                  {selectedCharacter.traits.join(" · ") || "None listed"}
                </p>
                <p className="text-slate-300">
                  <span className="font-semibold text-emerald-300/90">Desire: </span>
                  {selectedCharacter.coreDesire || "Unspecified"}
                </p>
                <p className="text-slate-300">
                  <span className="font-semibold text-rose-300/90">Deep Fear: </span>
                  {selectedCharacter.deepFear || "Unspecified"}
                </p>
                <p className="text-slate-300">
                  <span className="font-semibold text-slate-400">Moral Compass: </span>
                  {selectedCharacter.moralCompass || "Unspecified"}
                </p>
              </div>

              <div className="rounded-xl border border-[#1E263A] bg-[#0B0F18] p-3.5 space-y-2">
                <p className="text-slate-300">
                  <span className="font-semibold text-amber-300/90">Under Pressure: </span>
                  {selectedCharacter.underPressure || "Unspecified"}
                </p>
                <p className="text-rose-200/90">
                  <span className="font-semibold text-rose-400">Won&apos;t Cross: </span>
                  {selectedCharacter.linesNeverCrossed || "Unspecified"}
                </p>
                <p className="text-slate-300">
                  <span className="font-semibold text-slate-400">Voice: </span>
                  {selectedCharacter.voiceNotes || "Unspecified"}
                </p>
                {selectedCharacter.sampleQuote && (
                  <p className="font-serif italic text-slate-200 border-l-2 border-indigo-400/50 pl-2.5">
                    &ldquo;{selectedCharacter.sampleQuote}&rdquo;
                  </p>
                )}
              </div>
            </div>

            {selectedNode && (
              <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/8 p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-indigo-200 truncate">
                    Scene Context: {selectedNode.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpToNode(selectedNode.id)}
                    className="inline-flex items-center gap-0.5 text-[11px] text-indigo-300 hover:text-indigo-200 shrink-0"
                  >
                    Open
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                </div>
                {currentBeat?.stateEntering && (
                  <p className="text-slate-300">
                    <span className="text-slate-400">Entering state: </span>
                    {currentBeat.stateEntering}
                  </p>
                )}
                {upstreamNodes.length > 0 && (
                  <p className="text-slate-400">
                    <span className="text-slate-500">Upstream path: </span>
                    {upstreamNodes.map((u) => u.title).join(" -> ")}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Saved Check History */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Saved Consistency Checks ({story.checks.length})
            </h3>
          </div>

          {story.checks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#242E44] p-8 text-center text-xs text-slate-500">
              No saved character checks yet. Test a reaction above and log your verdict.
            </div>
          ) : (
            <div className="space-y-3">
              {story.checks.map((check) => {
                const char = story.characters.find((c) => c.id === check.characterId);
                const linkedNode = check.nodeId
                  ? story.nodes.find((n) => n.id === check.nodeId)
                  : null;
                const verdictMeta = VERDICT_META[check.verdict];
                const VerdictIcon =
                  check.verdict === "aligned"
                    ? CheckCircle2
                    : check.verdict === "tension"
                      ? AlertTriangle
                      : ShieldAlert;

                return (
                  <div
                    key={check.id}
                    className="rounded-2xl border border-[#222B3F] bg-[#101522] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: char?.color ?? "#94A3B8" }}
                        />
                        <span className="text-xs font-semibold text-slate-100">
                          {char?.name ?? "Character"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${verdictMeta.badgeClass}`}
                        >
                          <VerdictIcon className="h-3 w-3" />
                          {verdictMeta.label}
                        </span>
                        <span className="rounded bg-[#182032] px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-400">
                          {check.mode}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {linkedNode && (
                          <button
                            type="button"
                            onClick={() => onJumpToNode(linkedNode.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#263149] bg-[#141B2B] px-2 py-1 text-[11px] text-indigo-300 hover:border-indigo-400 transition-colors"
                          >
                            {linkedNode.title}
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                        <InlineConfirm
                          compact
                          title="Delete check record"
                          confirmLabel="Delete"
                          onConfirm={() => onDeleteCheck(check.id)}
                        />
                      </div>
                    </div>

                    <p className="text-xs italic text-slate-300">&ldquo;{check.scenario}&rdquo;</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{check.summary}</p>
                    {check.likelyResponse && (
                      <p className="rounded-lg border border-[#1E263A] bg-[#0B0F18] px-3 py-2 text-xs text-slate-300">
                        <span className="font-semibold text-indigo-300">Likely move: </span>
                        {check.likelyResponse}
                      </p>
                    )}
                    {check.sampleDialogue && (
                      <p className="font-serif italic text-sm text-slate-200 pl-3 border-l-2 border-indigo-400/50">
                        &ldquo;{check.sampleDialogue}&rdquo;
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
