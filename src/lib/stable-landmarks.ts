import { loadModels, type LP } from "@/beauty-studio/lib/vision";

// Fixed crop scales/offsets (relative to the first-pass face size) so the same photo always yields the same landmarks.
const CROP_SCALES = [1.5, 1.9, 2.4];
const CROP_OFFSETS: [number, number][] = [[0, 0], [0.03, -0.03], [-0.03, 0.03]];
const CROP_OUTPUT_SIDE = 768;
const MAX_CACHE_ENTRIES = 8;

const cache = new Map<string, LP[]>();

function hashCanvas(canvas: HTMLCanvasElement): string {
  const context = canvas.getContext("2d");
  if (!context) return "";
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let hash = 2166136261;
  for (let i = 0; i < data.length; i += 13) hash = Math.imul(hash ^ data[i], 16777619);
  return `${canvas.width}x${canvas.height}:${(hash >>> 0).toString(16)}`;
}

function bounds(points: LP[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, size: Math.max(maxX - minX, maxY - minY) };
}

// Trimmed mean: drops the single highest and lowest sample so one bad detection cannot move a landmark.
function robustMean(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const kept = sorted.length >= 5 ? sorted.slice(1, -1) : sorted;
  return kept.reduce((total, value) => total + value, 0) / kept.length;
}

/**
 * A single detector pass jitters by a pixel or two between near-identical photos, and the report scores amplify that.
 * Re-detecting the face in several fixed crops and averaging the landmarks gives a stable, repeatable result.
 */
export async function refineLandmarks(canvas: HTMLCanvasElement, first: LP[]): Promise<LP[]> {
  const key = hashCanvas(canvas);
  const cached = key ? cache.get(key) : undefined;
  if (cached) return cached;

  const { face } = await loadModels();
  const width = canvas.width;
  const height = canvas.height;
  const reference = bounds(first);
  const samples: LP[][] = [first];
  const crop = document.createElement("canvas");
  const cropContext = crop.getContext("2d");

  if (cropContext && reference.size > 0) {
    for (const scale of CROP_SCALES) {
      for (const [offsetX, offsetY] of CROP_OFFSETS) {
        const side = reference.size * scale;
        const rw = Math.min(side, width);
        const rh = Math.min(side, height);
        const rx = Math.min(Math.max(reference.cx + offsetX * reference.size - rw / 2, 0), width - rw);
        const ry = Math.min(Math.max(reference.cy + offsetY * reference.size - rh / 2, 0), height - rh);
        const factor = CROP_OUTPUT_SIDE / Math.max(rw, rh);
        crop.width = Math.max(1, Math.round(rw * factor));
        crop.height = Math.max(1, Math.round(rh * factor));
        cropContext.drawImage(canvas, rx, ry, rw, rh, 0, 0, crop.width, crop.height);
        let detected: LP[] | null = null;
        try {
          const result = face.detect(crop);
          if (result.faceLandmarks?.length === 1) {
            detected = result.faceLandmarks[0].map((p) => ({ x: rx + p.x * rw, y: ry + p.y * rh, z: p.z * rw }));
          }
        } catch {
          detected = null;
        }
        if (!detected || detected.length !== first.length) continue;
        const found = bounds(detected);
        const shift = Math.hypot(found.cx - reference.cx, found.cy - reference.cy) / reference.size;
        const ratio = found.size / reference.size;
        if (shift < 0.12 && ratio > 0.85 && ratio < 1.15) samples.push(detected);
      }
    }
  }

  const refined = samples.length < 3
    ? first
    : first.map((_, index) => ({
      x: robustMean(samples.map((sample) => sample[index].x)),
      y: robustMean(samples.map((sample) => sample[index].y)),
      z: robustMean(samples.map((sample) => sample[index].z)),
    }));

  if (key) {
    if (cache.size >= MAX_CACHE_ENTRIES) cache.delete(cache.keys().next().value as string);
    cache.set(key, refined);
  }
  return refined;
}
