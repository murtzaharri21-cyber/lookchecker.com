import type { FaceLandmarker, ImageSegmenter } from "@mediapipe/tasks-vision";
import { quietMediapipeLogs } from "@/lib/quiet-mediapipe-logs";

export type Pt = { x: number; y: number; z: number };
export type Vec = { x: number; y: number };
export type Placement = { cx: number; cy: number; width: number; yaw?: number; roll?: number };
export type Removal = {
  rect: { x: number; y: number; size: number };
  hairPatch: HTMLCanvasElement | null;
  shavePatch: HTMLCanvasElement | null;
  hairColor: number[] | null;
  skinColor: number[];
  hairLength: "none" | "short" | "medium" | "long";
};
export type ScanReport = {
  method: "direct" | "zoom" | "wide" | "scan" | "rotated" | "manual";
  zoom: number;
  attempts: number;
  distance: "close" | "ideal" | "far";
  pose: "front" | "turned" | "profile";
  yawDeg: number;
  rollDeg: number;
  pitchDeg: number;
  ms: number;
  /** 0–100: how many independent re-checks agreed, and how tightly their landmarks matched. */
  confidence: number;
  passes: number;
  enhanced: boolean;
};
export type LivePose = { found: boolean; yawDeg: number; rollDeg: number; size: number; offset: number };
export type FaceScan = {
  w: number; h: number; pts: Pt[];
  faceWidth: number; faceHeight: number;
  roll: number; yaw: number; pitch: number;
  center: Vec; up: Vec; right: Vec;
  removal: Removal | null;
  report: ScanReport;
  manual: boolean;
  placement: Placement;
};
export type Meta = {
  triangles: number[];
  canonical: number[];
  hair: Record<string, { cx: number; fx: number; fy: number; width: number; roll: number }>;
  beard: Record<string, { pts: number[]; bbox: number[] }>;
};

export const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
export const LIPS_OUTER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
export const LIPS_INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];
const JAW = [323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93];
const N = 512;

type Engine = { landmarker: FaceLandmarker; segmenter: ImageSegmenter | null };
let enginePromise: Promise<Engine> | null = null;
function getEngine(): Promise<Engine> {
  if (!enginePromise) {
    enginePromise = (async () => {
      quietMediapipeLogs();
      const vision = await import("@mediapipe/tasks-vision");
      const files = await vision.FilesetResolver.forVisionTasks("/models");
      const landmarker = await vision.FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: "/models/face_landmarker.task", delegate: "CPU" },
        runningMode: "IMAGE", numFaces: 3, minFaceDetectionConfidence: 0.3, minFacePresenceConfidence: 0.3,
      });
      let segmenter: ImageSegmenter | null = null;
      try {
        segmenter = await vision.ImageSegmenter.createFromOptions(files, {
          baseOptions: { modelAssetPath: "/models/selfie_multiclass_256x256.tflite", delegate: "CPU" },
          runningMode: "IMAGE", outputCategoryMask: false, outputConfidenceMasks: true,
        });
      } catch (error) { console.warn("Hair segmentation is unavailable", error); }
      return { landmarker, segmenter };
    })();
    enginePromise.catch(() => { enginePromise = null; });
  }
  return enginePromise;
}

let metaPromise: Promise<Meta> | null = null;
export function getMeta(): Promise<Meta> {
  if (!metaPromise) {
    metaPromise = fetch("/images/overlays/meta.json").then((response) => {
      if (!response.ok) throw new Error("Style assets could not be loaded.");
      return response.json() as Promise<Meta>;
    });
    metaPromise.catch(() => { metaPromise = null; });
  }
  return metaPromise;
}

const images = new Map<string, Promise<HTMLImageElement>>();
export function loadImage(src: string): Promise<HTMLImageElement> {
  let hit = images.get(src);
  if (!hit) {
    hit = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("We couldn't open that photo. Please try a JPG, PNG, or WEBP image."));
      image.src = src;
    });
    hit.catch(() => images.delete(src));
    if (images.size > 60) images.delete(images.keys().next().value as string);
    images.set(src, hit);
  }
  return hit;
}

export async function preparePhoto(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Please choose a JPG, PNG, or WEBP photo.");
  if (file.size > 15 * 1024 * 1024) throw new Error("That photo is a little large. Please choose one under 15 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => { const el = new Image(); el.onload = () => resolve(el); el.onerror = () => reject(new Error("We couldn't open that photo.")); el.src = url; });
    // Keep extra resolution so small, far-away faces still have detail after zooming in.
    const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = makeCanvas(Math.round(image.naturalWidth * scale), Math.round(image.naturalHeight * scale));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.92);
  } finally { URL.revokeObjectURL(url); }
}

function makeCanvas(w: number, h: number) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
function median(values: number[]) { if (!values.length) return 0; values.sort((a, b) => a - b); return values[values.length >> 1]; }

