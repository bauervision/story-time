"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Download,
  Feather,
  GitBranch,
  Lightbulb,
  Plus,
  Scale,
  Settings2,
  Upload,
} from "lucide-react";
import packageJson from "../../package.json";
import { CharacterCheckView } from "@/components/check/CharacterCheckView";
import { CharacterCodexView } from "@/components/codex/CharacterCodexView";
import { PlotFlowView } from "@/components/flow/PlotFlowView";
import { IdeaSparksView } from "@/components/sparks/IdeaSparksView";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { Modal } from "@/components/ui/Modal";
import { CHARACTER_COLORS } from "@/lib/constants";
import { countWords } from "@/lib/graph";
import { createBlankStory, createInitialWorkspace } from "@/lib/starter-story";
import { loadWorkspace, parseImportedWorkspace, saveWorkspace } from "@/lib/storage";
import type {
  CharacterCheckRecord,
  CharacterProfile,
  EdgeKind,
  IdeaSpark,
  PlotEdge,
  PlotNode,
  StoryProject,
  StoryWorkspaceData,
  WorkspaceTab,
} from "@/types/story";

const APP_VERSION = packageJson.version;

export function StoryWorkspace() {
  const [workspace, setWorkspace] = useState<StoryWorkspaceData>(() => createInitialWorkspace());
  const [hydrated, setHydrated] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("flow");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [checkTarget, setCheckTarget] = useState<{
    characterId: string | null;
    nodeId: string | null;
  }>({ characterId: null, nodeId: null });

  // Header popover & modals
  const [storyMenuOpen, setStoryMenuOpen] = useState(false);
  const [newStoryOpen, setNewStoryOpen] = useState(false);
  const [storySettingsOpen, setStorySettingsOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  // Modal form states
  const [draftTitle, setDraftTitle] = useState("");
  const [draftGenre, setDraftGenre] = useState("");
  const [draftLogline, setDraftLogline] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loaded = loadWorkspace();
    setWorkspace(loaded);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveWorkspace(workspace);
  }, [workspace, hydrated]);

  useEffect(() => {
    if (!storyMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setStoryMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [storyMenuOpen]);

  const activeStory = useMemo(
    () => workspace.stories.find((s) => s.id === workspace.activeStoryId) ?? workspace.stories[0]!,
    [workspace],
  );

  const totalDraftWords = useMemo(
    () => activeStory.nodes.reduce((sum, node) => sum + countWords(node.content), 0),
    [activeStory.nodes],
  );

  const updateActiveStory = useCallback((updater: (story: StoryProject) => StoryProject) => {
    const now = new Date().toISOString();
    setWorkspace((prev) => ({
      ...prev,
      stories: prev.stories.map((story) =>
        story.id === prev.activeStoryId ? { ...updater(story), updatedAt: now } : story,
      ),
    }));
  }, []);

  // --- Story Management ---
  function handleSwitchStory(storyId: string) {
    setWorkspace((prev) => ({ ...prev, activeStoryId: storyId }));
    setSelectedNodeId(null);
    setSelectedCharacterId(null);
    setCheckTarget({ characterId: null, nodeId: null });
    setStoryMenuOpen(false);
  }

  function handleCreateStory(event: React.FormEvent) {
    event.preventDefault();
    const story = createBlankStory(draftTitle, draftGenre, draftLogline);
    setWorkspace((prev) => ({
      ...prev,
      activeStoryId: story.id,
      stories: [story, ...prev.stories],
    }));
    setDraftTitle("");
    setDraftGenre("");
    setDraftLogline("");
    setNewStoryOpen(false);
    setActiveTab("flow");
    setSelectedNodeId(story.nodes[0]?.id ?? null);
  }

  function openStorySettings() {
    setDraftTitle(activeStory.title);
    setDraftGenre(activeStory.genre);
    setDraftLogline(activeStory.logline);
    setStoryMenuOpen(false);
    setStorySettingsOpen(true);
  }

  function handleSaveStorySettings(event: React.FormEvent) {
    event.preventDefault();
    updateActiveStory((story) => ({
      ...story,
      title: draftTitle.trim() || story.title,
      genre: draftGenre.trim(),
      logline: draftLogline.trim(),
    }));
    setStorySettingsOpen(false);
  }

  function handleDeleteActiveStory() {
    if (workspace.stories.length <= 1) return;
    setWorkspace((prev) => {
      const remaining = prev.stories.filter((s) => s.id !== prev.activeStoryId);
      return {
        ...prev,
        activeStoryId: remaining[0]!.id,
        stories: remaining,
      };
    });
    setStorySettingsOpen(false);
    setSelectedNodeId(null);
    setSelectedCharacterId(null);
  }

  function handleExportWorkspace() {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `story-time-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setStoryMenuOpen(false);
  }

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const text = await file.text();
    const parsed = parseImportedWorkspace(text);
    if (!parsed.ok) {
      setImportError(parsed.error);
      return;
    }
    setWorkspace(parsed.data);
    setSelectedNodeId(null);
    setSelectedCharacterId(null);
    setImportModalOpen(false);
  }

  // --- Plot Nodes & Edges ---
  const handleAddNode = useCallback(
    (partial?: Partial<PlotNode>): string => {
      const now = new Date().toISOString();
      const id = `node-${crypto.randomUUID().slice(0, 8)}`;
      const newNode: PlotNode = {
        id,
        title: partial?.title ?? "New Plot Beat",
        beatType: partial?.beatType ?? "scene",
        act: partial?.act ?? "Act II",
        status: partial?.status ?? "idea",
        summary: partial?.summary ?? "",
        content: partial?.content ?? "",
        position: partial?.position ?? { x: 240, y: 200 },
        characterIds: partial?.characterIds ?? [],
        characterBeats: partial?.characterBeats ?? {},
        updatedAt: now,
      };
      updateActiveStory((story) => ({
        ...story,
        nodes: [...story.nodes, newNode],
      }));
      return id;
    },
    [updateActiveStory],
  );

  const handleUpdateNode = useCallback(
    (nodeId: string, patch: Partial<PlotNode>) => {
      const now = new Date().toISOString();
      updateActiveStory((story) => ({
        ...story,
        nodes: story.nodes.map((node) =>
          node.id === nodeId ? { ...node, ...patch, updatedAt: now } : node,
        ),
      }));
    },
    [updateActiveStory],
  );

  const handleMoveNodes = useCallback(
    (positions: Record<string, { x: number; y: number }>) => {
      updateActiveStory((story) => ({
        ...story,
        nodes: story.nodes.map((node) =>
          positions[node.id] ? { ...node, position: positions[node.id]! } : node,
        ),
      }));
    },
    [updateActiveStory],
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      updateActiveStory((story) => ({
        ...story,
        nodes: story.nodes.filter((n) => n.id !== nodeId),
        edges: story.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
        sparks: story.sparks.map((s) =>
          s.promotedNodeId === nodeId ? { ...s, promotedNodeId: null } : s,
        ),
        checks: story.checks.map((c) => (c.nodeId === nodeId ? { ...c, nodeId: null } : c)),
      }));
    },
    [updateActiveStory],
  );

  const handleAddEdge = useCallback(
    (source: string, target: string, kind: EdgeKind = "sequence", label = "") => {
      updateActiveStory((story) => {
        const duplicate = story.edges.some((e) => e.source === source && e.target === target);
        if (duplicate) return story;
        const edge: PlotEdge = {
          id: `edge-${crypto.randomUUID().slice(0, 8)}`,
          source,
          target,
          kind,
          label,
        };
        return { ...story, edges: [...story.edges, edge] };
      });
    },
    [updateActiveStory],
  );

  const handleUpdateEdge = useCallback(
    (edgeId: string, patch: Partial<PlotEdge>) => {
      updateActiveStory((story) => ({
        ...story,
        edges: story.edges.map((e) => (e.id === edgeId ? { ...e, ...patch } : e)),
      }));
    },
    [updateActiveStory],
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      updateActiveStory((story) => ({
        ...story,
        edges: story.edges.filter((e) => e.id !== edgeId),
      }));
    },
    [updateActiveStory],
  );

  // --- Characters ---
  const handleAddCharacter = useCallback((): string => {
    const now = new Date().toISOString();
    const id = `char-${crypto.randomUUID().slice(0, 8)}`;
    const color =
      CHARACTER_COLORS[activeStory.characters.length % CHARACTER_COLORS.length]?.hex ?? "#38BDF8";
    const profile: CharacterProfile = {
      id,
      name: "New Character",
      role: "supporting",
      color,
      archetype: "",
      traits: [],
      temperament: "",
      coreDesire: "",
      deepFear: "",
      moralCompass: "",
      underPressure: "",
      linesNeverCrossed: "",
      voiceNotes: "",
      sampleQuote: "",
      arcStart: "",
      arcMidpoint: "",
      arcEnd: "",
      relationships: [],
      notes: "",
      updatedAt: now,
    };
    updateActiveStory((story) => ({
      ...story,
      characters: [...story.characters, profile],
    }));
    return id;
  }, [activeStory.characters.length, updateActiveStory]);

  const handleUpdateCharacter = useCallback(
    (characterId: string, patch: Partial<CharacterProfile>) => {
      const now = new Date().toISOString();
      updateActiveStory((story) => ({
        ...story,
        characters: story.characters.map((c) =>
          c.id === characterId ? { ...c, ...patch, updatedAt: now } : c,
        ),
      }));
    },
    [updateActiveStory],
  );

  const handleDeleteCharacter = useCallback(
    (characterId: string) => {
      updateActiveStory((story) => ({
        ...story,
        characters: story.characters
          .filter((c) => c.id !== characterId)
          .map((c) => ({
            ...c,
            relationships: c.relationships.filter((r) => r.targetCharacterId !== characterId),
          })),
        nodes: story.nodes.map((node) => {
          const nextBeats = { ...node.characterBeats };
          delete nextBeats[characterId];
          return {
            ...node,
            characterIds: node.characterIds.filter((id) => id !== characterId),
            characterBeats: nextBeats,
          };
        }),
        sparks: story.sparks.map((s) => ({
          ...s,
          characterIds: s.characterIds.filter((id) => id !== characterId),
        })),
        checks: story.checks.filter((c) => c.characterId !== characterId),
      }));
    },
    [updateActiveStory],
  );

  // --- Idea Sparks ---
  const handleAddSpark = useCallback(
    (spark: Omit<IdeaSpark, "id" | "promotedNodeId" | "createdAt">) => {
      const entry: IdeaSpark = {
        ...spark,
        id: `spark-${crypto.randomUUID().slice(0, 8)}`,
        promotedNodeId: null,
        createdAt: new Date().toISOString(),
      };
      updateActiveStory((story) => ({
        ...story,
        sparks: [entry, ...story.sparks],
      }));
    },
    [updateActiveStory],
  );

  const handleQuickAddSpark = useCallback(
    (title: string) => {
      handleAddSpark({
        title,
        body: "",
        category: "plot",
        characterIds: [],
      });
    },
    [handleAddSpark],
  );

  const handleUpdateSpark = useCallback(
    (sparkId: string, patch: Partial<IdeaSpark>) => {
      updateActiveStory((story) => ({
        ...story,
        sparks: story.sparks.map((s) => (s.id === sparkId ? { ...s, ...patch } : s)),
      }));
    },
    [updateActiveStory],
  );

  const handleDeleteSpark = useCallback(
    (sparkId: string) => {
      updateActiveStory((story) => ({
        ...story,
        sparks: story.sparks.filter((s) => s.id !== sparkId),
      }));
    },
    [updateActiveStory],
  );

  const handlePromoteSpark = useCallback(
    (spark: IdeaSpark) => {
      const maxX = activeStory.nodes.reduce((acc, n) => Math.max(acc, n.position.x), 80);
      const newNodeId = handleAddNode({
        title: spark.title,
        beatType: spark.category === "twist" ? "twist" : "scene",
        summary: spark.body.slice(0, 160),
        content: spark.body,
        characterIds: spark.characterIds,
        position: { x: activeStory.nodes.length === 0 ? 120 : maxX + 340, y: 200 },
      });
      handleUpdateSpark(spark.id, { promotedNodeId: newNodeId });
      setActiveTab("flow");
      setSelectedNodeId(newNodeId);
    },
    [activeStory.nodes, handleAddNode, handleUpdateSpark],
  );

  // --- Character Checks ---
  const handleSaveCheck = useCallback(
    (record: Omit<CharacterCheckRecord, "id" | "createdAt">) => {
      const entry: CharacterCheckRecord = {
        ...record,
        id: `check-${crypto.randomUUID().slice(0, 8)}`,
        createdAt: new Date().toISOString(),
      };
      updateActiveStory((story) => ({
        ...story,
        checks: [entry, ...story.checks],
      }));
    },
    [updateActiveStory],
  );

  const handleDeleteCheck = useCallback(
    (checkId: string) => {
      updateActiveStory((story) => ({
        ...story,
        checks: story.checks.filter((c) => c.id !== checkId),
      }));
    },
    [updateActiveStory],
  );

  // --- Cross-view Navigation ---
  const handleLaunchCheck = useCallback((characterId: string, nodeId?: string) => {
    setCheckTarget({ characterId, nodeId: nodeId ?? null });
    setActiveTab("check");
  }, []);

  const handleJumpToNode = useCallback((nodeId: string) => {
    setSelectedNodeId(nodeId);
    setActiveTab("flow");
  }, []);

  const handleJumpToCharacter = useCallback((characterId: string) => {
    setSelectedCharacterId(characterId);
    setActiveTab("codex");
  }, []);

  const navTabs: Array<{
    id: WorkspaceTab;
    label: string;
    shortLabel: string;
    count: number;
    icon: typeof GitBranch;
  }> = [
    {
      id: "flow",
      label: "Plot Flow",
      shortLabel: "Flow",
      count: activeStory.nodes.length,
      icon: GitBranch,
    },
    {
      id: "codex",
      label: "Character Codex",
      shortLabel: "Codex",
      count: activeStory.characters.length,
      icon: BookOpen,
    },
    {
      id: "sparks",
      label: "Idea Sparks",
      shortLabel: "Sparks",
      count: activeStory.sparks.length,
      icon: Lightbulb,
    },
    {
      id: "check",
      label: "Character Check",
      shortLabel: "Check",
      count: activeStory.checks.length,
      icon: Scale,
    },
  ];

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#090B10] text-slate-100">
      {/* Top Studio Header */}
      <header className="flex h-[52px] sm:h-[54px] shrink-0 items-center justify-between gap-2 sm:gap-4 border-b border-[#1E2638] bg-[#0C1018] px-3 sm:px-4">
        {/* Left: Brand + Story Switcher */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 md:flex-initial">
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-sky-500 shadow-md shadow-indigo-950/50">
              <Feather className="h-4 w-4 text-white" />
            </div>
            <span className="hidden sm:inline text-sm font-bold tracking-tight text-slate-100">
              Story Time
            </span>
            <span className="hidden xl:inline rounded-md border border-[#242E44] bg-[#131926] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              v{APP_VERSION}
            </span>
          </div>

          <div className="hidden sm:block h-5 w-px bg-[#20283B] shrink-0" />

          {/* Story Switcher Popover */}
          <div className="relative min-w-0 flex-1 sm:flex-initial" ref={menuRef}>
            <button
              type="button"
              onClick={() => setStoryMenuOpen((prev) => !prev)}
              className="inline-flex w-full sm:w-auto items-center justify-between sm:justify-start gap-2 rounded-xl border border-[#232D42] bg-[#121724] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#364463] transition-colors sm:max-w-[240px]"
            >
              <span className="truncate font-semibold">{activeStory.title}</span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </button>

            {storyMenuOpen && (
              <div className="fixed sm:absolute left-3 sm:left-0 right-3 sm:right-auto top-[58px] sm:top-full sm:mt-2 z-50 sm:w-80 rounded-2xl border border-[#27324A] bg-[#101522] p-2.5 shadow-2xl shadow-black/80">
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Stories ({workspace.stories.length})
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">v{APP_VERSION}</span>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1">
                  {workspace.stories.map((story) => {
                    const active = story.id === activeStory.id;
                    return (
                      <button
                        key={story.id}
                        type="button"
                        onClick={() => handleSwitchStory(story.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors ${
                          active
                            ? "bg-indigo-500/20 text-indigo-100 border border-indigo-400/35"
                            : "text-slate-300 hover:bg-[#171E2E]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold">{story.title}</div>
                          <div className="truncate text-[11px] text-slate-400">
                            {story.genre || "Fiction"} · {story.nodes.length} beats ·{" "}
                            {story.characters.length} cast
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="my-2 h-px bg-[#1E2638]" />

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStoryMenuOpen(false);
                      setDraftTitle("");
                      setDraftGenre("");
                      setDraftLogline("");
                      setNewStoryOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/15 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    New Story Project
                  </button>
                  <button
                    type="button"
                    onClick={openStorySettings}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-xs text-slate-300 hover:bg-[#171E2E] transition-colors"
                  >
                    <Settings2 className="h-4 w-4 text-slate-400" />
                    Story Details & Logline
                  </button>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={handleExportWorkspace}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-[#222B3F] bg-[#0B0F18] px-2.5 py-2 text-xs font-medium text-slate-300 hover:border-indigo-400/50 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStoryMenuOpen(false);
                        setImportError(null);
                        setImportModalOpen(true);
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-[#222B3F] bg-[#0B0F18] px-2.5 py-2 text-xs font-medium text-slate-300 hover:border-indigo-400/50 transition-colors"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Import
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center: Desktop Workspace Tabs */}
        <nav
          aria-label="Story workspace views"
          className="hidden md:flex items-center gap-1 rounded-xl border border-[#1E2638] bg-[#111623] p-1"
        >
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 lg:px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-indigo-500/20 text-indigo-100 border border-indigo-400/35"
                    : "border border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{tab.label}</span>
                <span className="lg:hidden">{tab.shortLabel}</span>
                <span className="rounded bg-[#0A0E17] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right: Draft Stats */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#1E2638] bg-[#111623] px-2.5 py-1 font-mono text-[11px] text-slate-400">
            <span>{totalDraftWords.toLocaleString()}w</span>
            <span className="hidden xl:inline text-slate-600">·</span>
            <span className="hidden xl:inline text-emerald-400">Saved locally</span>
          </div>
        </div>
      </header>

      {/* Main Full-Viewport Workspace Surface */}
      <main className="flex-1 min-h-0 w-full overflow-hidden">
        {activeTab === "flow" && (
          <PlotFlowView
            story={activeStory}
            selectedNodeId={selectedNodeId}
            onSelectNode={setSelectedNodeId}
            onAddNode={handleAddNode}
            onUpdateNode={handleUpdateNode}
            onMoveNodes={handleMoveNodes}
            onDeleteNode={handleDeleteNode}
            onAddEdge={handleAddEdge}
            onUpdateEdge={handleUpdateEdge}
            onDeleteEdge={handleDeleteEdge}
            onQuickAddSpark={handleQuickAddSpark}
            onPromoteSpark={handlePromoteSpark}
            onLaunchCheck={handleLaunchCheck}
            onJumpToCharacter={handleJumpToCharacter}
          />
        )}

        {activeTab === "codex" && (
          <CharacterCodexView
            story={activeStory}
            selectedCharacterId={selectedCharacterId}
            onSelectCharacter={setSelectedCharacterId}
            onAddCharacter={handleAddCharacter}
            onUpdateCharacter={handleUpdateCharacter}
            onDeleteCharacter={handleDeleteCharacter}
            onLaunchCheck={handleLaunchCheck}
            onJumpToNode={handleJumpToNode}
          />
        )}

        {activeTab === "sparks" && (
          <IdeaSparksView
            story={activeStory}
            onAddSpark={handleAddSpark}
            onUpdateSpark={handleUpdateSpark}
            onDeleteSpark={handleDeleteSpark}
            onPromoteSpark={handlePromoteSpark}
            onJumpToNode={handleJumpToNode}
          />
        )}

        {activeTab === "check" && (
          <CharacterCheckView
            story={activeStory}
            initialCharacterId={checkTarget.characterId}
            initialNodeId={checkTarget.nodeId}
            onSaveCheck={handleSaveCheck}
            onDeleteCheck={handleDeleteCheck}
            onJumpToNode={handleJumpToNode}
            onJumpToCharacter={handleJumpToCharacter}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile workspace navigation"
        className="md:hidden shrink-0 border-t border-[#1E2638] bg-[#0C1018]/95 backdrop-blur pb-safe"
      >
        <div className="grid grid-cols-4 px-1.5 py-1.5 gap-1">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 min-h-[48px] transition-colors ${
                  active
                    ? "bg-indigo-500/20 text-indigo-200 border border-indigo-400/30"
                    : "text-slate-400 active:bg-[#141A29]"
                }`}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" />
                  {tab.count > 0 && (
                    <span className="absolute -right-3 -top-1.5 rounded-full bg-[#192136] border border-[#2B3754] px-1 font-mono text-[9px] leading-tight text-slate-300">
                      {tab.count}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-medium leading-none">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Shared Modal: New Story */}
      <Modal
        open={newStoryOpen}
        onClose={() => setNewStoryOpen(false)}
        title="Start a New Story"
        subtitle="Create a clean canvas, character codex, and spark inbox."
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setNewStoryOpen(false)}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-story-form"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              Create Story
            </button>
          </>
        }
      >
        <form id="new-story-form" onSubmit={handleCreateStory} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Story Title</label>
              <input
                type="text"
                required
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="e.g. The Salt Choir"
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Genre</label>
              <input
                type="text"
                value={draftGenre}
                onChange={(e) => setDraftGenre(e.target.value)}
                placeholder="Sci-Fi, Noir..."
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Logline / Premise (Optional)
            </label>
            <textarea
              rows={3}
              value={draftLogline}
              onChange={(e) => setDraftLogline(e.target.value)}
              placeholder="One or two sentences capturing the central hook..."
              className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
            />
          </div>
        </form>
      </Modal>

      {/* Shared Modal: Story Settings */}
      <Modal
        open={storySettingsOpen}
        onClose={() => setStorySettingsOpen(false)}
        title="Story Details"
        subtitle="Update your story title, genre, and premise."
        size="md"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <InlineConfirm
              label="Delete"
              confirmLabel="Confirm Delete"
              disabled={workspace.stories.length <= 1}
              title={
                workspace.stories.length <= 1
                  ? "Create another story before deleting this one"
                  : "Delete this story"
              }
              onConfirm={handleDeleteActiveStory}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStorySettingsOpen(false)}
                className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="story-settings-form"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
              >
                Save Changes
              </button>
            </div>
          </div>
        }
      >
        <form id="story-settings-form" onSubmit={handleSaveStorySettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Story Title</label>
              <input
                type="text"
                required
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Genre</label>
              <input
                type="text"
                value={draftGenre}
                onChange={(e) => setDraftGenre(e.target.value)}
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Logline</label>
            <textarea
              rows={3}
              value={draftLogline}
              onChange={(e) => setDraftLogline(e.target.value)}
              className="w-full resize-none rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-xs leading-relaxed text-slate-200 focus:border-indigo-400 focus:outline-none"
            />
          </div>
        </form>
      </Modal>

      {/* Shared Modal: Import Workspace JSON */}
      <Modal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import Story Time Backup"
        subtitle="Load a previously exported Story Time JSON workspace file."
        size="md"
        footer={
          <button
            type="button"
            onClick={() => setImportModalOpen(false)}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-400 leading-relaxed">
            Importing replaces your current local browser workspace. Export a backup first if you
            want to keep your current drafts.
          </p>
          <input
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e)}
            className="block w-full rounded-xl border border-[#242E44] bg-[#0B0F18] p-3 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-indigo-500"
          />
          {importError && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
              {importError}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
