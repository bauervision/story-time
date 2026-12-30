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
  quality: number,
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
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      try {
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/**
 * Produces a crisp display image (stored in IndexedDB) plus a compact
 * thumbnail (stored inline in the Story JSON so localStorage & Firestore stay lightweight).
 */
export async function compressPortraitDataUrl(rawDataUrl: string): Promise<{
  fullDataUrl: string;
  thumbnailDataUrl: string;
}> {
  const [fullDataUrl, thumbnailDataUrl] = await Promise.all([
    resizeDataUrl(rawDataUrl, 1024, 1024, 0.88),
    resizeDataUrl(rawDataUrl, 240, 294, 0.72),
  ]);
  return { fullDataUrl, thumbnailDataUrl };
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

      const hardThreshold = 34;
      const softThreshold = 62;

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
          // Soft anti-aliased edge feathering
          const ratio = (dist - hardThreshold) / (softThreshold - hardThreshold);
          data[i + 3] = Math.round((data[i + 3] ?? 255) * Math.max(0, Math.min(1, ratio)));
        }
      }

      ctx.putImageData(imageData, 0, 0);

      if (options?.trimPadding) {
        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        let foundOpaque = false;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const alpha = data[(y * w + x) * 4 + 3] ?? 0;
            if (alpha > 24) {
              foundOpaque = true;
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (foundOpaque && maxX > minX && maxY > minY) {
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