function blur(src: Float32Array, n: number, r: number): Float32Array {
  const tmp = new Float32Array(n * n), out = new Float32Array(n * n), d = 2 * r + 1;
  for (let y = 0; y < n; y++) {
    const row = y * n; let s = 0;
    for (let x = -r; x <= r; x++) s += src[row + Math.min(n - 1, Math.max(0, x))];
    for (let x = 0; x < n; x++) { tmp[row + x] = s / d; s += src[row + Math.min(n - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < n; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += tmp[Math.min(n - 1, Math.max(0, y)) * n + x];
    for (let y = 0; y < n; y++) { out[y * n + x] = s / d; s += tmp[Math.min(n - 1, y + r + 1) * n + x] - tmp[Math.max(0, y - r) * n + x]; }
  }
  return out;
}
function dilate(src: Float32Array, n: number, r: number): Float32Array {
  const tmp = new Float32Array(n * n), out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let m = 0; const a = Math.max(0, x - r), b = Math.min(n - 1, x + r); for (let k = a; k <= b; k++) { const v = src[y * n + k]; if (v > m) m = v; } tmp[y * n + x] = m; }
  for (let y = 0; y < n; y++) { const a = Math.max(0, y - r), b = Math.min(n - 1, y + r); for (let x = 0; x < n; x++) { let m = 0; for (let k = a; k <= b; k++) { const v = tmp[k * n + x]; if (v > m) m = v; } out[y * n + x] = m; } }
  return out;
}

/** Push-pull inpainting: fills every pixel whose weight is 0 with a smooth extrapolation of the known pixels. */
function pushPull(color: Float32Array, weight: Float32Array, n: number, fallback: number[]): Float32Array {
  const cols: Float32Array[] = [color.slice()], ws: Float32Array[] = [weight];
  let size = n;
  while (size > 1) {
    const half = size >> 1, pc = cols[cols.length - 1], pw = ws[ws.length - 1];
    const c = new Float32Array(half * half * 3), ww = new Float32Array(half * half);
    for (let y = 0; y < half; y++) for (let x = 0; x < half; x++) {
      let r = 0, g = 0, b = 0, s = 0;
      for (let j = 0; j < 4; j++) { const i = (y * 2 + (j >> 1)) * size + x * 2 + (j & 1), wv = pw[i]; if (wv > 0) { r += pc[i * 3] * wv; g += pc[i * 3 + 1] * wv; b += pc[i * 3 + 2] * wv; s += wv; } }
      const o = y * half + x;
      if (s > 0) { c[o * 3] = r / s; c[o * 3 + 1] = g / s; c[o * 3 + 2] = b / s; ww[o] = Math.min(1, s); }
    }
    cols.push(c); ws.push(ww); size = half;
  }
  if (ws[ws.length - 1][0] <= 0) cols[cols.length - 1].set(fallback);
  for (let level = cols.length - 2; level >= 0; level--) {
    const fine = cols[level], fw = ws[level], coarse = cols[level + 1], fs = n >> level, cs = fs >> 1;
    for (let y = 0; y < fs; y++) for (let x = 0; x < fs; x++) {
      const i = y * fs + x, wv = fw[i];
      if (wv >= 1) continue;
      const sx = Math.min(cs - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), sy = Math.min(cs - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
      const x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(cs - 1, x0 + 1), y1 = Math.min(cs - 1, y0 + 1), tx = sx - x0, ty = sy - y0;
      for (let ch = 0; ch < 3; ch++) {
        const v = (coarse[(y0 * cs + x0) * 3 + ch] * (1 - tx) + coarse[(y0 * cs + x1) * 3 + ch] * tx) * (1 - ty) + (coarse[(y1 * cs + x0) * 3 + ch] * (1 - tx) + coarse[(y1 * cs + x1) * 3 + ch] * tx) * ty;
        fine[i * 3 + ch] = fine[i * 3 + ch] * wv + v * (1 - wv);
      }
    }
  }
  return cols[0];
}

function derive(pts: Pt[]) {
  const L = pts[234], R = pts[454], top = pts[10], chin = pts[152];
  const d3 = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const faceWidth = d3(L, R), faceHeight = d3(top, chin);
  let rx = pts[263].x - pts[33].x, ry = pts[263].y - pts[33].y;
  const rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl;
  let ux = ry, uy = -rx;
  if (ux * (top.x - chin.x) + uy * (top.y - chin.y) < 0) { ux = -ux; uy = -uy; }
  const center = { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2 };
  const nose = pts[4];
  // Two independent yaw estimates: how far the nose slides sideways, and the depth difference between the cheeks.
  const yawNose = Math.asin(Math.max(-1, Math.min(1, ((nose.x - center.x) * rx + (nose.y - center.y) * ry) / (faceWidth * 0.5))));
  const yawDepth = Math.atan2(R.z - L.z, Math.hypot(R.x - L.x, R.y - L.y));
  const yaw = yawNose * yawDepth > 0 ? yawNose * 0.6 + yawDepth * 0.4 : yawNose;
  const pitch = Math.atan2(chin.z - top.z, Math.hypot(chin.x - top.x, chin.y - top.y));
  return { faceWidth, faceHeight, roll: Math.atan2(ry, rx), yaw, pitch, center, up: { x: ux, y: uy }, right: { x: rx, y: ry }, yawNose, yawDepth };
}

/** Removes existing hair (and stubble) with segmentation-guided inpainting, returning patches to composite later. */
function buildRemoval(image: HTMLImageElement, w: number, h: number, pts: Pt[], d: ReturnType<typeof derive>, segmenter: ImageSegmenter): Removal | null {
  const { faceWidth: W, faceHeight: H, up, right, yaw, center } = d;
  const size = Math.min(Math.max(W * 4.8, H * 3.7), Math.max(w, h) * 1.8);
  const rect = { x: center.x - size / 2, y: center.y - size * 0.4, size };
  const k = N / size;
  const canvas = makeCanvas(N, N);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#8a8580"; ctx.fillRect(0, 0, N, N);
  ctx.setTransform(k, 0, 0, k, -rect.x * k, -rect.y * k); ctx.drawImage(image, 0, 0); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const result = segmenter.segment(canvas);
  const cm = result.confidenceMasks;
  if (!cm || cm.length < 5) { result.close(); return null; }
  const mw = cm[0].width, mh = cm[0].height;
  const grab = (index: number) => {
    const a = cm[index].getAsFloat32Array(), o = new Float32Array(N * N);
    for (let y = 0; y < N; y++) { const row = Math.min(mh - 1, Math.floor((y * mh) / N)) * mw; for (let x = 0; x < N; x++) o[y * N + x] = a[row + Math.min(mw - 1, Math.floor((x * mw) / N))]; }
    return o;
  };
  const bg = grab(0), hair = grab(1), body = grab(2), face = grab(3), clothes = grab(4);
  result.close();
  const px = ctx.getImageData(0, 0, N, N).data;
  const cp = (p: Vec) => ({ x: (p.x - rect.x) * k, y: (p.y - rect.y) * k });
  const angle = Math.atan2(right.y, right.x);

  // Skin tone: median of cheek, nose-bridge and mid-face samples.
  const rs: number[] = [], gs: number[] = [], bs: number[] = [];
  const rad = Math.max(2, W * k * 0.035);
  for (const idx of [205, 425, 50, 280, 6, 197, 195]) {
    const c = cp(pts[idx]);
    for (let y = Math.round(c.y - rad); y <= c.y + rad; y++) for (let x = Math.round(c.x - rad); x <= c.x + rad; x++) {
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const i = (y * N + x) * 4; rs.push(px[i]); gs.push(px[i + 1]); bs.push(px[i + 2]);
    }
  }
  if (rs.length < 8) return null;
  const skin = [median(rs), median(gs), median(bs)];

  // Current hair: colour, coverage and how far down it reaches.
  const hr: number[] = [], hg: number[] = [], hb: number[] = [];
  let hairCount = 0, lowest = -1;
  for (let y = 0; y < N; y++) {
    let rowCount = 0;
    for (let x = 0; x < N; x++) { const i = y * N + x; if (hair[i] > 0.6) { hairCount++; rowCount++; if (hair[i] > 0.9 && i % 7 === 0) { hr.push(px[i * 4]); hg.push(px[i * 4 + 1]); hb.push(px[i * 4 + 2]); } } }
    if (rowCount >= 5) lowest = y;
  }
  const hairColor = hr.length > 40 ? [median(hr), median(hg), median(hb)] : null;
  // Low-chroma colour casts (blue shade, green foliage light) are not real hair colours: fold them back onto the natural axis.
  if (hairColor && Math.max(...hairColor) - Math.min(...hairColor) < 45) { hairColor[1] = Math.min(hairColor[1], hairColor[0]); hairColor[2] = Math.min(hairColor[2], hairColor[1]); }

  const mask = makeCanvas(N, N);
  const m = mask.getContext("2d", { willReadFrequently: true })!;
  m.fillStyle = "#fff";
  const read = () => { const data = m.getImageData(0, 0, N, N).data, o = new Float32Array(N * N); for (let i = 0; i < N * N; i++) o[i] = data[i * 4 + 3] / 255; return o; };
  const wipe = () => m.clearRect(0, 0, N, N);
  const poly = (indices: number[], grow = 0, origin?: Vec) => {
    m.beginPath();
    indices.forEach((idx, j) => { let p: Vec = pts[idx]; if (grow && origin) p = { x: p.x + (p.x - origin.x) * grow, y: p.y + (p.y - origin.y) * grow }; const c = cp(p); if (j) m.lineTo(c.x, c.y); else m.moveTo(c.x, c.y); });
    m.closePath();
  };

  // Eyes, brows, lips and nostrils are not skin: keep them out of the samples used to rebuild skin.
  const blob = (a: number, b: number) => { const c = cp({ x: (pts[a].x + pts[b].x) / 2 + up.x * W * 0.035, y: (pts[a].y + pts[b].y) / 2 + up.y * W * 0.035 }); m.beginPath(); m.ellipse(c.x, c.y, W * k * 0.17, W * k * 0.14, angle, 0, Math.PI * 2); m.fill(); };
  blob(33, 133); blob(362, 263);
  poly(LIPS_OUTER, 0.25, pts[13]); m.fill();
  const nostrils = cp(pts[2]);
  m.beginPath(); m.arc(nostrils.x, nostrils.y, W * k * 0.075, 0, Math.PI * 2); m.fill();
  const features = read();
  wipe();

  // Wide removal outside the face catches flyaway strands; a tighter, feathered edge protects real forehead skin.
  const hairD = dilate(hair, N, 4), softWide = blur(hairD, N, 3), softTight = blur(dilate(hair, N, 2), N, 8);
  const color = new Float32Array(N * N * 3), skinW = new Float32Array(N * N), envW = new Float32Array(N * N), bgW = new Float32Array(N * N), torsoW = new Float32Array(N * N), neckW = new Float32Array(N * N);
  let bgCount = 0, torsoCount = 0, neckCount = 0, neckReach = 0;
  const chin = pts[152];
  for (let y = 0; y < N; y++) {
    const iy = rect.y + (y + 0.5) / k;
    for (let x = 0; x < N; x++) {
      const i = y * N + x, r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
      color[i * 3] = r; color[i * 3 + 1] = g; color[i * 3 + 2] = b;
      if (hairD[i] >= 0.12) continue;
      const dr = r - skin[0], dg = g - skin[1], db = b - skin[2];
      // Local skin (including shaded skin) so rebuilt areas follow the photo's lighting.
      if (face[i] > 0.6 && features[i] < 0.5 && r + g + b > 40 && dr * dr + dg * dg + db * db < 22500) skinW[i] = 1;
      const ix = rect.x + (x + 0.5) / k;
      if (face[i] >= 0.35 || ix < 0 || iy < 0 || ix >= w || iy >= h) continue;
      envW[i] = body[i] > 0.5 ? 0.12 : 1;
      // Keep background, clothing and neck skin as separate sources so each hidden region is rebuilt from the right one.
      if (bg[i] > 0.5) { bgW[i] = 1; bgCount++; }
      else if (clothes[i] > 0.5) { torsoW[i] = 1; torsoCount++; }
      else if (body[i] > 0.5) {
        // Bare skin also describes the torso (weakly, so clothing wins where both are nearby) and tells us how wide the neck is.
        neckW[i] = 1; torsoW[i] = 0.25; neckCount++;
        const ox = ix - chin.x, oy = iy - chin.y, down = -(ox * up.x + oy * up.y), side = Math.abs(ox * right.x + oy * right.y);
        if (down > 0.08 * H && down < 0.3 * H && side < 0.34 * W && side > neckReach) neckReach = side;
      }
    }
  }
  const skinFill = pushPull(color, skinW, N, skin);
  const bgFill = pushPull(color, bgCount > 200 ? bgW : envW, N, skin);
  const neckFill = neckCount > 30 ? pushPull(color, neckW, N, skin) : null;
  const torsoFill = torsoCount + neckCount > 60 ? pushPull(color, torsoW, N, skin) : null;
  const neckHalf = Math.min(0.31 * W, Math.max(0.245 * W, neckReach + 0.015 * W));

  // Head mask: detected face outline plus an estimated cranium, so hair over the scalp becomes skin and the rest becomes background.
  // The mesh outline sits just inside the true edge of the face, so grow it slightly before using it as "face".
  poly(OVAL, 0.035, pts[4]); m.fill();
  const ovalRaw = read(), oval = blur(ovalRaw, N, 3), nearFace = blur(ovalRaw, N, 12);
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw), sil = Math.sqrt(cosY * cosY + 1.5 * sinY * sinY);
  const C = { x: center.x - right.x * sinY * W * 0.1 + up.x * W * 0.02, y: center.y - right.y * sinY * W * 0.1 + up.y * W * 0.02 };
  const crown = { x: pts[10].x + up.x * H * 0.24, y: pts[10].y + up.y * H * 0.24 };
  const radX = W * 0.53 * sil, radY = Math.max(W * 0.5, (crown.x - C.x) * up.x + (crown.y - C.y) * up.y);
  const Cc = cp(C);
  m.save(); m.translate(Cc.x, Cc.y); m.rotate(angle);
  m.beginPath(); m.ellipse(0, 0, radX * k, radY * k, 0, Math.PI, Math.PI * 2); m.rect(-radX * k, -1, radX * 2 * k, radY * k * 0.1); m.fill(); m.restore();
  const head = blur(read(), N, 3);
  // The skull can never be larger than the visible head, so clip the estimate to the real hair-and-face silhouette.
  const solid = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) solid[i] = hair[i] > 0.5 || face[i] > 0.5 ? 1 : 0;
  const silhouette = blur(dilate(solid, N, 2), N, 3);
  for (let i = 0; i < N * N; i++) head[i] *= smooth(0.25, 0.7, silhouette[i]);

  const noise = (i: number) => ((Math.imul(i + 1, 2654435761) >>> 0) / 4294967296 - 0.5);
  const hairPatch = makeCanvas(N, N);
  const hctx = hairPatch.getContext("2d")!;
  const hout = hctx.createImageData(N, N);
  let painted = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    const a = smooth(0.2, 0.55, softWide[i]) * (1 - oval[i]) + smooth(0.28, 0.8, softTight[i]) * oval[i];
    if (a <= 0.004) continue;
    painted++;
    const s = head[i];
    const dx = (x - Cc.x) / k, dy = (y - Cc.y) / k;
    const u = (dx * right.x + dy * right.y) / radX, v = (dx * up.x + dy * up.y) / radY;
    const shade = v > -0.1 ? 1 - 0.22 * smooth(0.62, 1.03, Math.sqrt(u * u + v * v)) : 1;
    // A shaved scalp keeps a shadow of the hair that grew there, strongest at the sides where hair is densest.
    const follicle = hairColor ? (0.1 + 0.16 * smooth(0.4, 0.95, Math.abs(u))) * s * (1 - 0.7 * oval[i]) : 0;
    const grain = noise(i) * 6;
    // What was hidden behind this hair? Shoulders and chest below the shoulder line, neck under the chin, background elsewhere.
    const rx = rect.x + (x + 0.5) / k - chin.x, ry = rect.y + (y + 0.5) / k - chin.y;
    const below = -(rx * up.x + ry * up.y), aside = Math.abs(rx * right.x + ry * right.y);
    const torso = torsoFill ? smooth(-0.04 * W, 0.04 * W, below - (0.34 * H + 0.42 * Math.max(0, aside - 0.3 * W))) : 0;
    // The jaw casts a soft shadow on the neck right beneath it; without it a rebuilt neck merges into the face.
    const jawShade = 1 - 0.26 * smooth(0.04, 0.5, nearFace[i]) * (1 - oval[i]);
    const neck = neckFill ? (1 - smooth(neckHalf - 0.03 * W, neckHalf + 0.05 * W, aside)) * smooth(-0.02 * W, 0.05 * W, below) * (1 - torso) : 0;
    for (let ch = 0; ch < 3; ch++) {
      let sk = (skinFill[i * 3 + ch] * 0.9 + skin[ch] * 0.1) * 0.97 * shade;
      if (hairColor) sk = sk * (1 - follicle) + hairColor[ch] * follicle;
      const env = bgFill[i * 3 + ch] * (1 - torso - neck) + (torsoFill ? torsoFill[i * 3 + ch] * torso : 0) + (neckFill ? neckFill[i * 3 + ch] * neck * jawShade : 0);
      hout.data[i * 4 + ch] = env * (1 - s) + sk * s + grain;
    }
    hout.data[i * 4 + 3] = Math.round(a * 255);
  }
  hctx.putImageData(hout, 0, 0);

  // Smart shave: lighten only the pixels in the beard zone that are clearly darker than the surrounding skin.
  wipe();
  const noseTip = pts[4];
  m.beginPath();
  JAW.forEach((idx, j) => { const p = pts[idx]; const c = cp({ x: p.x + (p.x - noseTip.x) * 0.09, y: p.y + (p.y - noseTip.y) * 0.09 }); if (j) m.lineTo(c.x, c.y); else m.moveTo(c.x, c.y); });
  const under = { x: pts[2].x + (pts[0].x - pts[2].x) * 0.15, y: pts[2].y + (pts[0].y - pts[2].y) * 0.15 };
  const mid = (p: Vec) => cp({ x: (p.x + under.x) / 2, y: (p.y + under.y) / 2 });
  const a93 = mid(pts[93]), a323 = mid(pts[323]), cu = cp(under);
  m.lineTo(a93.x, a93.y); m.lineTo(cu.x, cu.y); m.lineTo(a323.x, a323.y); m.closePath(); m.fill();
  m.globalCompositeOperation = "destination-out"; poly(LIPS_OUTER); m.fill(); m.globalCompositeOperation = "source-over";
  const zone = blur(read(), N, 2);
  const shavePatch = makeCanvas(N, N);
  const sctx = shavePatch.getContext("2d")!;
  const sout = sctx.createImageData(N, N);
  let shaved = 0;
  for (let i = 0; i < N * N; i++) {
    if (zone[i] < 0.02) continue;
    const fillLum = lum(skinFill[i * 3], skinFill[i * 3 + 1], skinFill[i * 3 + 2]);
    const rel = (fillLum - lum(px[i * 4], px[i * 4 + 1], px[i * 4 + 2])) / Math.max(40, fillLum);
    const a = smooth(0.1, 0.32, rel) * zone[i] * 0.95;
    if (a <= 0.004) continue;
    shaved++;
    const grain = noise(i) * 5;
    for (let ch = 0; ch < 3; ch++) sout.data[i * 4 + ch] = skinFill[i * 3 + ch] + grain;
    sout.data[i * 4 + 3] = Math.round(a * 255);
  }
  sctx.putImageData(sout, 0, 0);

  const coverage = hairCount / Math.max(1, W * k * H * k);
  const rel = (lowest - cp(pts[152]).y) / (H * k);
  const hairLength: Removal["hairLength"] = coverage < 0.12 ? "none" : rel > 0.25 ? "long" : rel > -0.2 ? "medium" : "short";
  return { rect, skinColor: skin, hairLength, hairColor, hairPatch: painted > 40 ? hairPatch : null, shavePatch: shaved > 20 ? shavePatch : null };
}

