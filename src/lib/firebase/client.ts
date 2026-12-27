import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() ?? "",
};

const USE_EMULATORS = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";

let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let emulatorsConnected = false;

export function isFirebaseConfigured(): boolean {
  if (USE_EMULATORS) {
    return Boolean(firebaseConfig.projectId || "prototypes-19dff");
  }
  return Boolean(
    firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
  );
}

export function isUsingEmulators(): boolean {
  return USE_EMULATORS;
}

export function getFirebaseProjectId(): string {
  return firebaseConfig.projectId || "prototypes-19dff";
}

export function getFirebaseClient(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (typeof window === "undefined") return null;
  if (!isFirebaseConfigured()) return null;

  const effectiveConfig = USE_EMULATORS
    ? {
        apiKey: firebaseConfig.apiKey || "demo-story-time-key",
        authDomain: firebaseConfig.authDomain || "127.0.0.1",
        projectId: firebaseConfig.projectId || "prototypes-19dff",
        storageBucket: firebaseConfig.storageBucket || "prototypes-19dff.appspot.com",
        messagingSenderId: firebaseConfig.messagingSenderId || "000000000000",
        appId: firebaseConfig.appId || "1:000000000000:web:storytimeemulator",
      }
    : firebaseConfig;

  const app = getApps().length > 0 ? getApp() : initializeApp(effectiveConfig);

  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }

  if (!cachedDb) {
    try {
      cachedDb = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      cachedDb = getFirestore(app);
    }
  }

  if (USE_EMULATORS && !emulatorsConnected) {
    emulatorsConnected = true;
    try {
      connectAuthEmulator(cachedAuth, "http://127.0.0.1:5803", { disableWarnings: true });
      connectFirestoreEmulator(cachedDb, "127.0.0.1", 5804);
    } catch {
      // Already connected during HMR
    }
  }

  return { app, auth: cachedAuth, db: cachedDb };
}
