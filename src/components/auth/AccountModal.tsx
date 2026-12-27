"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import {
  formatAuthError,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  type AuthUserSummary,
} from "@/lib/firebase/auth";
import {
  getFirebaseProjectId,
  isFirebaseConfigured,
  isUsingEmulators,
} from "@/lib/firebase/client";

export type CloudSyncState = "local" | "syncing" | "synced" | "offline" | "error";

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  user: AuthUserSummary | null;
  syncState: CloudSyncState;
  syncError: string | null;
  onSyncNow: () => Promise<void>;
}

type AuthMode = "signin" | "signup" | "reset";

export function AccountModal({
  open,
  onClose,
  user,
  syncState,
  syncError,
  onSyncNow,
}: AccountModalProps) {
  const configured = isFirebaseConfigured();
  const emulators = isUsingEmulators();
  const projectId = getFirebaseProjectId();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleGoogle() {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await signInWithGoogle();
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === "signin") {
        await signInWithEmail(email, password);
        onClose();
      } else if (mode === "signup") {
        await signUpWithEmail(email, password, displayName);
        onClose();
      } else {
        await sendPasswordReset(email);
        setInfo("Password reset email sent. Check your inbox.");
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    setError(null);
    try {
      await signOutUser();
      onClose();
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleForceSync() {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await onSyncNow();
      setInfo("Workspace synced to Firestore.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sync workspace.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={user ? "Cloud Sync Account" : "Sign In to Sync Stories"}
      subtitle={
        user
          ? "Real-time sync across phone and desktop with offline caching."
          : "Keep your stories, Character Codex, and sparks synced between phone and desktop."
      }
      size="md"
    >
      {!configured ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
              <CloudOff className="h-4 w-4 shrink-0" />
              Running in Local-First Mode
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Your stories are saving safely on this device. To enable Firebase Auth and Firestore
              cloud sync on <code className="font-mono text-indigo-200">{projectId}</code>, add your
              Firebase Web App keys to <code className="font-mono text-indigo-200">.env.local</code>{" "}
              and restart the server.
            </p>
          </div>

          <div className="rounded-xl border border-[#222B3F] bg-[#0B0F18] p-3.5 space-y-1.5 font-mono text-[11px] text-slate-300">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-sans font-semibold">
              Required .env.local Keys
            </div>
            <div>NEXT_PUBLIC_FIREBASE_API_KEY=...</div>
            <div>NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...</div>
            <div>NEXT_PUBLIC_FIREBASE_PROJECT_ID={projectId}</div>
            <div>NEXT_PUBLIC_FIREBASE_APP_ID=...</div>
          </div>

          <p className="text-[11px] text-slate-400">
            Or set{" "}
            <code className="font-mono text-slate-300">
              NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true
            </code>{" "}
            and run <code className="font-mono text-slate-300">pnpm emulators</code> for local
            offline Firebase testing (ports 5803–5807).
          </p>
        </div>
      ) : user ? (
        <div className="space-y-4">
          {/* Profile Card */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#232D42] bg-[#0B0F18] p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-500/25 border border-indigo-400/40 text-sm font-bold text-indigo-200">
                {(user.displayName || user.email || "U").slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-100">
                  {user.displayName || "Story Time Writer"}
                </div>
                <div className="truncate text-xs text-slate-400">{user.email}</div>
              </div>
            </div>
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold shrink-0 ${
                syncState === "synced"
                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                  : syncState === "syncing"
                    ? "border-indigo-500/35 bg-indigo-500/15 text-indigo-200"
                    : syncState === "offline"
                      ? "border-amber-500/35 bg-amber-500/15 text-amber-200"
                      : "border-rose-500/35 bg-rose-500/15 text-rose-200"
              }`}
            >
              {syncState === "synced"
                ? "Synced"
                : syncState === "syncing"
                  ? "Syncing..."
                  : syncState === "offline"
                    ? "Offline Cache"
                    : "Sync Issue"}
            </span>
          </div>

          {/* Isolated Storage Details */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-[#1E2638] bg-[#121724] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Firebase Target
              </div>
              <div className="mt-0.5 font-mono text-xs text-slate-200">
                {projectId} {emulators ? "(Emulator)" : ""}
              </div>
            </div>
            <div className="rounded-xl border border-[#1E2638] bg-[#121724] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Isolated Path
              </div>
              <div className="mt-0.5 truncate font-mono text-xs text-indigo-300">
                storyTimeUsers/{user.uid.slice(0, 8)}...
              </div>
            </div>
          </div>

          {syncError && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/40 p-3 text-xs text-rose-200 leading-relaxed">
              <strong>Cloud sync warning:</strong> {syncError}
            </div>
          )}

          {info && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/35 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {info}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/40 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleForceSync()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#263149] bg-[#151C2C] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-indigo-400 disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
              Sync Now
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Google Sign-In */}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGoogle()}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2B3752] bg-[#161E31] px-4 py-2.5 text-sm font-semibold text-white hover:border-indigo-400 hover:bg-[#1C263E] disabled:opacity-50 transition-colors"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Cloud className="h-4 w-4 text-sky-400" />
            )}
            Continue with Google
          </button>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-[#1F2739]" />
            <span className="text-[11px] uppercase tracking-wider text-slate-500">
              or email &amp; password
            </span>
            <div className="h-px flex-1 bg-[#1F2739]" />
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#1E2638] bg-[#0B0F18] p-1">
            {(
              [
                { id: "signin", label: "Sign In" },
                { id: "signup", label: "Create Account" },
                { id: "reset", label: "Reset" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode(item.id);
                  setError(null);
                  setInfo(null);
                }}
                className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                  mode === item.id
                    ? "bg-indigo-500/25 text-indigo-100"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3">
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Display Name (Optional)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your writer name"
                  className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
              />
            </div>

            {mode !== "reset" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-[#242E44] bg-[#0B0F18] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            {info && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-3.5 w-3.5" />
              )}
              {mode === "signin"
                ? "Sign In with Email"
                : mode === "signup"
                  ? "Create Account & Sync"
                  : "Send Reset Link"}
            </button>
          </form>

          <div className="flex items-start gap-2 rounded-xl border border-[#1E2638] bg-[#0B0F18] px-3 py-2.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Stories are isolated under your private{" "}
              <code className="font-mono">storyTimeUsers</code> namespace and remain editable
              offline on mobile.
            </span>
          </div>
        </div>
      )}
    </Modal>
  );
}