type ScanBase = Pick<ScanReport, "method" | "zoom" | "attempts" | "ms" | "confidence" | "passes" | "enhanced">;
const NO_SCAN: ScanBase = { method: "manual", zoom: 1, attempts: 0, ms: 0, confidence: 0, passes: 0, enhanced: false };

function buildScan(image: HTMLImageElement, pts: Pt[], segmenter: ImageSegmenter | null, base: ScanBase, manual: boolean, placement?: Placement): FaceScan {
  const w = image.naturalWidth, h = image.naturalHeight;
  const d = derive(pts);
  let removal: Removal | null = null;
  if (segmenter) { try { removal = buildRemoval(image, w, h, pts, d, segmenter); } catch (error) { console.warn("Hair removal is unavailable for this photo", error); } }
  const fraction = d.faceWidth / Math.min(w, h), absYaw = Math.abs(d.yaw), deg = (v: number) => Math.round((v * 180) / Math.PI);
  return {
    w, h, pts, faceWidth: d.faceWidth, faceHeight: d.faceHeight, roll: d.roll, yaw: d.yaw, pitch: d.pitch, center: d.center, up: d.up, right: d.right,
    removal, manual, placement: placement ?? { cx: d.center.x, cy: d.center.y, width: d.faceWidth, yaw: 0, roll: 0 },
    report: { ...base, distance: fraction > 0.5 ? "close" : fraction < 0.14 ? "far" : "ideal", pose: absYaw < 0.21 ? "front" : absYaw < 0.65 ? "turned" : "profile", yawDeg: deg(d.yaw), rollDeg: deg(d.roll), pitchDeg: deg(d.pitch) },
  };
}

