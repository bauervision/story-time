const DB_NAME = "story-time-media-v1";
const STORE_NAME = "character-looks";

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveLookImage(key: string, dataUrl: string): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadLookImage(key: string): Promise<string | null> {
  const db = await openMediaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteLookImage(key: string): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function resizeDataUrl(
  dataUrl: string,
  maxWidth: number,
  maxHeight: number,
  mimeType: "image/png" | "image/jpeg",
  quality?: number,
): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      // If native PNG fits within bounds, preserve original lossless bytes untouched
      if (scale === 1 && mimeType === "image/png" && dataUrl.startsWith("data:image/png")) {
        resolve(dataUrl);
        return;
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);
      try {
        resolve(
          mimeType === "image/png"
            ? canvas.toDataURL("image/png")
            : canvas.toDataURL("image/jpeg", quality ?? 0.8),
        );
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Preserves full native HD PNG (up to 2048px, lossless) in IndexedDB so cutouts and 3D exports
 * stay razor-sharp without JPEG halos, while keeping a tiny thumbnail in Story JSON for fast sync.
 */
export async function compressPortraitDataUrl(rawDataUrl: string): Promise<{
  fullDataUrl: string;
  thumbnailDataUrl: string;
}> {
  const [fullDataUrl, thumbnailDataUrl] = await Promise.all([
    resizeDataUrl(rawDataUrl, 2048, 2048, "image/png"),
    resizeDataUrl(rawDataUrl, 240, 294, "image/jpeg", 0.74),
  ]);
  return { fullDataUrl, thumbnailDataUrl };
}

/**
 * Compresses an uploaded World Style Reference image into a crisp ~640px JPEG (~40-65 KB)
 * that is sharp enough for Gemini style matching while staying small enough to sync cleanly
 * per account inside Firestore `storyTimeUsers/{uid}/meta/preferences` and story documents.
 */
export async function compressStyleReferenceDataUrl(rawDataUrl: string): Promise<string> {
  return resizeDataUrl(rawDataUrl, 640, 640, "image/jpeg", 0.78);
}

/**
 * Removes a uniform outer studio background via border flood-fill with soft edge feathering
 * so "No Background" character sheets export as true alpha-transparent PNGs for 3D software.
 * When `trimPadding` is true, tight-crops empty outer transparency (with subtle margin) so
 * full-body figures fill tall vertical stage panels cleanly head-to-boots.
 */
export function exportTransparentPngDataUrl(
  sourceDataUrl: string,
  options?: { trimPadding?: boolean },
): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(sourceDataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(sourceDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      const w = canvas.width;
      const h = canvas.height;

      // Sample average corner color as the studio backdrop reference
      const sampleCoords: Array<[number, number]> = [
        [2, 2],
        [w - 3, 2],
        [2, h - 3],
        [w - 3, h - 3],
      ];
      let bgR = 0;
      let bgG = 0;
      let bgB = 0;
      for (const [sx, sy] of sampleCoords) {
        const idx = (Math.max(0, sy) * w + Math.max(0, sx)) * 4;
        bgR += data[idx] ?? 255;
        bgG += data[idx + 1] ?? 255;
        bgB += data[idx + 2] ?? 255;
      }
      bgR /= sampleCoords.length;
      bgG /= sampleCoords.length;
      bgB /= sampleCoords.length;

      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const hardThreshold = 32;
      const softThreshold = 74;

      function colorDist(pixelIdx: number): number {
        const i = pixelIdx * 4;
        const dr = (data[i] ?? 0) - bgR;
        const dg = (data[i + 1] ?? 0) - bgG;
        const db = (data[i + 2] ?? 0) - bgB;
        return Math.sqrt(dr * dr + dg * dg + db * db);
      }

      function enqueue(x: number, y: number) {
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const p = y * w + x;
        if (visited[p]) return;
        const dist = colorDist(p);
        if (dist <= softThreshold) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      }

      // Seed flood-fill from all 4 outer borders so interior white clothing/eyes stay untouched
      for (let x = 0; x < w; x++) {
        enqueue(x, 0);
        enqueue(x, h - 1);
      }
      for (let y = 0; y < h; y++) {
        enqueue(0, y);
        enqueue(w - 1, y);
      }

      while (head < tail) {
        const p = queue[head++]!;
        const dist = colorDist(p);
        const i = p * 4;
        if (dist <= hardThreshold) {
          data[i + 3] = 0;
          const x = p % w;
          const y = (p - x) / w;
          enqueue(x + 1, y);
          enqueue(x - 1, y);
          enqueue(x, y + 1);
          enqueue(x, y - 1);
        } else {
          // Soft anti-aliased edge feathering + background-color decontamination to eliminate white halo
          const ratio = Math.max(
            0,
            Math.min(1, (dist - hardThreshold) / (softThreshold - hardThreshold)),
          );
          const alpha = Math.pow(ratio, 1.35);
          data[i + 3] = Math.round((data[i + 3] ?? 255) * alpha);
          if (alpha > 0.05 && alpha < 0.98) {
            // Unmix outer backdrop color from semi-transparent edge pixels
            const unmix = Math.min(0.65, 1 - alpha);
            data[i] = Math.max(
              0,
              Math.min(255, Math.round(((data[i] ?? 0) - bgR * unmix) / (1 - unmix))),
            );
            data[i + 1] = Math.max(
              0,
              Math.min(255, Math.round(((data[i + 1] ?? 0) - bgG * unmix) / (1 - unmix))),
            );
            data[i + 2] = Math.max(
              0,
              Math.min(255, Math.round(((data[i + 2] ?? 0) - bgB * unmix) / (1 - unmix))),
            );
          }
        }
      }

      // Pass 2: Edge matte defringe + inward color decontamination (especially for legacy white backdrops)
      // Eliminates the 1-2px bright white halo around dark hair, arms, and clothing.
      const bgLuminance = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
      const isBrightBackdrop = bgLuminance > 185;
      const defringePasses = isBrightBackdrop ? 2 : 1;

      for (let pass = 0; pass < defringePasses; pass++) {
        const snapshotAlpha = new Uint8Array(w * h);
        for (let p = 0; p < w * h; p++) {
          snapshotAlpha[p] = data[p * 4 + 3] ?? 255;
        }

        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const p = y * w + x;
            const a = snapshotAlpha[p] ?? 0;
            if (a === 0) continue;

            // Check if this pixel touches any transparent pixel (silhouette edge)
            const touchesTransparent =
              (snapshotAlpha[p - 1] ?? 0) < 40 ||
              (snapshotAlpha[p + 1] ?? 0) < 40 ||
              (snapshotAlpha[p - w] ?? 0) < 40 ||
              (snapshotAlpha[p + w] ?? 0) < 40;

            if (!touchesTransparent) continue;

            const dist = colorDist(p);
            const i = p * 4;

            if (isBrightBackdrop && dist < 135) {
              // On legacy white-BG renders, fade bright fringe pixels and pull RGB from solid interior neighbor
              let sumR = 0;
              let sumG = 0;
              let sumB = 0;
              let count = 0;
              for (let dy = -2; dy <= 2; dy++) {
                for (let dx = -2; dx <= 2; dx++) {
                  const nx = x + dx;
                  const ny = y + dy;
                  if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                  const np = ny * w + nx;
                  if ((snapshotAlpha[np] ?? 0) > 220 && colorDist(np) > 135) {
                    const ni = np * 4;
                    sumR += data[ni] ?? 0;
                    sumG += data[ni + 1] ?? 0;
                    sumB += data[ni + 2] ?? 0;
                    count++;
                  }
                }
              }

              if (pass === 0 && dist < 95) {
                data[i + 3] = Math.round(a * 0.22);
              } else {
                data[i + 3] = Math.round(a * (dist < 110 ? 0.55 : 0.85));
              }

              if (count > 0) {
                data[i] = Math.round(sumR / count);
                data[i + 1] = Math.round(sumG / count);
                data[i + 2] = Math.round(sumB / count);
              }
            } else if (dist < 60) {
              data[i + 3] = Math.round(a * 0.5);
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);

      if (options?.trimPadding) {
        // Compute tight bounding box while ignoring isolated 1-3px corner noise specks
        const rowCounts = new Int32Array(h);
        const colCounts = new Int32Array(w);

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const alpha = data[(y * w + x) * 4 + 3] ?? 0;
            if (alpha > 48) {
              rowCounts[y] = (rowCounts[y] ?? 0) + 1;
              colCounts[x] = (colCounts[x] ?? 0) + 1;
            }
          }
        }

        const minPixelsPerLine = 4;
        let minY = 0;
        while (minY < h && (rowCounts[minY] ?? 0) < minPixelsPerLine) minY++;
        let maxY = h - 1;
        while (maxY > minY && (rowCounts[maxY] ?? 0) < minPixelsPerLine) maxY--;
        let minX = 0;
        while (minX < w && (colCounts[minX] ?? 0) < minPixelsPerLine) minX++;
        let maxX = w - 1;
        while (maxX > minX && (colCounts[maxX] ?? 0) < minPixelsPerLine) maxX--;

        if (maxX > minX && maxY > minY) {
          const padX = Math.round((maxX - minX) * 0.05);
          const padY = Math.round((maxY - minY) * 0.025);
          const cropX = Math.max(0, minX - padX);
          const cropY = Math.max(0, minY - padY);
          const cropW = Math.min(w - cropX, maxX - minX + padX * 2);
          const cropH = Math.min(h - cropY, maxY - minY + padY * 2);

          const trimmed = document.createElement("canvas");
          trimmed.width = cropW;
          trimmed.height = cropH;
          const tCtx = trimmed.getContext("2d");
          if (tCtx) {
            tCtx.drawImage(canvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
            try {
              resolve(trimmed.toDataURL("image/png"));
              return;
            } catch {
              // Fall through to untrimmed export
            }
          }
        }
      }

      try {
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(sourceDataUrl);
      }
    };
    img.onerror = () => resolve(sourceDataUrl);
    img.src = sourceDataUrl;
  });
}
