"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BookOpen,
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  Compass,
  Download,
  Feather,
  GitBranch,
  Globe,
  Lightbulb,
  Map as MapIcon,
  Pencil,
  Plus,
  RefreshCw,
  Scale,
  Settings2,
  Share,
  Smartphone,
  Upload,
  WifiOff,
} from "lucide-react";
import packageJson from "../../package.json";
import { AccountModal, type CloudSyncState } from "@/components/auth/AccountModal";
import { BrainstormView, type FormulatePlotPayload } from "@/components/brainstorm/BrainstormView";
import { CharacterCheckView } from "@/components/check/CharacterCheckView";
import { CharacterCodexView } from "@/components/codex/CharacterCodexView";
import { PlotFlowView } from "@/components/flow/PlotFlowView";
import { WorldMapView } from "@/components/map/WorldMapView";
import { LandingPage, type OnboardingStartPayload } from "@/components/onboarding/LandingPage";
import { ApiUsageModal } from "@/components/usage/ApiUsageModal";
import { WorldDesignerView } from "@/components/world/WorldDesignerView";
import { InlineConfirm } from "@/components/ui/InlineConfirm";
import { Modal } from "@/components/ui/Modal";
import { useApiUsage } from "@/hooks/useApiUsage";
import { usePwaStatus } from "@/hooks/usePwaStatus";
import { formatCompactUsd, scanPriorWorkspaceRenders } from "@/lib/api-usage";
import { CHARACTER_COLORS } from "@/lib/constants";
import { createEmptyEnneagram, createEmptyLookSpec } from "@/lib/enneagram";
import { createEmptyWorld, isWorldConfigured, WORLD_PRESETS } from "@/lib/world";
import { subscribeToAuthState, type AuthUserSummary } from "@/lib/firebase/auth";
import { isFirebaseConfigured } from "@/lib/firebase/client";
import {
  bootstrapUserCloudWorkspace,
  deleteCloudStory,
  saveCloudActiveStoryId,
  saveCloudStory,
  saveCloudStyleReferences,
  subscribeUserStories,
  subscribeUserStyleReferences,
  uploadWorkspaceToCloud,
} from "@/lib/firebase/firestore-sync";
import { countWords } from "@/lib/graph";
import {
  createBlankStory,
  createInitialWorkspace,
  createStarterStory,
  EXAMPLE_STORY_ID,
} from "@/lib/starter-story";
import {
  dedupeStories,
  dedupeStyleReferences,
  loadStyleReferenceLibrary,
  loadWorkspace,
  parseImportedWorkspace,
  saveStyleReferenceLibrary,
  saveWorkspace,
} from "@/lib/storage";
import type {
  AccountStyleReference,
  BrainstormEdge,
  BrainstormEdgeKind,
  CharacterCheckRecord,
  CharacterProfile,
  EdgeKind,
  IdeaSpark,
  LookArtStyle,
  PlotEdge,
  PlotNode,
  StoryProject,
  StoryWorkspaceData,
  StoryWorld,
  WorldMapData,
  WorkspaceTab,
} from "@/types/story";

const APP_VERSION = packageJson.version;
const ONBOARDED_KEY = "story-time:onboarded:v1";