/** Positions the neutral 3D face mesh at a given place, size, head turn and tilt. */
function placeCanonical(canonical: number[], p: Placement): Pt[] {
  const cosY = Math.cos(p.yaw ?? 0), sinY = Math.sin(p.yaw ?? 0), cosR = Math.cos(p.roll ?? 0), sinR = Math.sin(p.roll ?? 0);
  const pts: Pt[] = [];
  for (let i = 0; i + 2 < canonical.length; i += 3) {
    const x0 = canonical[i], y0 = canonical[i + 1], z0 = canonical[i + 2];
    const x1 = x0 * cosY - z0 * sinY, z1 = x0 * sinY + z0 * cosY; // turn the head about its vertical axis
    pts.push({ x: p.cx + (x1 * cosR - y0 * sinR) * p.width, y: p.cy + (x1 * sinR + y0 * cosR) * p.width, z: z1 * p.width });
  }
  return pts;
}

/** Manual fallback: positions a neutral face mesh so every layer still works when no face can be detected. */
export async function rebuildManual(image: HTMLImageElement, meta: Meta, placement: Placement): Promise<FaceScan> {
  let segmenter: ImageSegmenter | null = null;
  try { segmenter = (await getEngine()).segmenter; } catch { /* manual mode works without the engine */ }
  return buildScan(image, placeCanonical(meta.canonical, placement), segmenter, NO_SCAN, true, placement);
}

