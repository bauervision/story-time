"use client";

import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Cloud,
  CloudOff,
  Compass,
  Feather,
  GitBranch,
  Globe,
  Layers,
  Lightbulb,
  Palette,
  Scale,
  Sparkles,
  WifiOff,
} from "lucide-react";
import type { CloudSyncState } from "@/components/auth/AccountModal";
import type { AuthUserSummary } from "@/lib/firebase/auth";
import type { StoryProject, WorkspaceTab } from "@/types/story";

export interface OnboardingStartPayload {
  title: string;
  genre: string;
  premise: string;
  startTab: WorkspaceTab;
}

interface LandingPageProps {
  appVersion: string;
  personalStories: StoryProject[];
  activePersonalStory: StoryProject | null;
  user: AuthUserSummary | null;
  syncState: CloudSyncState;
  firebaseReady: boolean;
  isOnline: boolean;
  onStartStory: (payload: OnboardingStartPayload) => void;
  onResumeStory: (storyId: string) => void;
  onOpenExampleStory: () => void;
  onOpenAccountModal: () => void;
}

const GENRE_PRESETS = [
  "Sci-Fi",
  "Fantasy",
  "Mystery",
  "Thriller",
  "Literary",
  "Historical",
  "Horror",
  "Romance",
] as const;

interface WorkflowStage {
  id: WorkspaceTab;
  step: string;
  title: string;
  tagline: string;
  description: string;
  highlights: string[];
  accentText: string;
  accentBg: string;
  accentBorder: string;
  icon: typeof Lightbulb;
}

const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    id: "world",
    step: "01",
    title: "World",
    tagline: "Set planet, era, rules & auto-curated character options",
    description:
      "Design where and when your story lives — post-apocalyptic Earth, high fantasy realm, off-world colony, or gaslamp harbor. Your world automatically curates matching wardrobe & props in Character Look Studio and flags clashing attire.",
    highlights: [
      "10+ setting archetypes with era, planet, tech level & landmarks",
      "Curated wardrobe, props & lighting automatically flow to Character Look Studio",
      "Live conflict detection catches anachronisms & lets you mark intentional contrasts",
    ],
    accentText: "text-emerald-300",
    accentBg: "bg-emerald-500/15",
    accentBorder: "border-emerald-400/45",
    icon: Globe,
  },
  {
    id: "sparks",
    step: "02",
    title: "Brainstorm",
    tagline: "Throw out raw ideas & connect them like nodes",
    description:
      "Dump loose hooks, scenes, twists, and 'what ifs' onto an open canvas. Draw typed connections between ideas, then formulate any connected cluster straight into a Plot Flow beat.",
    highlights: [
      "Quick-throw capture bar drops Idea Nodes instantly",
      "Connect ideas with Leads To, Combines, Foreshadows, Conflicts, or What If?",
      "One-click Formulate Plot Point synthesizes linked ideas into a scene beat",
    ],
    accentText: "text-amber-300",
    accentBg: "bg-amber-500/15",
    accentBorder: "border-amber-400/45",
    icon: Lightbulb,
  },
  {
    id: "codex",
    step: "03",
    title: "Character Codex",
    tagline: "Enneagram psychology + versioned AI character looks",
    description:
      "Develop unforgettable cast members in order: Archetype, Gender, Role, and The Enneagram (core motivations, fears, and blind spots) — then craft and render versioned portraits you can remix across versions.",
    highlights: [
      "Full 9-type Enneagram with wings, instincts, blind spots & growth/stress arrows",
      "Gemini AI Look Studio saves every render (v1.0, v1.3, v2.3) in a visual archive",
      "Cross-version remixing: borrow hair from v1.3 and coat lighting from v2.3",
    ],
    accentText: "text-sky-300",
    accentBg: "bg-sky-500/15",
    accentBorder: "border-sky-400/45",
    icon: BookOpen,
  },
  {
    id: "flow",
    step: "04",
    title: "Plot Flow",
    tagline: "Visual story map & scene writing with cast context",
    description:
      "Sequence inciting incidents, midpoints, subplots, and what-if branches on an interactive diagram or mobile-friendly outline. Active character portraits and arc shifts stay right beside your draft.",
    highlights: [
      "Branching beat canvas with Auto-Layout and Outline view toggle",
      "Character Arc Spotlight highlights one character's thread across the whole story",
      "Write drafts inside each beat with live character guardrails beside you",
    ],
    accentText: "text-indigo-300",
    accentBg: "bg-indigo-500/15",
    accentBorder: "border-indigo-400/45",
    icon: GitBranch,
  },
  {
    id: "check",
    step: "05",
    title: "Character Check",
    tagline: "Pressure-test reactions against your Story Codex",
    description:
      "Ask 'Would they actually respond like this?' before committing to a scene. Run Gemini AI critiques or structured manual checks grounded in upstream beats, world rules, Enneagram blind spots, and hard red lines.",
    highlights: [
      "Loads upstream plot history, world context & entering state automatically",
      "Surfaces supporting traits, Codex clashes, and an in-character dialogue sample",
      "Logs verdicts directly onto the linked Plot Flow beat",
    ],
    accentText: "text-rose-300",
    accentBg: "bg-rose-500/15",
    accentBorder: "border-rose-400/45",
    icon: Scale,
  },
];