export function StoryWorkspace() {
  const [workspace, setWorkspace] = useState<StoryWorkspaceData>(() => createInitialWorkspace());
  const [accountStyleRefs, setAccountStyleRefs] = useState<AccountStyleReference[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [showLanding, setShowLanding] = useState(true);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("sparks");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(null);
  const [checkTarget, setCheckTarget] = useState<{
    characterId: string | null;
    nodeId: string | null;
  }>({ characterId: null, nodeId: null });
  const [mapFocusTarget, setMapFocusTarget] = useState<{
    mapNodeId?: string;
    regionId?: string;
  } | null>(null);

  // Auth & Cloud Sync state
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [syncState, setSyncState] = useState<CloudSyncState>("local");
  const [syncError, setSyncError] = useState<string | null>(null);

  // PWA & API Usage lifecycle state
  const pwa = usePwaStatus();
  const apiUsage = useApiUsage();

  // Header popover & modals
  const [storyMenuOpen, setStoryMenuOpen] = useState(false);
  const [renamingStory, setRenamingStory] = useState(false);
  const [inlineTitleDraft, setInlineTitleDraft] = useState("");
  const [newStoryOpen, setNewStoryOpen] = useState(false);
  const [storySettingsOpen, setStorySettingsOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [apiUsageModalOpen, setApiUsageModalOpen] = useState(false);

  // Modal form states
  const [draftTitle, setDraftTitle] = useState("");
  const [draftGenre, setDraftGenre] = useState("");
  const [draftLogline, setDraftLogline] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const workspaceRef = useRef<StoryWorkspaceData>(workspace);
  const styleRefsRef = useRef<AccountStyleReference[]>(accountStyleRefs);
  const cloudReadyRef = useRef(false);
  const pendingCloudTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  workspaceRef.current = workspace;
  styleRefsRef.current = accountStyleRefs;

  // Hydrate local-first storage immediately
  useEffect(() => {
    const loaded = loadWorkspace();
    setWorkspace(loaded);
    setAccountStyleRefs(loadStyleReferenceLibrary());
    try {
      const seen = window.localStorage.getItem(ONBOARDED_KEY) === "1";
      setShowLanding(!seen);
    } catch {
      setShowLanding(true);
    }
    setHydrated(true);
  }, []);

  function markOnboarded() {
    setShowLanding(false);
    try {
      window.localStorage.setItem(ONBOARDED_KEY, "1");
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }

  // Persist local cache on every workspace update
  useEffect(() => {
    if (!hydrated) return;
    saveWorkspace(workspace);
  }, [workspace, hydrated]);

  // Persist account style reference library locally
  useEffect(() => {
    if (!hydrated) return;
    saveStyleReferenceLibrary(accountStyleRefs);
  }, [accountStyleRefs, hydrated]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    if (!hydrated) return;
    return subscribeToAuthState((authUser) => {
      setUser(authUser);
      if (!authUser) {
        cloudReadyRef.current = false;
        setSyncState("local");
        setSyncError(null);
      }
    });
  }, [hydrated]);

  // Bootstrap and subscribe to isolated Firestore stories when signed in
  useEffect(() => {
    if (!hydrated || !user) return;
    let cancelled = false;
    let unsubscribeStories: (() => void) | null = null;
    let unsubscribeStyleRefs: (() => void) | null = null;
    const timersMap = pendingCloudTimers.current;

    setSyncState("syncing");
    setSyncError(null);

    bootstrapUserCloudWorkspace(user.uid, workspaceRef.current, styleRefsRef.current)
      .then((bootstrapped) => {
        if (cancelled) return;
        cloudReadyRef.current = true;
        setWorkspace({
          schemaVersion: 1,
          activeStoryId: bootstrapped.activeStoryId,
          stories: bootstrapped.stories,
        });
        setAccountStyleRefs(bootstrapped.styleReferences);
        setSyncState(pwa.isOnline ? "synced" : "offline");

        unsubscribeStyleRefs = subscribeUserStyleReferences(user.uid, (cloudRefs) => {
          if (cancelled) return;
          setAccountStyleRefs(cloudRefs);
        });

        unsubscribeStories = subscribeUserStories(
          user.uid,
          ({ stories, hasPendingWrites }) => {
            if (cancelled || stories.length === 0) return;
            setWorkspace((prev) => {
              const nextActive = stories.some((s) => s.id === prev.activeStoryId)
                ? prev.activeStoryId
                : stories[0]!.id;
              return {
                schemaVersion: 1,
                activeStoryId: nextActive,
                stories,
              };
            });
            setSyncState(
              !window.navigator.onLine ? "offline" : hasPendingWrites ? "syncing" : "synced",
            );
            setSyncError(null);
          },
          (message) => {
            if (cancelled) return;
            setSyncError(message);
            setSyncState("error");
          },
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message =
          error instanceof Error
            ? error.message
            : "Could not connect to Firestore. Verify security rules for storyTimeUsers.";
        setSyncError(message);
        setSyncState("error");
      });

    return () => {
      cancelled = true;
      cloudReadyRef.current = false;
      unsubscribeStories?.();
      unsubscribeStyleRefs?.();
      for (const timer of timersMap.values()) {
        clearTimeout(timer);
      }
      timersMap.clear();
    };
  }, [hydrated, user, pwa.isOnline]);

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

  const apiUsageSummary = useMemo(() => {
    const trackedCost = apiUsage.events.reduce(
      (sum, ev) => sum + (Number.isFinite(ev.estimatedCostUsd) ? ev.estimatedCostUsd : 0),
      0,
    );
    const prior = scanPriorWorkspaceRenders(workspace.stories, apiUsage.events);
    const totalCost = trackedCost + prior.estimatedCostUsd;
    const totalHits = apiUsage.events.length + prior.untrackedRenderCount;
    const budgetPct = Math.min(100, Math.round((totalCost / apiUsage.prefs.budgetCapUsd) * 100));
    return {
      totalCost,
      totalHits,
      overBudget: totalCost >= apiUsage.prefs.budgetCapUsd,
      nearBudget: budgetPct >= 75,
    };
  }, [apiUsage.events, apiUsage.prefs.budgetCapUsd, workspace.stories]);

  const scheduleCloudStorySave = useCallback(
    (story: StoryProject) => {
      if (!user || !cloudReadyRef.current) return;
      if (story.isExample || story.id === EXAMPLE_STORY_ID) return;
      const existing = pendingCloudTimers.current.get(story.id);
      if (existing) clearTimeout(existing);

      setSyncState(window.navigator.onLine ? "syncing" : "offline");
      const uid = user.uid;
      const timer = setTimeout(() => {
        pendingCloudTimers.current.delete(story.id);
        saveCloudStory(uid, story)
          .then(() => {
            setSyncState(window.navigator.onLine ? "synced" : "offline");
            setSyncError(null);
          })
          .catch((error: unknown) => {
            setSyncError(error instanceof Error ? error.message : "Failed to save story to cloud.");
            setSyncState("error");
          });
      }, 650);

      pendingCloudTimers.current.set(story.id, timer);
    },
    [user],
  );

  const updateActiveStory = useCallback(
    (updater: (story: StoryProject) => StoryProject) => {
      const now = new Date().toISOString();
      setWorkspace((prev) => {
        let updatedStory: StoryProject | null = null;
        const nextStories = prev.stories.map((story) => {
          if (story.id !== prev.activeStoryId) return story;
          updatedStory = { ...updater(story), updatedAt: now };
          return updatedStory;
        });
        if (updatedStory) {
          scheduleCloudStorySave(updatedStory);
        }
        return { ...prev, stories: nextStories };
      });
    },
    [scheduleCloudStorySave],
  );

  // --- Story Management ---
  function handleSwitchStory(storyId: string) {
    setWorkspace((prev) => ({ ...prev, activeStoryId: storyId }));
    if (user && cloudReadyRef.current) {
      void saveCloudActiveStoryId(user.uid, storyId).catch(() => {});
    }
    setSelectedNodeId(null);
    setSelectedCharacterId(null);
    setCheckTarget({ characterId: null, nodeId: null });
    setStoryMenuOpen(false);
  }

  function handleCreateStory(event: React.FormEvent) {
    event.preventDefault();
    let title = draftTitle.trim();
    if (!title) {
      const existingTitles = new Set(workspace.stories.map((s) => s.title.toLowerCase()));
      if (!existingTitles.has("untitled story")) {
        title = "Untitled Story";
      } else {
        let n = 2;
        while (existingTitles.has(`untitled story ${n}`)) n += 1;
        title = `Untitled Story ${n}`;
      }
    }
    const story = createBlankStory(title, draftGenre, draftLogline);
    setWorkspace((prev) => ({
      ...prev,
      activeStoryId: story.id,
      stories: [story, ...prev.stories],
    }));
    if (user && cloudReadyRef.current) {
      scheduleCloudStorySave(story);
      void saveCloudActiveStoryId(user.uid, story.id).catch(() => {});
    }
    setDraftTitle("");
    setDraftGenre("");
    setDraftLogline("");
    setNewStoryOpen(false);
    setActiveTab("sparks");
    setSelectedNodeId(null);
    setSelectedCharacterId(null);
  }

  function handleOpenExampleStory() {
    markOnboarded();
    const existing = workspace.stories.find((s) => s.isExample || s.id === EXAMPLE_STORY_ID);
    if (existing) {
      handleSwitchStory(existing.id);
      return;
    }
    const example = createStarterStory();
    setWorkspace((prev) => ({
      ...prev,
      activeStoryId: example.id,
      stories: dedupeStories([...prev.stories, example]),
    }));
    setSelectedNodeId(null);
    setSelectedCharacterId(null);
    setCheckTarget({ characterId: null, nodeId: null });
    setStoryMenuOpen(false);
  }

  function handleOnboardingStartStory(payload: OnboardingStartPayload) {
    const now = new Date().toISOString();
    const firstSpark: IdeaSpark | null = payload.premise
      ? {
          id: `spark-${crypto.randomUUID().slice(0, 8)}`,
          title:
            payload.premise.length > 72
              ? `${payload.premise.slice(0, 69).trim()}...`
              : payload.premise,
          body: payload.premise,
          category: "plot",
          characterIds: [],
          position: { x: 100, y: 110 },
          promotedNodeId: null,
          createdAt: now,
        }
      : null;

    // If there is an untouched blank "Untitled Story", populate it in-place rather than leaving an orphan
    const untouchedBlank = workspace.stories.find(
      (s) =>
        !s.isExample &&
        s.id !== EXAMPLE_STORY_ID &&
        s.title === "Untitled Story" &&
        s.nodes.length === 0 &&
        s.characters.length === 0 &&
        s.sparks.length === 0,
    );

    const firstCharId =
      payload.startTab === "codex" ? `char-${crypto.randomUUID().slice(0, 8)}` : null;
    const starterCharacter: CharacterProfile | null = firstCharId
      ? {
          id: firstCharId,
          name: "",
          role: "protagonist",
          gender: "",
          color: CHARACTER_COLORS[0].hex,
          archetype: "",
          enneagram: createEmptyEnneagram(),
          lookSpec: { ...createEmptyLookSpec(), backgroundMode: "no_background" },
          lookVersions: [],
          activeLookVersionId: null,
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
        }
      : null;

    if (untouchedBlank) {
      const updated: StoryProject = {
        ...untouchedBlank,
        title: payload.title,
        genre: payload.genre,
        logline: payload.premise,
        sparks: firstSpark ? [firstSpark] : [],
        characters: starterCharacter ? [starterCharacter] : [],
        updatedAt: now,
      };
      setWorkspace((prev) => ({
        ...prev,
        activeStoryId: updated.id,
        stories: prev.stories.map((s) => (s.id === updated.id ? updated : s)),
      }));
      if (user && cloudReadyRef.current) {
        scheduleCloudStorySave(updated);
        void saveCloudActiveStoryId(user.uid, updated.id).catch(() => {});
      }
    } else {
      const created = createBlankStory(payload.title, payload.genre, payload.premise);
      const populated: StoryProject = {
        ...created,
        sparks: firstSpark ? [firstSpark] : [],
        characters: starterCharacter ? [starterCharacter] : [],
      };
      setWorkspace((prev) => ({
        ...prev,
        activeStoryId: populated.id,
        stories: [populated, ...prev.stories],
      }));
      if (user && cloudReadyRef.current) {
        scheduleCloudStorySave(populated);
        void saveCloudActiveStoryId(user.uid, populated.id).catch(() => {});
      }
    }

    markOnboarded();
    setActiveTab(payload.startTab);
    setSelectedNodeId(null);
    setSelectedCharacterId(firstCharId);
    setCheckTarget({ characterId: null, nodeId: null });
  }

  function handleResumeFromLanding(storyId: string) {
    markOnboarded();
    handleSwitchStory(storyId);
  }

  function handleSwitchToFreshOrCreate() {
    const personal = workspace.stories.find((s) => !s.isExample && s.id !== EXAMPLE_STORY_ID);
    if (personal) {
      handleSwitchStory(personal.id);
      return;
    }
    const fresh = createBlankStory("Untitled Story", "", "");
    setWorkspace((prev) => ({
      ...prev,
      activeStoryId: fresh.id,
      stories: [fresh, ...prev.stories],
    }));
    if (user && cloudReadyRef.current) {
      scheduleCloudStorySave(fresh);
      void saveCloudActiveStoryId(user.uid, fresh.id).catch(() => {});
    }
    setActiveTab("sparks");
    setSelectedNodeId(null);
    setSelectedCharacterId(null);
    setStoryMenuOpen(false);
  }

  function openStorySettings() {
    setDraftTitle(activeStory.title);
    setDraftGenre(activeStory.genre);
    setDraftLogline(activeStory.logline);
    setStoryMenuOpen(false);
    setStorySettingsOpen(true);
  }

  function startInlineStoryRename() {
    if (viewingExample) return;
    setStoryMenuOpen(false);
    setInlineTitleDraft(activeStory.title);
    setRenamingStory(true);
  }

  function commitInlineStoryRename() {
    const trimmed = inlineTitleDraft.trim();
    if (trimmed && trimmed !== activeStory.title) {
      updateActiveStory((story) => ({
        ...story,
        title: trimmed,
      }));
    }
    setRenamingStory(false);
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
    const deletedId = activeStory.id;
    const remaining = workspace.stories.filter((s) => s.id !== deletedId);
    const nextActiveId = remaining[0]!.id;

    setWorkspace({
      schemaVersion: 1,
      activeStoryId: nextActiveId,
      stories: remaining,
    });
    if (user && cloudReadyRef.current) {
      void deleteCloudStory(user.uid, deletedId).catch(() => {});
      void saveCloudActiveStoryId(user.uid, nextActiveId).catch(() => {});
    }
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
    if (user && cloudReadyRef.current) {
      setSyncState("syncing");
      void uploadWorkspaceToCloud(user.uid, parsed.data)
        .then(() => setSyncState("synced"))
        .catch(() => setSyncState("error"));
    }
    setSelectedNodeId(null);
    setSelectedCharacterId(null);
    setImportModalOpen(false);
  }

  async function handleForceSyncNow() {
    if (!user) return;
    setSyncState("syncing");
    setSyncError(null);
    await uploadWorkspaceToCloud(user.uid, workspaceRef.current, styleRefsRef.current);
    setSyncState(window.navigator.onLine ? "synced" : "offline");
  }

  async function handleInstallAction() {
    setStoryMenuOpen(false);
    if (pwa.canInstallNative) {
      await pwa.triggerInstall();
      return;
    }
    setInstallModalOpen(true);
  }

  // --- World Designer ---
  const handleUpdateWorld = useCallback(
    (patch: Partial<StoryWorld>) => {
      const now = new Date().toISOString();
      updateActiveStory((story) => {
        const nextWorld: StoryWorld = {
          ...(story.world ?? createEmptyWorld()),
          ...patch,
          updatedAt: now,
        };
        const nextCharacters =
          patch.visualStyle && patch.visualStyle !== story.world?.visualStyle
            ? story.characters.map((char) =>
                (char.lookVersions?.length ?? 0) === 0
                  ? {
                      ...char,
                      lookSpec: { ...char.lookSpec, artStyle: patch.visualStyle! },
                      updatedAt: now,
                    }
                  : char,
              )
            : story.characters;
        return {
          ...story,
          world: nextWorld,
          characters: nextCharacters,
        };
      });
    },
    [updateActiveStory],
  );

  const handleApplyVisualStyleToAllCharacters = useCallback(
    (style: LookArtStyle) => {
      const now = new Date().toISOString();
      updateActiveStory((story) => ({
        ...story,
        characters: story.characters.map((char) => ({
          ...char,
          lookSpec: { ...char.lookSpec, artStyle: style },
          updatedAt: now,
        })),
      }));
    },
    [updateActiveStory],
  );

  const handleSaveAccountStyleRef = useCallback(
    (entry: AccountStyleReference) => {
      setAccountStyleRefs((prev) => {
        const next = dedupeStyleReferences([entry, ...prev.filter((r) => r.id !== entry.id)]);
        if (user && cloudReadyRef.current) {
          void saveCloudStyleReferences(user.uid, next).catch(() => {});
        }
        return next;
      });
    },
    [user],
  );

  const handleDeleteAccountStyleRef = useCallback(
    (refId: string) => {
      setAccountStyleRefs((prev) => {
        const next = prev.filter((r) => r.id !== refId);
        if (user && cloudReadyRef.current) {
          void saveCloudStyleReferences(user.uid, next).catch(() => {});
        }
        return next;
      });
      // If active story was pointing at this reference, detach cleanly
      updateActiveStory((story) => {
        if (story.world?.styleReferenceId !== refId) return story;
        return {
          ...story,
          world: {
            ...story.world,
            styleReferenceId: null,
            styleReferenceName: "",
            styleReferenceNotes: "",
            styleReferenceDataUrl: null,
          },
        };
      });
    },
    [user, updateActiveStory],
  );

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
      name: "",
      role: "protagonist",
      gender: "",
      color,
      archetype: "",
      enneagram: createEmptyEnneagram(),
      lookSpec: {
        ...createEmptyLookSpec(),
        artStyle: activeStory.world?.visualStyle ?? "cinematic_portrait",
        backgroundMode: "no_background",
      },
      lookVersions: [],
      activeLookVersionId: null,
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
  }, [activeStory.characters.length, activeStory.world?.visualStyle, updateActiveStory]);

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

  // --- Brainstorming Ideas & Connections ---
  const handleAddSpark = useCallback(
    (spark: Omit<IdeaSpark, "id" | "promotedNodeId" | "createdAt">): string => {
      const id = `spark-${crypto.randomUUID().slice(0, 8)}`;
      const entry: IdeaSpark = {
        ...spark,
        id,
        promotedNodeId: null,
        createdAt: new Date().toISOString(),
      };
      updateActiveStory((story) => ({
        ...story,
        sparks: [entry, ...story.sparks],
      }));
      return id;
    },
    [updateActiveStory],
  );

  const handleQuickAddSpark = useCallback(
    (title: string) => {
      const count = activeStory.sparks.length;
      const col = count % 3;
      const row = Math.floor(count / 3);
      handleAddSpark({
        title,
        body: "",
        category: "plot",
        characterIds: [],
        position: { x: 80 + col * 320, y: 70 + row * 210 },
      });
    },
    [activeStory.sparks.length, handleAddSpark],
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

  const handleMoveSparks = useCallback(
    (positions: Record<string, { x: number; y: number }>) => {
      updateActiveStory((story) => ({
        ...story,
        sparks: story.sparks.map((s) =>
          positions[s.id] ? { ...s, position: positions[s.id]! } : s,
        ),
      }));
    },
    [updateActiveStory],
  );

  const handleDeleteSpark = useCallback(
    (sparkId: string) => {
      updateActiveStory((story) => ({
        ...story,
        sparks: story.sparks.filter((s) => s.id !== sparkId),
        brainstormEdges: (story.brainstormEdges ?? []).filter(
          (e) => e.source !== sparkId && e.target !== sparkId,
        ),
      }));
    },
    [updateActiveStory],
  );

  const handleAddBrainstormEdge = useCallback(
    (source: string, target: string, kind: BrainstormEdgeKind = "leads_to", label = "") => {
      updateActiveStory((story) => {
        const existing = story.brainstormEdges ?? [];
        const duplicate = existing.some(
          (e) =>
            (e.source === source && e.target === target) ||
            (e.source === target && e.target === source),
        );
        if (duplicate) return story;
        const edge: BrainstormEdge = {
          id: `bedge-${crypto.randomUUID().slice(0, 8)}`,
          source,
          target,
          kind,
          label,
        };
        return { ...story, brainstormEdges: [...existing, edge] };
      });
    },
    [updateActiveStory],
  );

  const handleUpdateBrainstormEdge = useCallback(
    (edgeId: string, patch: Partial<BrainstormEdge>) => {
      updateActiveStory((story) => ({
        ...story,
        brainstormEdges: (story.brainstormEdges ?? []).map((e) =>
          e.id === edgeId ? { ...e, ...patch } : e,
        ),
      }));
    },
    [updateActiveStory],
  );

  const handleDeleteBrainstormEdge = useCallback(
    (edgeId: string) => {
      updateActiveStory((story) => ({
        ...story,
        brainstormEdges: (story.brainstormEdges ?? []).filter((e) => e.id !== edgeId),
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

  const handleFormulatePlotPoint = useCallback(
    (payload: FormulatePlotPayload) => {
      const maxX = activeStory.nodes.reduce((acc, n) => Math.max(acc, n.position.x), 80);
      const newNodeId = handleAddNode({
        title: payload.title,
        beatType: payload.beatType,
        act: payload.act,
        summary: payload.summary,
        content: payload.content,
        characterIds: payload.characterIds,
        position: { x: activeStory.nodes.length === 0 ? 120 : maxX + 340, y: 200 },
      });
      const sourceSet = new Set(payload.sourceSparkIds);
      updateActiveStory((story) => ({
        ...story,
        sparks: story.sparks.map((s) =>
          sourceSet.has(s.id) ? { ...s, promotedNodeId: newNodeId } : s,
        ),
      }));
      setActiveTab("flow");
      setSelectedNodeId(newNodeId);
    },
    [activeStory.nodes, handleAddNode, updateActiveStory],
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

  const handleUpdateWorldMap = useCallback(
    (nextMap: WorldMapData) => {
      updateActiveStory((story) => ({
        ...story,
        worldMap: nextMap,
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

  const handleJumpToMapRegion = useCallback((mapNodeId?: string, regionId?: string) => {
    setMapFocusTarget(mapNodeId || regionId ? { mapNodeId, regionId } : null);
    setActiveTab("map");
  }, []);

  const worldIsSet = isWorldConfigured(activeStory.world);
  const worldBadgeText = worldIsSet
    ? (WORLD_PRESETS[activeStory.world?.settingPreset ?? "custom"]?.shortLabel ?? "Set")
    : "0";

  const navTabs: Array<{
    id: WorkspaceTab;
    label: string;
    shortLabel: string;
    badge: string;
    icon: typeof GitBranch;
  }> = [
    {
      id: "world",
      label: "World",
      shortLabel: "World",
      badge: worldBadgeText,
      icon: Globe,
    },
    {
      id: "sparks",
      label: "Brainstorm",
      shortLabel: "Brainstorm",
      badge: String(activeStory.sparks.length),
      icon: Lightbulb,
    },
    {
      id: "codex",
      label: "Character Codex",
      shortLabel: "Codex",
      badge: String(activeStory.characters.length),
      icon: BookOpen,
    },
    {
      id: "flow",
      label: "Plot Flow",
      shortLabel: "Flow",
      badge: String(activeStory.nodes.length),
      icon: GitBranch,
    },
    {
      id: "check",
      label: "Character Check",
      shortLabel: "Check",
      badge: String(activeStory.checks.length),
      icon: Scale,
    },
    {
      id: "map",
      label: "World Map",
      shortLabel: "Map",
      badge: String(
        (activeStory.worldMap?.nodes ?? []).reduce((acc, n) => acc + n.regions.length, 0),
      ),
      icon: MapIcon,
    },
  ];

  const personalStories = useMemo(
    () => workspace.stories.filter((s) => !s.isExample && s.id !== EXAMPLE_STORY_ID),
    [workspace.stories],
  );
  const exampleStory = useMemo(
    () => workspace.stories.find((s) => s.isExample || s.id === EXAMPLE_STORY_ID) ?? null,
    [workspace.stories],
  );
  const viewingExample = Boolean(activeStory.isExample || activeStory.id === EXAMPLE_STORY_ID);

  const firebaseReady = isFirebaseConfigured();

  const activePersonalStory =
    personalStories.find((s) => s.id === workspace.activeStoryId) ?? personalStories[0] ?? null;

  if (showLanding) {
    return (
      <>
        <LandingPage
          appVersion={APP_VERSION}
          personalStories={personalStories}
          activePersonalStory={activePersonalStory}
          user={user}
          syncState={syncState}
          firebaseReady={firebaseReady}
          isOnline={pwa.isOnline}
          onStartStory={handleOnboardingStartStory}
          onResumeStory={handleResumeFromLanding}
          onOpenExampleStory={handleOpenExampleStory}
          onOpenAccountModal={() => setAccountModalOpen(true)}
        />
        <AccountModal
          open={accountModalOpen}
          onClose={() => setAccountModalOpen(false)}
          user={user}
          syncState={syncState}
          syncError={syncError}
          onSyncNow={handleForceSyncNow}
        />
      </>
    );
  }

  return (
    <div className="flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#090B10] text-slate-100">
      {/* PWA Service Worker Update Banner */}
      {pwa.updateAvailable && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-indigo-500/35 bg-indigo-950/70 px-4 py-2 text-xs text-indigo-100">
          <span>A new version of Story Time is ready.</span>
          <button
            type="button"
            onClick={pwa.applyUpdate}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-400 transition-colors"
          >
            <RefreshCw className="h-3 w-3" />
            Refresh
          </button>
        </div>
      )}

      {/* Top Studio Header */}
      <header className="flex h-[52px] sm:h-[54px] shrink-0 items-center justify-between gap-2 sm:gap-3 border-b border-[#1E2638] bg-[#0C1018] px-3 sm:px-4">
        {/* Left: Brand + Story Switcher */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 md:flex-initial">
          <button
            type="button"
            onClick={() => setShowLanding(true)}
            title="Return to Welcome & Onboarding Hub"
            className="flex items-center gap-2 shrink-0 rounded-lg px-1 py-0.5 hover:bg-[#141A29] transition-colors"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-sky-500 shadow-md shadow-indigo-950/50">
              <Feather className="h-4 w-4 text-white" />
            </div>
            <span className="hidden sm:inline text-sm font-bold tracking-tight text-slate-100">
              Story Time
            </span>
            <span className="hidden xl:inline rounded-md border border-[#242E44] bg-[#131926] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              v{APP_VERSION}
            </span>
          </button>

          <div className="hidden sm:block h-5 w-px bg-[#20283B] shrink-0" />

          {/* Story Switcher + Quick Inline Rename */}
          <div className="relative min-w-0 flex-1 sm:flex-initial" ref={menuRef}>
            {renamingStory ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitInlineStoryRename();
                }}
                className="inline-flex w-full sm:w-auto items-center gap-1 rounded-xl border border-indigo-400/70 bg-[#121724] px-2.5 py-1 shadow-md shadow-indigo-950/40"
              >
                <input
                  type="text"
                  autoFocus
                  aria-label="Story title"
                  value={inlineTitleDraft}
                  onChange={(e) => setInlineTitleDraft(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={commitInlineStoryRename}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setRenamingStory(false);
                    }
                  }}
                  placeholder="Enter story title..."
                  className="w-full sm:w-44 bg-transparent text-xs font-semibold text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Save story title"
                  onMouseDown={(e) => e.preventDefault()}
                  className="rounded-md bg-indigo-500/25 p-1 text-indigo-200 hover:bg-indigo-500/40 transition-colors shrink-0"
                >
                  <Check className="h-3 w-3" />
                </button>
              </form>
            ) : (
              <div
                className={`inline-flex w-full sm:w-auto items-center rounded-xl border text-xs font-medium transition-colors sm:max-w-[280px] ${
                  viewingExample
                    ? "border-amber-500/45 bg-amber-500/10 text-amber-100 hover:border-amber-400/70"
                    : "border-[#232D42] bg-[#121724] text-slate-200 hover:border-[#364463]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setStoryMenuOpen((prev) => !prev)}
                  onDoubleClick={() => startInlineStoryRename()}
                  title={
                    viewingExample
                      ? "Switch stories"
                      : "Switch stories (or click pencil / double-click to rename)"
                  }
                  className="inline-flex min-w-0 flex-1 items-center justify-between sm:justify-start gap-1.5 px-3 py-1.5 text-left"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {viewingExample && (
                      <span className="rounded bg-amber-500/25 border border-amber-400/40 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200 shrink-0">
                        Example
                      </span>
                    )}
                    <span className="truncate font-semibold">{activeStory.title}</span>
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                </button>
                {!viewingExample && (
                  <button
                    type="button"
                    onClick={startInlineStoryRename}
                    aria-label="Rename story"
                    title="Rename story"
                    className="border-l border-[#232D42] px-2 py-1.5 text-slate-400 hover:text-indigo-300 transition-colors shrink-0"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {storyMenuOpen && (
              <div className="fixed sm:absolute left-3 sm:left-0 right-3 sm:right-auto top-[58px] sm:top-full sm:mt-2 z-50 sm:w-80 rounded-2xl border border-[#27324A] bg-[#101522] p-2.5 shadow-2xl shadow-black/80">
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Your Stories ({personalStories.length})
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">v{APP_VERSION}</span>
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1">
                  {personalStories.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#242E44] px-3 py-2.5 text-[11px] text-slate-400">
                      No personal stories yet — start a fresh story below.
                    </div>
                  ) : (
                    personalStories.map((story) => {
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
                              {story.genre || "Fresh Story"} · {story.sparks.length} ideas ·{" "}
                              {story.characters.length} cast · {story.nodes.length} beats
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Dedicated Example / Demo Reference Section */}
                <div className="mt-2 pt-2 border-t border-[#1E2638] space-y-1">
                  <span className="block px-2.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300/80">
                    Example Reference
                  </span>
                  <button
                    type="button"
                    onClick={handleOpenExampleStory}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors ${
                      viewingExample
                        ? "bg-amber-500/15 text-amber-100 border border-amber-400/35"
                        : "text-slate-300 hover:bg-[#171E2E]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold">The Glass Meridian</span>
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-300">
                          Demo
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {exampleStory
                          ? "Sample story showing populated features"
                          : "Load sample story to explore features"}
                      </div>
                    </div>
                  </button>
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
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-indigo-300 hover:bg-indigo-500/15 transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    New Story Project
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStoryMenuOpen(false);
                      setShowLanding(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-300 hover:bg-[#171E2E] transition-colors"
                  >
                    <Compass className="h-4 w-4 text-indigo-400" />
                    Welcome &amp; Onboarding Hub
                  </button>
                  <button
                    type="button"
                    onClick={openStorySettings}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-300 hover:bg-[#171E2E] transition-colors"
                  >
                    <Settings2 className="h-4 w-4 text-slate-400" />
                    Rename, Genre &amp; Logline
                  </button>
                  {!pwa.isStandalone && (
                    <button
                      type="button"
                      onClick={() => void handleInstallAction()}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-sky-300 hover:bg-sky-500/15 transition-colors"
                    >
                      <Smartphone className="h-4 w-4" />
                      Install App on Device (PWA)
                    </button>
                  )}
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

          <button
            type="button"
            onClick={() => {
              setStoryMenuOpen(false);
              setDraftTitle("");
              setDraftGenre("");
              setDraftLogline("");
              setNewStoryOpen(true);
            }}
            title="Start a new story project"
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-1.5 text-xs font-semibold text-indigo-200 hover:border-indigo-400/70 hover:bg-indigo-500/25 transition-colors"
          >
            <Plus className="h-3.5 w-3.5 text-indigo-300" />
            <span className="hidden xl:inline">New Story</span>
            <span className="hidden sm:inline xl:hidden">New</span>
          </button>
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
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Right: Offline Pill, Word Count, and Cloud Sync / Account Button */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!pwa.isOnline && (
            <span
              title="Offline — edits are saved locally"
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/15 px-2 py-1 text-[11px] font-medium text-amber-200"
            >
              <WifiOff className="h-3 w-3" />
              <span className="hidden sm:inline">Offline</span>
            </span>
          )}

          <div className="hidden xl:flex items-center rounded-xl border border-[#1E2638] bg-[#111623] px-2.5 py-1 font-mono text-[11px] text-slate-400">
            {totalDraftWords.toLocaleString()}w
          </div>

          <button
            type="button"
            onClick={() => {
              apiUsage.refresh();
              setApiUsageModalOpen(true);
            }}
            title="Inspect Gemini API usage, token counts, and estimated cost"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              apiUsage.prefs.imageGenPaused
                ? "border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/20"
                : apiUsageSummary.overBudget
                  ? "border-rose-500/45 bg-rose-500/15 text-rose-200 hover:bg-rose-500/20"
                  : apiUsageSummary.nearBudget
                    ? "border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/15"
                    : "border-[#242E44] bg-[#121724] text-slate-200 hover:border-indigo-400/60"
            }`}
          >
            <Activity
              className={`h-3.5 w-3.5 ${
                apiUsage.prefs.imageGenPaused
                  ? "text-amber-300"
                  : apiUsageSummary.overBudget
                    ? "text-rose-300"
                    : "text-indigo-400"
              }`}
            />
            <span className="font-mono text-[11px]">
              {apiUsage.prefs.imageGenPaused
                ? "Text-Only"
                : apiUsageSummary.totalHits > 0
                  ? `${formatCompactUsd(apiUsageSummary.totalCost)} · ${apiUsageSummary.totalHits}`
                  : "API"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              user
                ? syncState === "error"
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/15"
                : "border-[#242E44] bg-[#121724] text-slate-200 hover:border-indigo-400/60"
            }`}
          >
            {user ? (
              <>
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-indigo-500/35 text-[10px] font-bold text-indigo-100">
                  {(user.displayName || user.email || "U").slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline">
                  {syncState === "syncing"
                    ? "Syncing..."
                    : syncState === "offline"
                      ? "Cached"
                      : syncState === "error"
                        ? "Sync Issue"
                        : "Synced"}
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
        </div>
      </header>

      {/* Example Story Notice Strip (only when inspecting the demo story) */}
      {viewingExample && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 bg-amber-950/35 px-4 py-1.5 text-xs text-amber-100">
          <span>
            Viewing <strong>Example Story (&ldquo;{activeStory.title}&rdquo;)</strong> — sample
            reference data to explore features.
          </span>
          <button
            type="button"
            onClick={handleSwitchToFreshOrCreate}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 border border-amber-400/40 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30 transition-colors"
          >
            {personalStories.length > 0 ? "Back to My Story" : "Start Fresh Story"}
          </button>
        </div>
      )}

      {/* Main Full-Viewport Workspace Surface */}
      <main className="flex-1 min-h-0 w-full overflow-hidden">
        {activeTab === "world" && (
          <WorldDesignerView
            story={activeStory}
            accountStyleRefs={accountStyleRefs}
            isSignedIn={Boolean(user)}
            onUpdateWorld={handleUpdateWorld}
            onSaveAccountStyleRef={handleSaveAccountStyleRef}
            onDeleteAccountStyleRef={handleDeleteAccountStyleRef}
            onApplyVisualStyleToAllCharacters={handleApplyVisualStyleToAllCharacters}
            onJumpToCodex={() => setActiveTab("codex")}
            onOpenExampleStory={handleOpenExampleStory}
          />
        )}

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
            onJumpToBrainstorm={() => setActiveTab("sparks")}
            onCreateFirstCharacter={() => {
              const id = handleAddCharacter();
              setSelectedCharacterId(id);
              setActiveTab("codex");
            }}
            onOpenExampleStory={handleOpenExampleStory}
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
            onJumpToWorld={() => setActiveTab("world")}
            onUpdateWorld={handleUpdateWorld}
            onJumpToMapRegion={handleJumpToMapRegion}
            onOpenExampleStory={handleOpenExampleStory}
            onOpenApiUsage={() => {
              apiUsage.refresh();
              setApiUsageModalOpen(true);
            }}
          />
        )}

        {activeTab === "sparks" && (
          <BrainstormView
            story={activeStory}
            onAddSpark={handleAddSpark}
            onUpdateSpark={handleUpdateSpark}
            onMoveSparks={handleMoveSparks}
            onDeleteSpark={handleDeleteSpark}
            onAddBrainstormEdge={handleAddBrainstormEdge}
            onUpdateBrainstormEdge={handleUpdateBrainstormEdge}
            onDeleteBrainstormEdge={handleDeleteBrainstormEdge}
            onFormulatePlotPoint={handleFormulatePlotPoint}
            onJumpToNode={handleJumpToNode}
            onOpenExampleStory={handleOpenExampleStory}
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

        {activeTab === "map" && (
          <WorldMapView
            story={activeStory}
            initialFocus={mapFocusTarget}
            onUpdateWorldMap={handleUpdateWorldMap}
            onJumpToCharacter={handleJumpToCharacter}
            onOpenApiUsage={() => {
              apiUsage.refresh();
              setApiUsageModalOpen(true);
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile workspace navigation"
        className="md:hidden shrink-0 border-t border-[#1E2638] bg-[#0C1018]/95 backdrop-blur pb-safe"
      >
        <div className="grid grid-cols-6 px-1 py-1.5 gap-0.5">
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
                  {tab.badge !== "0" && (
                    <span className="absolute -right-3 -top-1.5 rounded-full bg-[#192136] border border-[#2B3754] px-1 font-mono text-[8px] leading-tight text-slate-300 max-w-[34px] truncate">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium leading-none truncate max-w-full px-0.5">
                  {tab.shortLabel === "Brainstorm" ? "Ideas" : tab.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Account & Cloud Sync Modal */}
      <AccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        user={user}
        syncState={syncState}
        syncError={syncError}
        onSyncNow={handleForceSyncNow}
      />

      {/* Gemini API Usage & Cost Analysis Modal */}
      <ApiUsageModal
        open={apiUsageModalOpen}
        onClose={() => setApiUsageModalOpen(false)}
        stories={workspace.stories}
        events={apiUsage.events}
        serverInfo={apiUsage.serverInfo}
        prefs={apiUsage.prefs}
        loading={apiUsage.loading}
        onRefresh={apiUsage.refresh}
        onSetBudgetCap={apiUsage.setBudgetCapUsd}
        onSetImageGenPaused={apiUsage.setImageGenPaused}
        onClearAll={apiUsage.clearAllUsage}
      />

      {/* PWA Install Guide Modal */}
      <Modal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        title="Install Story Time on Your Device"
        subtitle="Launch Story Time full-screen from your Home Screen with offline support."
        size="md"
        footer={
          <button
            type="button"
            onClick={() => setInstallModalOpen(false)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors"
          >
            Got It
          </button>
        }
      >
        <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
          {pwa.isIosSafari ? (
            <div className="rounded-xl border border-[#232D42] bg-[#0B0F18] p-4 space-y-2.5">
              <div className="flex items-center gap-2 font-semibold text-slate-100">
                <Share className="h-4 w-4 text-sky-400" />
                iPhone &amp; iPad (Safari)
              </div>
              <ol className="list-decimal pl-5 space-y-1.5 text-slate-300">
                <li>
                  Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> — Story Time opens full-screen like a native app.
                </li>
              </ol>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#232D42] bg-[#0B0F18] p-3.5 space-y-1.5">
                <div className="font-semibold text-slate-100">iOS (Safari)</div>
                <p className="text-slate-400">
                  Open Story Time in Safari, tap <strong>Share</strong>, then{" "}
                  <strong>Add to Home Screen</strong>.
                </p>
              </div>
              <div className="rounded-xl border border-[#232D42] bg-[#0B0F18] p-3.5 space-y-1.5">
                <div className="font-semibold text-slate-100">Android / Desktop Chrome</div>
                <p className="text-slate-400">
                  Open the browser menu and tap <strong>Install app</strong> (or click the install
                  icon in the address bar).
                </p>
              </div>
            </div>
          )}
          <p className="text-[11px] text-slate-400">
            Note: Mobile installation requires serving Story Time over HTTPS (e.g., Firebase App
            Hosting) or localhost during local development.
          </p>
        </div>
      </Modal>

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
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Story Title <span className="text-slate-500">(Optional)</span>
              </label>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Leave blank to start untitled & brainstorm..."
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
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Untitled Story"
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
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
            Importing replaces your current workspace
            {user ? " and uploads to your cloud library" : ""}. Export a backup first if you want to
            keep your current drafts.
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