/** For every landmark, the index of its mirror twin (found once from the neutral mesh). */
let mirrorTwins: Int32Array | null = null;
function mirrorMap(meta: Meta): Int32Array {
  if (mirrorTwins) return mirrorTwins;
  const c = meta.canonical, n = Math.floor(c.length / 3), map = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let best = i, bestD = Infinity;
    for (let j = 0; j < n; j++) { const dx = c[j * 3] + c[i * 3], dy = c[j * 3 + 1] - c[i * 3 + 1], dz = c[j * 3 + 2] - c[i * 3 + 2], dist = dx * dx + dy * dy + dz * dz; if (dist < bestD) { bestD = dist; best = j; } }
    map[i] = best;
  }
  mirrorTwins = map;
  return map;
}

/** Contrast recovery for dark, backlit or washed-out photos: stretch the levels and pull the midtones to middle grey. */
function enhance(ctx: CanvasRenderingContext2D, size: number) {
  const img = ctx.getImageData(0, 0, size, size), p = img.data, hist = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 16) hist[Math.round(lum(p[i], p[i + 1], p[i + 2]))]++;
  const total = p.length / 16;
  let acc = 0, lo = 0, hi = 255, mid = 128;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc < total * 0.02) lo = v; if (acc < total * 0.5) mid = v; if (acc < total * 0.98) hi = v; }
  if (hi - lo < 8) return;
  const m = Math.min(0.95, Math.max(0.05, (mid - lo) / (hi - lo)));
  const gamma = Math.min(2.4, Math.max(0.4, Math.log(0.45) / Math.log(m)));
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) lut[v] = 255 * Math.pow(Math.min(1, Math.max(0, (v - lo) / (hi - lo))), gamma);
  for (let i = 0; i < p.length; i += 4) { p[i] = lut[p[i]]; p[i + 1] = lut[p[i + 1]]; p[i + 2] = lut[p[i + 2]]; }
  ctx.putImageData(img, 0, 0);
}

