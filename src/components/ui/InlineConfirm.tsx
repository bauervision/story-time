"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

interface InlineConfirmProps {
  onConfirm: () => void;
  label?: string;
  confirmLabel?: string;
  compact?: boolean;
  disabled?: boolean;
  title?: string;
}

/**
 * Inline two-step destructive confirmation (Cancel / Confirm) without opening a modal.
 */
export function InlineConfirm({
  onConfirm,
  label = "Delete",
  confirmLabel = "Confirm",
  compact = false,
  disabled = false,
  title,
}: InlineConfirmProps) {
  const [arming, setArming] = useState(false);

  if (arming) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/50 px-2 py-1">
        <button
          type="button"
          onClick={() => setArming(false)}
          className="rounded px-2 py-0.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            setArming(false);
            onConfirm();
          }}
          className="rounded bg-rose-600 px-2 py-0.5 text-xs font-semibold text-white hover:bg-rose-500 transition-colors"
        >
          {confirmLabel}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      title={title ?? label}
      onClick={() => setArming(true)}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-transparent text-slate-400 hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-40 disabled:pointer-events-none transition-colors ${
        compact ? "p-1.5 text-xs" : "px-2.5 py-1.5 text-xs font-medium"
      }`}
    >
      <Trash2 className="h-3.5 w-3.5" />
      {!compact && <span>{label}</span>}
    </button>
  );
}
