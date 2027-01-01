"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Eraser, Undo2 } from "lucide-react";

type ZoomRegion = "full" | "face" | "torso" | "legs";
type BrushSize = "sm" | "md" | "lg";

interface Stroke {
  points: Array<{ x: number; y: number }>;
  radiusRatio: number;
}

interface StageMarkupCanvasProps {
  imageSrc: string;
  imageAlt: string;
  drawing: boolean;
  hasExternalGuide: boolean;
  onDoneDrawing: () => void;
  onOpenLightbox: () => void;
  onChangeGuideComposite: (dataUrl: string | null) => void;
}

const ZOOM_PRESETS: Record<ZoomRegion, { label: string; scale: number; origin: string }> = {
  full: { label: "Full", scale: 1, origin: "50% 50%" },
  face: { label: "Face", scale: 2.6, origin: "50% 9%" },
  torso: { label: "Torso", scale: 2.0, origin: "50% 36%" },
  legs: { label: "Legs", scale: 2.0, origin: "50% 80%" },
};

const BRUSH_RATIOS: Record<BrushSize, { label: string; ratio: number }> = {
  sm: { label: "S", ratio: 0.008 },
  md: { label: "M", ratio: 0.015 },
  lg: { label: "L", ratio: 0.025 },
};

function renderStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  width: number,
  height: number,
  withShadow: boolean,
) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    const lineWidth = Math.max(2, stroke.radiusRatio * width);

    const tracePath = () => {
      ctx.beginPath();
      const first = stroke.points[0]!;
      ctx.moveTo(first.x * width, first.y * height);
      if (stroke.points.length === 1) {
        ctx.lineTo(first.x * width + 0.5, first.y * height + 0.5);
      } else {
        for (let i = 1; i < stroke.points.length; i++) {
          const p = stroke.points[i]!;
          ctx.lineTo(p.x * width, p.y * height);
        }
      }
    };

    if (withShadow) {
      tracePath();
      ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
      ctx.lineWidth = lineWidth + 2.5;
      ctx.stroke();
    }

    tracePath();
    ctx.strokeStyle = "#22FF66";
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function StageMarkupCanvas({
  imageSrc,
  imageAlt,
  drawing,
  hasExternalGuide,
  onDoneDrawing,
  onOpenLightbox,
  onChangeGuideComposite,
}: StageMarkupCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const prevExternalGuideRef = useRef<boolean>(hasExternalGuide);

  const [imgDims, setImgDims] = useState<{ w: number; h: number }>({ w: 9, h: 16 });
  const [boxDims, setBoxDims] = useState<{ w: number; h: number }>({ w: 360, h: 640 });
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [zoomRegion, setZoomRegion] = useState<ZoomRegion>("full");
  const [brushSize, setBrushSize] = useState<BrushSize>("md");

  // Load natural image dimensions whenever imageSrc changes & reset strokes
  useEffect(() => {
    setStrokes([]);
    setZoomRegion("full");
    const img = new Image();
    img.onload = () => {
      loadedImageRef.current = img;
      setImgDims({ w: Math.max(1, img.naturalWidth), h: Math.max(1, img.naturalHeight) });
    };
    img.src = imageSrc;
  }, [imageSrc]);

  // Clear local strokes if parent cleared the guide (e.g., after Direct Update succeeds)
  useEffect(() => {
    if (prevExternalGuideRef.current && !hasExternalGuide) {
      setStrokes([]);
      setZoomRegion("full");
    }
    prevExternalGuideRef.current = hasExternalGuide;
  }, [hasExternalGuide]);

  // Reset zoom back to full view when leaving draw mode
  useEffect(() => {
    if (!drawing) {
      setZoomRegion("full");
    }
  }, [drawing]);

  // Track viewport size for exact object-contain fit
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoxDims({ w: rect.width, h: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitScale = Math.min(boxDims.w / imgDims.w, boxDims.h / imgDims.h);
  const fitW = Math.max(1, Math.floor(imgDims.w * fitScale));
  const fitH = Math.max(1, Math.floor(imgDims.h * fitScale));

  // Internal canvas pixel resolution capped for snappy drawing
  const canvasScale = Math.min(1, 900 / Math.max(imgDims.w, imgDims.h));
  const canvasW = Math.max(1, Math.round(imgDims.w * canvasScale));
  const canvasH = Math.max(1, Math.round(imgDims.h * canvasScale));

  const redrawOverlay = useCallback((strokeList: Stroke[], inProgress?: Stroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const all = inProgress ? [...strokeList, inProgress] : strokeList;
    renderStrokes(ctx, all, canvas.width, canvas.height, true);
  }, []);

  useEffect(() => {
    redrawOverlay(strokes, null);
  }, [strokes, canvasW, canvasH, redrawOverlay]);

  const emitComposite = useCallback(
    (nextStrokes: Stroke[]) => {
      if (nextStrokes.length === 0) {
        onChangeGuideComposite(null);
        return;
      }
      const img = loadedImageRef.current;
      if (!img) return;
      const maxDim = 768;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const outW = Math.max(1, Math.round(img.naturalWidth * scale));
      const outH = Math.max(1, Math.round(img.naturalHeight * scale));
      const offscreen = document.createElement("canvas");
      offscreen.width = outW;
      offscreen.height = outH;
      const ctx = offscreen.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, outW, outH);
      renderStrokes(ctx, nextStrokes, outW, outH, false);
      try {
        onChangeGuideComposite(offscreen.toDataURL("image/jpeg", 0.86));
      } catch {
        onChangeGuideComposite(null);
      }
    },
    [onChangeGuideComposite],
  );

  function getNormalizedPoint(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    return { x, y };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const pt = getNormalizedPoint(event);
    if (!pt) return;
    const stroke: Stroke = {
      points: [pt],
      radiusRatio: BRUSH_RATIOS[brushSize].ratio,
    };
    activeStrokeRef.current = stroke;
    redrawOverlay(strokes, stroke);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing || !activeStrokeRef.current) return;
    const pt = getNormalizedPoint(event);
    if (!pt) return;
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.002) return;
    pts.push(pt);
    redrawOverlay(strokes, activeStrokeRef.current);
  }

  function handlePointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!activeStrokeRef.current) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    const nextStrokes = [...strokes, finished];
    setStrokes(nextStrokes);
    emitComposite(nextStrokes);
  }

  function handleUndo() {
    const nextStrokes = strokes.slice(0, -1);
    setStrokes(nextStrokes);
    emitComposite(nextStrokes);
  }

  function handleClear() {
    setStrokes([]);
    onChangeGuideComposite(null);
  }

  const zoom = ZOOM_PRESETS[zoomRegion];

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
    >
      {/* Floating Markup Toolbar (visible ONLY while actively drawing) */}
      {drawing && (
        <div className="absolute top-1.5 inset-x-1.5 z-20 flex flex-wrap items-center justify-between gap-1 rounded-xl border border-emerald-400/50 bg-[#080C14]/95 px-2 py-1.5 shadow-xl backdrop-blur">
          <div className="flex items-center gap-0.5 rounded-lg border border-[#242F47] bg-[#0F1523] p-0.5">
            {(Object.keys(ZOOM_PRESETS) as ZoomRegion[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setZoomRegion(key)}
                className={`rounded px-1.5 py-0.5 text-[9px] font-semibold transition-colors ${
                  zoomRegion === key
                    ? "bg-emerald-500/30 text-emerald-100"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {ZOOM_PRESETS[key].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <div className="flex items-center gap-0.5 rounded-lg border border-[#242F47] bg-[#0F1523] p-0.5">
              {(Object.keys(BRUSH_RATIOS) as BrushSize[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  title={`Brush ${BRUSH_RATIOS[key].label}`}
                  onClick={() => setBrushSize(key)}
                  className={`rounded px-1.5 py-0.5 text-[9px] font-bold transition-colors ${
                    brushSize === key
                      ? "bg-[#22FF66]/25 text-[#66FF99]"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {BRUSH_RATIOS[key].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={handleUndo}
              title="Undo last stroke"
              className="rounded-md border border-[#263149] bg-[#111726] p-1 text-slate-300 hover:text-white disabled:opacity-35 transition-colors"
            >
              <Undo2 className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={strokes.length === 0}
              onClick={handleClear}
              title="Clear green guide"
              className="rounded-md border border-[#263149] bg-[#111726] p-1 text-slate-300 hover:text-rose-300 disabled:opacity-35 transition-colors"
            >
              <Eraser className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onDoneDrawing}
              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-500 transition-colors"
            >
              <Check className="h-3 w-3" />
              Done
            </button>
          </div>
        </div>
      )}

      {/* Subtle Bottom Hint while Drawing */}
      {drawing && (
        <div className="pointer-events-none absolute bottom-2 inset-x-2 z-20 flex justify-center">
          <span className="rounded-full border border-emerald-400/40 bg-[#080C14]/90 px-2.5 py-0.5 text-[10px] font-medium text-emerald-200 shadow">
            Paint green guide directly on the character · Removed automatically on render
          </span>
        </div>
      )}

      {/* Aspect-Locked Image + Exact 1:1 Overlay Canvas */}
      <div
        style={{
          width: fitW,
          height: fitH,
          transform: `scale(${zoom.scale})`,
          transformOrigin: zoom.origin,
        }}
        className={`relative shrink-0 rounded-xl transition-transform duration-200 ease-out ${
          drawing ? "ring-2 ring-emerald-400/70" : ""
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageSrc}
          alt={imageAlt}
          draggable={false}
          className="block h-full w-full rounded-xl select-none pointer-events-none"
        />

        <canvas
          ref={canvasRef}
          width={canvasW}
          height={canvasH}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onClick={() => {
            if (!drawing) onOpenLightbox();
          }}
          title={
            drawing ? "Drag to paint a green placement guide" : "Click to zoom & inspect full-size"
          }
          className={`absolute inset-0 h-full w-full rounded-xl touch-none ${
            drawing ? "cursor-crosshair" : "cursor-zoom-in"
          }`}
        />
      </div>
    </div>
  );
}
