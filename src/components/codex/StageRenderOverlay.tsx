"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";

interface StageRenderOverlayProps {
  generating: boolean;
  statusText?: string;
}

export function StageRenderOverlay({ generating, statusText }: StageRenderOverlayProps) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [showArriveFlash, setShowArriveFlash] = useState(false);
  const prevGeneratingRef = useRef(generating);

  useEffect(() => {
    if (!generating) {
      setElapsedMs(0);
      return;
    }
    const startedAt = Date.now();
    setElapsedMs(0);
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 100);
    return () => window.clearInterval(interval);
  }, [generating]);

  useEffect(() => {
    if (prevGeneratingRef.current && !generating) {
      setShowArriveFlash(true);
      const timer = window.setTimeout(() => setShowArriveFlash(false), 750);
      prevGeneratingRef.current = generating;
      return () => window.clearTimeout(timer);
    }
    prevGeneratingRef.current = generating;
  }, [generating]);

  if (!generating && !showArriveFlash) return null;

  if (!generating && showArriveFlash) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-1.5 z-30 rounded-2xl stage-arrive-ring"
      />
    );
  }

  const secondsLabel = `${(elapsedMs / 1000).toFixed(1)}s`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute inset-1.5 z-30 overflow-hidden rounded-2xl"
    >
      {/* Subtle Glass Energy Wash */}
      <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/10 via-sky-500/5 to-fuchsia-500/10 animate-pulse" />

      {/* Vertical Light-Scanner Sweep */}
      <div className="stage-scan-beam" />

      {/* Orbiting Luminous Conic-Gradient Perimeter Border */}
      <div className="stage-orbit-border" />

      {/* Outer Inner-Edge Ambient Glow */}
      <div
        className="absolute inset-0 rounded-2xl"
        style={{
          boxShadow:
            "inset 0 0 28px rgba(56, 189, 248, 0.22), inset 0 0 12px rgba(129, 140, 248, 0.28)",
        }}
      />

      {/* 4 Pulsing Studio Viewfinder Corner Reticles */}
      <span className="absolute top-2.5 left-2.5 h-4 w-4 rounded-tl-md border-t-2 border-l-2 border-sky-300/90 animate-pulse" />
      <span className="absolute top-2.5 right-2.5 h-4 w-4 rounded-tr-md border-t-2 border-r-2 border-fuchsia-300/90 animate-pulse" />
      <span className="absolute bottom-2.5 left-2.5 h-4 w-4 rounded-bl-md border-b-2 border-l-2 border-indigo-300/90 animate-pulse" />
      <span className="absolute bottom-2.5 right-2.5 h-4 w-4 rounded-br-md border-b-2 border-r-2 border-cyan-300/90 animate-pulse" />

      {/* Live Floating Studio Status Pill (anchored cleanly at bottom, never covering the face) */}
      <div className="absolute bottom-4 inset-x-3 flex justify-center">
        <div className="relative overflow-hidden rounded-2xl border border-sky-400/45 bg-[#070B14]/90 px-3.5 py-2 shadow-2xl shadow-indigo-950/80 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-80" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-sky-300" />
            </span>
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-fuchsia-300 animate-spin" />
            <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">
              {statusText || "Rendering character..."}
            </span>
            <span className="rounded-md border border-sky-400/30 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-200 tabular-nums">
              {secondsLabel}
            </span>
          </div>
          {/* Shimmering Progress Track along bottom of pill */}
          <div className="mt-1.5 h-0.5 w-full overflow-hidden rounded-full bg-slate-800/90">
            <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-indigo-400 via-sky-300 to-fuchsia-400 stage-shimmer-track" />
          </div>
        </div>
      </div>
    </div>
  );
}