/** Lightweight single-pass check used for live camera guidance. */
let probe: HTMLCanvasElement | null = null;
export async function quickPose(video: HTMLVideoElement): Promise<LivePose | null> {
  let engine: Engine;
  try { engine = await getEngine(); } catch { return null; }
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  const scale = 384 / Math.max(vw, vh);
  if (!probe) probe = makeCanvas(8, 8);
  probe.width = Math.round(vw * scale); probe.height = Math.round(vh * scale);
  probe.getContext("2d")!.drawImage(video, 0, 0, probe.width, probe.height);
  let faces;
  try { faces = engine.landmarker.detect(probe).faceLandmarks; } catch { return null; }
  const face = faces[0];
  if (!face || face.length < 468) return { found: false, yawDeg: 0, rollDeg: 0, size: 0, offset: 0 };
  const pw = probe.width, ph = probe.height;
  const d = derive(face.map((q) => ({ x: q.x * pw, y: q.y * ph, z: q.z * pw })));
  return { found: true, yawDeg: Math.round((d.yaw * 180) / Math.PI), rollDeg: Math.round((d.roll * 180) / Math.PI), size: d.faceWidth / Math.min(pw, ph), offset: Math.hypot(d.center.x / pw - 0.5, d.center.y / ph - 0.5) };
}

type Candidate = { cx: number; cy: number; size: number; rot: number; label: ScanReport["method"]; flip?: boolean; enhance?: boolean };
type Blob = { cx: number; cy: number; size: number; area: number };
type Hints = { blobs: Blob[]; person: { x: number; y: number; w: number; h: number } | null; turn: number };

/** Coarse segmentation of the whole photo to find where skin, hair and people are, so we know where to zoom. */
function findHints(segmenter: ImageSegmenter, image: HTMLImageElement, w: number, h: number): Hints {
  const s = 384 / Math.max(w, h), gw = Math.max(8, Math.round(w * s)), gh = Math.max(8, Math.round(h * s));
  const c = makeCanvas(gw, gh);
  c.getContext("2d")!.drawImage(image, 0, 0, gw, gh);
  const result = segmenter.segment(c);
  const cm = result.confidenceMasks;
  if (!cm || cm.length < 4) { result.close(); return { blobs: [], person: null, turn: 0 }; }
  const mw = cm[0].width, mh = cm[0].height, face = cm[3].getAsFloat32Array(), bg = cm[0].getAsFloat32Array();
  const seen = new Uint8Array(mw * mh), stack = new Int32Array(mw * mh), blobs: Blob[] = [];
  let px0 = mw, py0 = mh, px1 = -1, py1 = -1;
  for (let i = 0; i < mw * mh; i++) {
    if (bg[i] < 0.5) { const x = i % mw, y = (i / mw) | 0; if (x < px0) px0 = x; if (x > px1) px1 = x; if (y < py0) py0 = y; if (y > py1) py1 = y; }
    if (face[i] <= 0.5 || seen[i]) continue;
    let top = 0, count = 0, x0 = mw, y0 = mh, x1 = 0, y1 = 0;
    stack[top++] = i; seen[i] = 1;
    while (top) {
      const p = stack[--top], x = p % mw, y = (p / mw) | 0;
      count++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && !seen[p - 1] && face[p - 1] > 0.5) { seen[p - 1] = 1; stack[top++] = p - 1; }
      if (x < mw - 1 && !seen[p + 1] && face[p + 1] > 0.5) { seen[p + 1] = 1; stack[top++] = p + 1; }
      if (y > 0 && !seen[p - mw] && face[p - mw] > 0.5) { seen[p - mw] = 1; stack[top++] = p - mw; }
      if (y < mh - 1 && !seen[p + mw] && face[p + mw] > 0.5) { seen[p + mw] = 1; stack[top++] = p + mw; }
    }
    if (count >= 4) blobs.push({ cx: ((x0 + x1 + 1) / 2) * (w / mw), cy: ((y0 + y1 + 1) / 2) * (h / mh), size: Math.max(((x1 - x0 + 1) * w) / mw, ((y1 - y0 + 1) * h) / mh), area: count });
  }
  blobs.sort((a, b) => b.area - a.area);
  // Which way is the head facing? Compare where the face skin sits inside the whole head (face plus hair):
  // in a profile the skin is pushed to one side and the hair to the other.
  let turn = 0;
  const lead = blobs[0];
  if (lead) {
    const hair = cm[1].getAsFloat32Array();
    const bx = (lead.cx * mw) / w, by = (lead.cy * mh) / h, reach = ((lead.size * mw) / w) * 1.6;
    let x0 = mw, x1 = -1;
    for (let y = Math.max(0, Math.floor(by - reach)); y < Math.min(mh, by + reach); y++) for (let x = Math.max(0, Math.floor(bx - reach)); x < Math.min(mw, bx + reach); x++) {
      const i = y * mw + x;
      if (hair[i] > 0.5 || face[i] > 0.5) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
    }
    if (x1 > x0) turn = Math.max(-1.4, Math.min(1.4, ((bx - (x0 + x1) / 2) / ((x1 - x0 + 1) / 2)) * 2.2));
  }
  result.close();
  return { blobs: blobs.slice(0, 4), turn, person: px1 >= 0 ? { x: (px0 * w) / mw, y: (py0 * h) / mh, w: ((px1 - px0 + 1) * w) / mw, h: ((py1 - py0 + 1) * h) / mh } : null };
}

