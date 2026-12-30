"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";

interface ZoomableImageProps {
  src: string;
  alt: string;
  className?: string;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

export function ZoomableImage({ src, alt, className = "" }: ZoomableImageProps) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset zoom when image changes
  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [src]);

  function applyZoom(next: number) {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(next * 100) / 100));
    setZoom(clamped);
    if (clamped <= 1) {
      setOffset({ x: 0, y: 0 });
    }
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    event.preventDefault();
    const delta = event.deltaY < 0 ? 0.35 : -0.35;
    applyZoom(zoom + delta);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (zoom <= 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || !dragStartRef.current) return;
    const dx = event.clientX - dragStartRef.current.x;
    const dy = event.clientY - dragStartRef.current.y;
    setOffset({
      x: dragStartRef.current.origX + dx,
      y: dragStartRef.current.origY + dy,
    });
  }

  function handlePointerUp() {
    setDragging(false);
    dragStartRef.current = null;
  }

  function handleDoubleClick() {
    if (zoom > 1) {
      applyZoom(1);
    } else {
      applyZoom(2.5);
    }
  }

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onDoubleClick={handleDoubleClick}
      className={`relative flex items-center justify-center overflow-hidden select-none rounded-xl bg-[#070A11] ${
        zoom > 1 ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in"
      } ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        draggable={false}
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
          transition: dragging ? "none" : "transform 140ms ease-out",
        }}
        className="max-h-full max-w-full object-contain rounded-lg pointer-events-none"
      />

      {/* Floating Zoom Controls Pill */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1 rounded-xl border border-[#28334D] bg-[#0D121E]/90 px-2 py-1 text-xs text-slate-200 shadow-xl backdrop-blur"
      >
        <button
          type="button"
          onClick={() => applyZoom(zoom - 0.5)}
          disabled={zoom <= MIN_ZOOM}
          aria-label="Zoom out"
          className="rounded-md p-1 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-35 transition-colors"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[44px] text-center font-mono text-[11px] font-semibold text-slate-100">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => applyZoom(zoom + 0.5)}
          disabled={zoom >= MAX_ZOOM}
          aria-label="Zoom in"
          className="rounded-md p-1 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-35 transition-colors"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        {zoom > 1 && (
          <>
            <div className="mx-0.5 h-3.5 w-px bg-[#263149]" />
            <button
              type="button"
              onClick={() => applyZoom(1)}
              title="Reset zoom to fit"
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-indigo-300 hover:bg-indigo-500/15"
            >
              <Maximize2 className="h-3 w-3" />
              Fit
            </button>
          </>
        )}
      </div>

      {/* Subtle usage hint when at 100% */}
      {zoom === 1 && (
        <span className="pointer-events-none absolute top-2.5 right-3 rounded-md bg-black/60 px-2 py-0.5 text-[10px] text-slate-400">
          Scroll or double-click to zoom
        </span>
      )}
    </div>
  );
}