export function LandingPage({
  appVersion,
  personalStories,
  activePersonalStory,
  user,
  syncState,
  firebaseReady,
  isOnline,
  onStartStory,
  onResumeStory,
  onOpenExampleStory,
  onOpenAccountModal,
}: LandingPageProps) {
  const [selectedStageId, setSelectedStageId] = useState<WorkspaceTab>("sparks");
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("");
  const [premise, setPremise] = useState("");
  const [startTab, setStartTab] = useState<WorkspaceTab>("sparks");

  const activeStage = WORKFLOW_STAGES.find((s) => s.id === selectedStageId) ?? WORKFLOW_STAGES[0]!;
  const ActiveStageIcon = activeStage.icon;

  const hasExistingWork = Boolean(
    activePersonalStory &&
    (activePersonalStory.sparks.length > 0 ||
      activePersonalStory.characters.length > 0 ||
      activePersonalStory.nodes.length > 0 ||
      (activePersonalStory.title.trim() !== "" && activePersonalStory.title !== "Untitled Story")),
  );

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    onStartStory({
      title: title.trim() || "Untitled Story",
      genre: genre.trim(),
      premise: premise.trim(),
      startTab,
    });
  }

  return (
    <div className="relative flex h-[100dvh] w-screen flex-col overflow-y-auto lg:overflow-hidden bg-[#090B10] text-slate-100">
      {/* Subtle atmospheric studio backdrop glow */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-32 h-[420px] w-[420px] rounded-full bg-indigo-600/12 blur-[120px]" />
        <div className="absolute -bottom-44 -right-24 h-[440px] w-[440px] rounded-full bg-sky-500/10 blur-[120px]" />
      </div>

      {/* Top Header */}
      <header className="relative z-10 flex h-[56px] shrink-0 items-center justify-between gap-3 border-b border-[#1E2638] bg-[#0C1018]/90 px-4 sm:px-6 backdrop-blur">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 shadow-md shadow-indigo-950/60 shrink-0">
            <Feather className="h-4 w-4 text-white" />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-bold tracking-tight text-slate-100">Story Time</span>
            <span className="rounded-md border border-[#242E44] bg-[#131926] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              v{appVersion}
            </span>
            <span className="hidden md:inline text-xs text-slate-500">
              · Dark Writer&apos;s Room
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isOnline && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/15 px-2 py-1 text-[11px] font-medium text-amber-200">
              <WifiOff className="h-3 w-3" />
              <span className="hidden sm:inline">Offline</span>
            </span>
          )}

          <button
            type="button"
            onClick={onOpenExampleStory}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition-colors"
          >
            <Compass className="h-3.5 w-3.5" />
            Explore Example Story
          </button>

          <button
            type="button"
            onClick={onOpenAccountModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#242E44] bg-[#121724] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-400/60 transition-colors"
          >
            {user ? (
              <>
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-indigo-500/35 text-[10px] font-bold text-indigo-100">
                  {(user.displayName || user.email || "U").slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline">
                  {syncState === "synced" ? "Synced" : "Account"}
                </span>
              </>
            ) : (
              <>
                {firebaseReady ? (
                  <Cloud className="h-3.5 w-3.5 text-sky-400" />
                ) : (
                  <CloudOff className="h-3.5 w-3.5 text-slate-400" />
                )}
                <span className="hidden sm:inline">{firebaseReady ? "Sign In" : "Local"}</span>
              </>
            )}
          </button>

          {activePersonalStory && (
            <button
              type="button"
              onClick={() => onResumeStory(activePersonalStory.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              <span>{hasExistingWork ? "Open Studio" : "Enter Studio"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Main Centered Onboarding Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-5 lg:py-4">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left 7 Cols: Value Proposition + Interactive 4-Step Studio Tour */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-medium text-indigo-200">
                <Sparkles className="h-3 w-3 text-indigo-300" />
                Fiction Planning · Enneagram Codex · AI Character Looks
              </div>

              <h1 className="text-2xl sm:text-3xl xl:text-[38px] font-bold tracking-tight text-slate-50 leading-[1.15]">
                Turn rough sparks into{" "}
                <span className="font-serif italic font-normal text-indigo-300">
                  living characters
                </span>{" "}
                and clear plot.
              </h1>

              <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-400">
                Story Time is your quiet writer&apos;s room for building stories from the ground up
                — start with messy ideas, shape deep personalities with visual portraits, map every
                beat, and check whether your characters stay true to who they are.
              </p>
            </div>

            {/* Interactive 4-Module Tour Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  How Story Time Works — Click Any Stage
                </span>
                <span className="font-mono text-[10px] text-slate-500">5 Connected Modules</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {WORKFLOW_STAGES.map((stage) => {
                  const Icon = stage.icon;
                  const active = stage.id === activeStage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => {
                        setSelectedStageId(stage.id);
                        if (stage.id !== "check") {
                          setStartTab(stage.id);
                        }
                      }}
                      className={`group rounded-xl border p-3 text-left transition-all ${
                        active
                          ? `${stage.accentBorder} ${stage.accentBg} text-slate-100 shadow-lg`
                          : "border-[#1F283D] bg-[#0E131F] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <Icon
                          className={`h-4 w-4 ${active ? stage.accentText : "text-slate-400 group-hover:text-slate-200"}`}
                        />
                        <span className="font-mono text-[10px] opacity-70">{stage.step}</span>
                      </div>
                      <div className="text-xs font-semibold leading-tight">{stage.title}</div>
                    </button>
                  );
                })}
              </div>

              {/* Active Stage Detail Card */}
              <div className="rounded-2xl border border-[#222B3F] bg-[#0E1320]/95 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border ${activeStage.accentBorder} ${activeStage.accentBg}`}
                    >
                      <ActiveStageIcon className={`h-4 w-4 ${activeStage.accentText}`} />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100">
                          {activeStage.title}
                        </span>
                        <span className={`text-xs font-medium ${activeStage.accentText}`}>
                          — {activeStage.tagline}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">{activeStage.description}</p>

                <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {activeStage.highlights.map((item) => (
                    <li
                      key={item}
                      className="rounded-xl border border-[#1E263A] bg-[#0A0E17] px-3 py-2 text-[11px] leading-snug text-slate-300"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Guided "Start Your Story" Onboarding Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#263149] bg-[#101522] p-5 sm:p-6 shadow-2xl shadow-black/70 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-100">Start Your Story Fresh</h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Name your project or leave it blank — you can change everything anytime.
                  </p>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shrink-0">
                  Zero Dummy Data
                </span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="onboarding-story-title"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
                  >
                    Working Title
                  </label>
                  <input
                    id="onboarding-story-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. The Salt Choir, Untitled Draft..."
                    className="w-full rounded-xl border border-[#263149] bg-[#0B0F18] px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onboarding-story-genre"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
                  >
                    Genre / Tone
                  </label>
                  <input
                    id="onboarding-story-genre"
                    type="text"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder="Pick below or type your own..."
                    className="w-full rounded-xl border border-[#263149] bg-[#0B0F18] px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {GENRE_PRESETS.map((preset) => {
                      const active = genre.trim().toLowerCase() === preset.toLowerCase();
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setGenre(active ? "" : preset)}
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                            active
                              ? "border-indigo-400/60 bg-indigo-500/20 text-indigo-100"
                              : "border-[#222B3F] bg-[#0B0F18] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="onboarding-story-premise"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1"
                  >
                    First Idea or Premise (Optional)
                  </label>
                  <textarea
                    id="onboarding-story-premise"
                    rows={2}
                    value={premise}
                    onChange={(e) => setPremise(e.target.value)}
                    placeholder="Drop a rough 'what if?' — we'll place it as your first Brainstorm node..."
                    className="w-full resize-none rounded-xl border border-[#263149] bg-[#0B0F18] px-3.5 py-2 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Where Do You Want to Start?
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: "world", label: "World", icon: Globe },
                        { id: "sparks", label: "Brainstorm", icon: Lightbulb },
                        { id: "codex", label: "Characters", icon: BookOpen },
                        { id: "flow", label: "Plot Flow", icon: GitBranch },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = startTab === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setStartTab(opt.id)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-medium transition-colors ${
                            active
                              ? "border-indigo-400/65 bg-indigo-500/20 text-indigo-100"
                              : "border-[#222B3F] bg-[#0B0F18] text-slate-400 hover:border-[#32405E] hover:text-slate-200"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-indigo-500 hover:to-sky-500 transition-all shadow-lg shadow-indigo-950/50"
                >
                  <span>Start Writing in Studio</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {/* Resume Personal Work + On-Demand Example Story */}
              <div className="pt-3 border-t border-[#1E2638] space-y-2">
                {hasExistingWork && activePersonalStory && (
                  <button
                    type="button"
                    onClick={() => onResumeStory(activePersonalStory.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-3.5 py-2 text-left text-xs hover:bg-indigo-500/15 transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-indigo-100 truncate block">
                        Resume &ldquo;{activePersonalStory.title}&rdquo;
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {personalStories.length > 1
                          ? `${personalStories.length} personal stories saved locally`
                          : `${activePersonalStory.sparks.length} ideas · ${activePersonalStory.characters.length} cast · ${activePersonalStory.nodes.length} beats`}
                      </span>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-indigo-300 shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOpenExampleStory}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/8 px-3.5 py-2 text-left text-xs hover:border-amber-400/50 hover:bg-amber-500/14 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-amber-100">
                        Explore Example Story: &ldquo;The Glass Meridian&rdquo;
                      </span>
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                        Demo
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Tour a populated story without mixing demo data into your own work
                    </span>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Capabilities Bar */}
      <footer className="relative z-10 shrink-0 border-t border-[#1A2132] bg-[#0B0F17]/90 px-4 sm:px-6 py-2.5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5">
              <Brain className="h-3.5 w-3.5 text-indigo-400" />
              Enneagram 9-Type Psychology
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5 text-sky-400" />
              Versioned AI Portraits &amp; Remixing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-amber-400" />
              Node-to-Plot Brainstorming
            </span>
          </div>
          <span className="text-slate-500">
            Local-first private storage · Optional cloud sync · Offline PWA
          </span>
        </div>
      </footer>
    </div>
  );
}