/**
 * Multi-pass face search. The landmark model only sees faces that fill a good part of its input, so we feed it
 * the whole photo, segmentation-guided zooms, padded views (extreme close-ups), contrast-recovered views (dark or
 * backlit photos), a sliding window pyramid (distant people) and views rotated all the way round (tilted,
 * sideways or upside-down heads). A hit is then re-measured on tight upright crops at several scales and in a
 * mirror image, and only landmarks that agree are averaged.
 */
export async function scanPortrait(image: HTMLImageElement, meta: Meta): Promise<FaceScan> {
  const started = performance.now();
  const w = image.naturalWidth, h = image.naturalHeight;
  let engine: Engine | null = null;
  try { engine = await getEngine(); } catch (error) { console.warn("Face engine is unavailable", error); }
  const defaultPlacement: Placement = { cx: w / 2, cy: h * 0.42, width: Math.min(w, h) * 0.36, yaw: 0, roll: 0 };
  if (!engine) return buildScan(image, placeCanonical(meta.canonical, defaultPlacement), null, NO_SCAN, true, defaultPlacement);
  const { landmarker, segmenter } = engine;
  const twins = mirrorMap(meta);

  const S = 512;
  const work = makeCanvas(S, S);
  const wctx = work.getContext("2d", { willReadFrequently: true })!;
  let attempts = 0;
  const tryCandidate = (c: Candidate): Pt[] | null => {
    attempts++;
    const k = S / c.size, mirror = c.flip ? -1 : 1;
    wctx.setTransform(1, 0, 0, 1, 0, 0); wctx.fillStyle = "#8a8580"; wctx.fillRect(0, 0, S, S);
    wctx.translate(S / 2, S / 2); wctx.scale(mirror, 1); wctx.rotate(-c.rot); wctx.scale(k, k); wctx.translate(-c.cx, -c.cy);
    wctx.drawImage(image, 0, 0);
    wctx.setTransform(1, 0, 0, 1, 0, 0);
    if (c.enhance) enhance(wctx, S);
    let faces;
    try { faces = landmarker.detect(work).faceLandmarks; } catch { return null; }
    let best: Pt[] | null = null, bestScore = 0;
    const cos = Math.cos(c.rot), sin = Math.sin(c.rot);
    for (const f of faces) {
      if (f.length < 468) continue;
      const fw = Math.hypot(f[454].x - f[234].x, f[454].y - f[234].y, f[454].z - f[234].z);
      const off = Math.hypot((f[454].x + f[234].x) / 2 - 0.5, (f[10].y + f[152].y) / 2 - 0.5);
      const score = fw * (1.2 - Math.min(1, off));
      if (fw < 0.035 || score <= bestScore) continue;
      bestScore = score;
      const raw = f.map((p) => { const x = ((p.x * S - S / 2) * mirror) / k, y = (p.y * S - S / 2) / k; return { x: c.cx + x * cos - y * sin, y: c.cy + x * sin + y * cos, z: (p.z * S) / k }; });
      // In a mirrored view every landmark was measured as its twin, so swap them back.
      best = c.flip ? raw.map((_, i) => raw[twins[i] < raw.length ? twins[i] : i]) : raw;
    }
    return best;
  };
  const span = (p: Pt[]) => Math.hypot(p[454].x - p[234].x, p[454].y - p[234].y, p[454].z - p[234].z) || 1;
  const refine = (pts: Pt[], boosted: boolean): { pts: Pt[]; passes: number; agreement: number } | null => {
    const d = derive(pts);
    const base: Candidate = { cx: (pts[10].x + pts[152].x + pts[234].x + pts[454].x) / 4, cy: (pts[10].y + pts[152].y + pts[234].y + pts[454].y) / 4, size: Math.max(d.faceWidth, d.faceHeight) * 2.3, rot: d.roll, label: "direct", enhance: boosted };
    const first = tryCandidate(base) ?? tryCandidate({ ...base, size: base.size * 1.5 });
    if (!first) return null; // a real face survives a tight, upright re-check; false positives do not
    const sets = [first], fw = span(first);
    for (const variant of [{ size: 0.86 }, { size: 1.2 }, { size: 1, flip: true }]) {
      const hit = tryCandidate({ ...base, size: base.size * variant.size, flip: variant.flip });
      if (hit && Math.hypot(hit[1].x - first[1].x, hit[1].y - first[1].y) < fw * 0.08 && Math.abs(span(hit) / fw - 1) < 0.12) sets.push(hit);
    }
    const average = first.map((_, i) => { let x = 0, y = 0, z = 0; for (const set of sets) { x += set[i].x; y += set[i].y; z += set[i].z; } return { x: x / sets.length, y: y / sets.length, z: z / sets.length }; });
    let spread = 0, count = 0;
    for (const set of sets) for (let i = 0; i < average.length; i += 6) { spread += Math.hypot(set[i].x - average[i].x, set[i].y - average[i].y); count++; }
    return { pts: average, passes: sets.length, agreement: Math.max(0, 1 - spread / count / fw / 0.025) };
  };

  let hints: Hints = { blobs: [], person: null, turn: 0 };
  if (segmenter) { try { hints = findHints(segmenter, image, w, h); } catch (error) { console.warn("Scene analysis failed", error); } }

  const M = Math.max(w, h), small = Math.min(w, h), person = hints.person;
  const direct: Candidate = { cx: w / 2, cy: h / 2, size: M, rot: 0, label: "direct" };
  const zooms: Candidate[] = [];
  for (const b of hints.blobs) zooms.push({ cx: b.cx, cy: b.cy, size: b.size * 3.2, rot: 0, label: "zoom" }, { cx: b.cx, cy: b.cy, size: b.size * 5.5, rot: 0, label: "zoom" });
  const wide: Candidate[] = [{ ...direct, size: M * 1.7, label: "wide" }, { ...direct, size: M * 2.6, label: "wide" }];
  const list: Candidate[] = [direct, ...zooms, ...wide];
  if (person) list.push({ cx: person.x + person.w / 2, cy: person.y + person.w * 0.5, size: person.w * 1.7, rot: 0, label: "zoom" });
  list.push({ ...direct, enhance: true }, ...zooms.filter((_, i) => i % 2 === 0).map((c) => ({ ...c, enhance: true })), { ...wide[0], enhance: true });
  for (const fraction of [0.6, 0.38, 0.24]) {
    const size = small * fraction, step = size * 0.5;
    const nx = Math.max(1, Math.ceil((w - size) / step) + 1), ny = Math.max(1, Math.ceil((h - size) / step) + 1);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const cx = nx > 1 ? size / 2 + (i * (w - size)) / (nx - 1) : w / 2, cy = ny > 1 ? size / 2 + (j * (h - size)) / (ny - 1) : h / 2;
      if (person && (cx < person.x - size / 2 || cx > person.x + person.w + size / 2 || cy < person.y - size / 2 || cy > person.y + person.h + size / 2)) continue;
      list.push({ cx, cy, size, rot: 0, label: "scan" });
    }
  }
  for (const rot of [0.52, -0.52, 1.05, -1.05, Math.PI / 2, -Math.PI / 2, 2.09, -2.09, 2.62, -2.62, Math.PI]) {
    list.push({ cx: w / 2, cy: h / 2, size: M * 1.3, rot, label: "rotated" });
    for (const b of hints.blobs.slice(0, 2)) list.push({ cx: b.cx, cy: b.cy, size: b.size * 3.6, rot, label: "rotated" });
  }

  let found: { pts: Pt[]; passes: number; agreement: number; label: ScanReport["method"]; enhanced: boolean } | null = null;
  for (const candidate of list) {
    if (attempts > 230 || performance.now() - started > 11000) break;
    if (attempts % 6 === 5) await new Promise((resolve) => setTimeout(resolve)); // keep the page responsive
    const hit = tryCandidate(candidate);
    if (!hit) continue;
    const refined = refine(hit, !!candidate.enhance);
    if (!refined) continue;
    found = { ...refined, label: candidate.label, enhanced: !!candidate.enhance };
    break;
  }
  const ms = Math.round(performance.now() - started);
  if (!found) {
    // Nothing the landmark model can read (full profile, back of the head, heavy occlusion): estimate where the head
    // is and which way it faces from the segmentation, and hand over to manual placement from there.
    const b = hints.blobs[0];
    const placement: Placement = b ? { cx: b.cx - Math.sin(hints.turn) * b.size * 0.28, cy: b.cy - b.size * 0.04, width: b.size * 0.9, yaw: hints.turn, roll: 0 } : person ? { cx: person.x + person.w / 2, cy: person.y + person.w * 0.45, width: person.w * 0.5, yaw: 0, roll: 0 } : defaultPlacement;
    return buildScan(image, placeCanonical(meta.canonical, placement), segmenter, { ...NO_SCAN, attempts, ms }, true, placement);
  }
  const d = derive(found.pts);
  return buildScan(image, found.pts, segmenter, { method: found.label, zoom: Math.max(1, M / (Math.max(d.faceWidth, d.faceHeight) * 2.3)), attempts, ms, passes: found.passes, enhanced: found.enhanced, confidence: Math.round(100 * (0.5 * found.agreement + 0.5 * (found.passes / 4))) }, false);
}

/** Pose-independent proportions measured in 3D so turned faces classify the same as frontal ones. */
export function faceMetrics(scan: FaceScan) {
  const d = (a: number, b: number) => Math.hypot(scan.pts[a].x - scan.pts[b].x, scan.pts[a].y - scan.pts[b].y, scan.pts[a].z - scan.pts[b].z);
  const width = d(234, 454) || 1;
  return { ratio: d(10, 152) / width, jawRatio: d(172, 397) / width, foreheadRatio: d(103, 332) / width };
}
