import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { getFirebaseClient } from "@/lib/firebase/client";

export type AuthUserSummary = {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
};

function toSummary(user: User | null): AuthUserSummary | null {
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
  };
}

export function subscribeToAuthState(
  onUser: (user: AuthUserSummary | null) => void,
  onReady?: () => void,
): () => void {
  const client = getFirebaseClient();
  if (!client) {
    onUser(null);
    onReady?.();
    return () => {};
  }

  // Complete any pending mobile Safari / PWA redirect sign-in cleanly
  void getRedirectResult(client.auth).catch(() => {});

  return onAuthStateChanged(client.auth, (user) => {
    onUser(toSummary(user));
    onReady?.();
  });
}

export async function signInWithGoogle(): Promise<void> {
  const client = getFirebaseClient();
  if (!client) {
    throw new Error("Firebase is not configured in .env.local yet.");
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    await signInWithPopup(client.auth, provider);
  } catch (error) {
    const code = getFirebaseErrorCode(error);
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(client.auth, provider);
      return;
    }
    throw error;
  }
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const client = getFirebaseClient();
  if (!client) {
    throw new Error("Firebase is not configured in .env.local yet.");
  }
  await signInWithEmailAndPassword(client.auth, email.trim(), password);
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
): Promise<void> {
  const client = getFirebaseClient();
  if (!client) {
    throw new Error("Firebase is not configured in .env.local yet.");
  }
  const credential = await createUserWithEmailAndPassword(client.auth, email.trim(), password);
  const trimmedName = displayName?.trim();
  if (trimmedName) {
    await updateProfile(credential.user, { displayName: trimmedName });
  }
}

export async function sendPasswordReset(email: string): Promise<void> {
  const client = getFirebaseClient();
  if (!client) {
    throw new Error("Firebase is not configured in .env.local yet.");
  }
  await sendPasswordResetEmail(client.auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  const client = getFirebaseClient();
  if (!client) return;
  await signOut(client.auth);
}

function getFirebaseErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return "";
}

export function formatAuthError(error: unknown): string {
  const code = getFirebaseErrorCode(error);
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Try signing in instead.";
    case "auth/weak-password":
      return "Choose a password with at least 6 characters.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Sign-in window was closed before finishing.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized in Firebase Auth -> Settings -> Authorized domains.";
    case "auth/network-request-failed":
      return "Network unavailable. Reconnect to sign in, or continue drafting locally.";
    default:
      if (error instanceof Error && error.message) return error.message;
      return "Sign-in failed. Please try again.";
  }
}
