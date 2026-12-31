import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { getFirebaseClient } from "@/lib/firebase/client";
import { dedupeStories, dedupeStyleReferences, storyProjectSchema } from "@/lib/storage";
import type { AccountStyleReference, StoryProject, StoryWorkspaceData } from "@/types/story";

/**
 * Isolated root collection inside shared Firebase project `prototypes-19dff`
 * so Story Time data never collides with other Bauervision applications.
 */
export const STORY_TIME_COLLECTION = "storyTimeUsers";

function storiesCollectionRef(uid: string) {
  const client = getFirebaseClient();
  if (!client) return null;
  return collection(client.db, STORY_TIME_COLLECTION, uid, "stories");
}

function storyDocRef(uid: string, storyId: string) {
  const client = getFirebaseClient();
  if (!client) return null;
  return doc(client.db, STORY_TIME_COLLECTION, uid, "stories", storyId);
}

function prefsDocRef(uid: string) {
  const client = getFirebaseClient();
  if (!client) return null;
  return doc(client.db, STORY_TIME_COLLECTION, uid, "meta", "preferences");
}

export async function bootstrapUserCloudWorkspace(
  uid: string,
  localWorkspace: StoryWorkspaceData,
  localStyleRefs: AccountStyleReference[] = [],
): Promise<{
  stories: StoryProject[];
  activeStoryId: string;
  styleReferences: AccountStyleReference[];
  migratedCount: number;
}> {
  const client = getFirebaseClient();
  const colRef = storiesCollectionRef(uid);
  const prefRef = prefsDocRef(uid);
  if (!client || !colRef || !prefRef) {
    throw new Error("Firebase client is unavailable.");
  }

  const [storiesSnap, prefSnap] = await Promise.all([getDocs(colRef), getDoc(prefRef)]);
  const prefData = prefSnap.exists()
    ? (prefSnap.data() as { activeStoryId?: unknown; styleReferences?: unknown })
    : undefined;

  const cloudStyleRefs = Array.isArray(prefData?.styleReferences)
    ? dedupeStyleReferences(prefData.styleReferences as AccountStyleReference[])
    : [];
  const mergedStyleRefs = dedupeStyleReferences([...cloudStyleRefs, ...localStyleRefs]);

  const cloudStoriesRaw: StoryProject[] = [];
  for (const docSnap of storiesSnap.docs) {
    const validated = storyProjectSchema.safeParse(docSnap.data());
    if (validated.success) {
      cloudStoriesRaw.push(validated.data);
    }
  }
  const cloudStories = dedupeStories(cloudStoriesRaw);

  // First-time sign-in: seed the user's cloud library from their local workspace
  if (cloudStories.length === 0) {
    const batch = writeBatch(client.db);
    for (const story of localWorkspace.stories) {
      batch.set(doc(colRef, story.id), story);
    }
    batch.set(
      prefRef,
      {
        activeStoryId: localWorkspace.activeStoryId,
        styleReferences: mergedStyleRefs,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
    await batch.commit();
    return {
      stories: localWorkspace.stories,
      activeStoryId: localWorkspace.activeStoryId,
      styleReferences: mergedStyleRefs,
      migratedCount: localWorkspace.stories.length,
    };
  }

  // Existing cloud account: preserve cloud stories and merge any non-example local stories
  const cloudIds = new Set(cloudStories.map((s) => s.id));
  const localOnlyStories = localWorkspace.stories.filter(
    (s) => !cloudIds.has(s.id) && !s.isExample && s.id !== "story-glass-meridian",
  );

  if (localOnlyStories.length > 0 || mergedStyleRefs.length !== cloudStyleRefs.length) {
    const batch = writeBatch(client.db);
    for (const story of localOnlyStories) {
      batch.set(doc(colRef, story.id), story);
    }
    batch.set(
      prefRef,
      {
        styleReferences: mergedStyleRefs,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
    await batch.commit();
  }

  const merged = dedupeStories([...localOnlyStories, ...cloudStories]).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );

  const preferredId =
    typeof prefData?.activeStoryId === "string" &&
    merged.some((s) => s.id === prefData.activeStoryId)
      ? prefData.activeStoryId
      : merged[0]!.id;

  return {
    stories: merged,
    activeStoryId: preferredId,
    styleReferences: mergedStyleRefs,
    migratedCount: localOnlyStories.length,
  };
}

export function subscribeUserStyleReferences(
  uid: string,
  onUpdate: (refs: AccountStyleReference[]) => void,
): () => void {
  const ref = prefsDocRef(uid);
  if (!ref) return () => {};
  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.data() as { styleReferences?: unknown };
      if (!Array.isArray(data?.styleReferences)) return;
      onUpdate(dedupeStyleReferences(data.styleReferences as AccountStyleReference[]));
    },
    () => {
      // Errors are surfaced by subscribeUserStories.
    },
  );
}

export async function saveCloudStyleReferences(
  uid: string,
  styleReferences: AccountStyleReference[],
): Promise<void> {
  const ref = prefsDocRef(uid);
  if (!ref) return;
  await setDoc(
    ref,
    {
      styleReferences: dedupeStyleReferences(styleReferences),
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
}

export function subscribeUserStories(
  uid: string,
  onUpdate: (payload: { stories: StoryProject[]; hasPendingWrites: boolean }) => void,
  onError: (message: string) => void,
): () => void {
  const colRef = storiesCollectionRef(uid);
  if (!colRef) return () => {};

  return onSnapshot(
    colRef,
    { includeMetadataChanges: true },
    (snapshot) => {
      const storiesRaw: StoryProject[] = [];
      for (const docSnap of snapshot.docs) {
        const validated = storyProjectSchema.safeParse(docSnap.data());
        if (validated.success) {
          storiesRaw.push(validated.data);
        }
      }
      const stories = dedupeStories(storiesRaw).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      );
      onUpdate({
        stories,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
    },
    (error) => {
      onError(error.message || "Cloud sync listener encountered a permission or network error.");
    },
  );
}

export async function saveCloudStory(uid: string, story: StoryProject): Promise<void> {
  const ref = storyDocRef(uid, story.id);
  if (!ref) return;
  await setDoc(ref, story);
}

export async function deleteCloudStory(uid: string, storyId: string): Promise<void> {
  const ref = storyDocRef(uid, storyId);
  if (!ref) return;
  await deleteDoc(ref);
}

export async function saveCloudActiveStoryId(uid: string, activeStoryId: string): Promise<void> {
  const ref = prefsDocRef(uid);
  if (!ref) return;
  await setDoc(
    ref,
    {
      activeStoryId,
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
}

export async function uploadWorkspaceToCloud(
  uid: string,
  workspace: StoryWorkspaceData,
  styleReferences?: AccountStyleReference[],
): Promise<void> {
  const client = getFirebaseClient();
  const colRef = storiesCollectionRef(uid);
  const prefRef = prefsDocRef(uid);
  if (!client || !colRef || !prefRef) return;

  const batch = writeBatch(client.db);
  for (const story of workspace.stories) {
    batch.set(doc(colRef, story.id), story);
  }
  batch.set(
    prefRef,
    {
      activeStoryId: workspace.activeStoryId,
      ...(styleReferences ? { styleReferences: dedupeStyleReferences(styleReferences) } : {}),
      updatedAt: new Date().toISOString(),
    },
    { merge: true },
  );
  await batch.commit();
}
