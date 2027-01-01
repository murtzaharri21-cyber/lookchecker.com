import type {
  BrowShape,
  EyeShape,
  EyeSpacing,
  FaceAnalysis,
  FaceShape,
  LipShape,
  NoseShape,
  Pt,
  UnderEyeState,
  Undertone,
} from "./types";
import {
  BEST_COLORS,
  BROW_SHAPE_LABEL,
  buildAiMatchSettings,
  buildSuggestions,
  buildTips,
  darken,
  EYE_SHAPE_LABEL,
  EYE_SPACING_LABEL,
  foundationShade,
  getPalette,
  hexToRgb,
  LIP_SHAPE_LABEL,
  luminance,
  METALS,
  mixHex,
  NOSE_SHAPE_LABEL,
  rgbToHex,
  toneCategory,
  UNDER_EYE_LABEL,
  UNDERTONE_LABEL,
} from "./looks";

/* ---------------- geometry helpers ---------------- */

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });

function faceAxes(pts: Pt[]): { right: Pt; up: Pt } {
  const dx = pts[263].x - pts[33].x;
  const dy = pts[263].y - pts[33].y;
  const len = Math.hypot(dx, dy) || 1;
  const right = { x: dx / len, y: dy / len };
  const up = { x: right.y, y: -right.x };
  return { right, up };
}

function samplePatch(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  cx: number,
  cy: number,
  r: number,
): [number, number, number] | null {
  let rs = 0, gs = 0, bs = 0, n = 0;
  const x0 = Math.max(0, Math.round(cx - r));
  const x1 = Math.min(w - 1, Math.round(cx + r));
  const y0 = Math.max(0, Math.round(cy - r));
  const y1 = Math.min(h - 1, Math.round(cy + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = (y * w + x) * 4;
      rs += data[i];
      gs += data[i + 1];
      bs += data[i + 2];
      n++;
    }
  }
  return n ? [rs / n, gs / n, bs / n] : null;
}

const median = (vals: number[]) => {
  const s = [...vals].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Sample the person's actual natural eyebrow hair color (ignoring brighter skin gaps). */
function sampleBrowColor(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  pts: Pt[],
  skinHex: string,
): string {
  const pairs: Array<[number, number]> = [
    [63, 53],
    [105, 52],
    [66, 65],
    [293, 283],
    [334, 282],
    [296, 295],
  ];
  const samples: Array<{ r: number; g: number; b: number; lum: number }> = [];
  const rad = Math.max(1, Math.round(dist(pts[234], pts[454]) * 0.008));

  for (const [topIdx, botIdx] of pairs) {
    const cx = (pts[topIdx].x + pts[botIdx].x) * 0.5;
    const cy = (pts[topIdx].y + pts[botIdx].y) * 0.5;
    const x0 = Math.max(0, Math.round(cx - rad));
    const x1 = Math.min(w - 1, Math.round(cx + rad));
    const y0 = Math.max(0, Math.round(cy - rad));
    const y1 = Math.min(h - 1, Math.round(cy + rad));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = (y * w + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        samples.push({ r, g, b, lum: 0.2126 * r + 0.7152 * g + 0.0722 * b });
      }
    }
  }

  if (samples.length < 6) {
    return mixHex("#423128", darken(skinHex, 0.35), 0.3);
  }

  samples.sort((a, b) => a.lum - b.lum);
  const start = Math.floor(samples.length * 0.15);
  const end = Math.max(start + 1, Math.floor(samples.length * 0.42));
  const slice = samples.slice(start, end);
  const r = median(slice.map((s) => s.r));
  const g = median(slice.map((s) => s.g));
  const b = median(slice.map((s) => s.b));
  const rawHex = rgbToHex(r, g, b);

  const rawLum = luminance(rawHex);
  const skinLum = luminance(skinHex);
  if (rawLum > skinLum * 0.78) {
    return mixHex(darken(skinHex, 0.46), "#4B3A30", 0.55);
  }
  if (rawLum < 0.09) {
    return mixHex(rawHex, "#2F2623", 0.45);
  }
  return mixHex(rawHex, "#3B2D26", 0.22);
}

function rgbToHue(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let hue: number;
  if (max === r) hue = ((g - b) / d) % 6;
  else if (max === g) hue = (b - r) / d + 2;
  else hue = (r - g) / d + 4;
  hue *= 60;
  return hue < 0 ? hue + 360 : hue;
}

/* ---------------- feature classifiers ---------------- */

function classifyFaceShape(pts: Pt[]): FaceShape {
  const faceLen = dist(pts[10], pts[152]);
  const cheekW = dist(pts[234], pts[454]);
  const jawW = dist(pts[172], pts[397]);
  const foreheadW = dist(pts[54], pts[284]);
  const ratio = faceLen / Math.max(1, cheekW);
  const jawCheek = jawW / Math.max(1, cheekW);
  const foreCheek = foreheadW / Math.max(1, cheekW);

  if (ratio > 1.54) return "oblong";
  if (jawCheek > 0.91 && foreCheek > 0.85 && ratio < 1.33) return "square";
  if (jawCheek > 0.87 && ratio < 1.24) return "round";
  if (foreheadW / Math.max(1, jawW) > 1.13) return "heart";
  if (cheekW / Math.max(1, foreheadW) > 1.11 && jawCheek < 0.85) return "diamond";
  return "oval";
}

function classifyEyeShape(pts: Pt[]): EyeShape {
  const { up } = faceAxes(pts);

  const rightW = dist(pts[33], pts[133]);
  const rightH = dist(pts[159], pts[145]);
  const leftW = dist(pts[263], pts[362]);
  const leftH = dist(pts[386], pts[374]);

  const aspect = (rightH / Math.max(1, rightW) + leftH / Math.max(1, leftW)) * 0.5;

  const rightTilt = dot(sub(pts[33], pts[133]), up) / Math.max(1, rightW);
  const leftTilt = dot(sub(pts[263], pts[362]), up) / Math.max(1, leftW);
  const tilt = (rightTilt + leftTilt) * 0.5;

  const rightLidGap = dot(sub(pts[52], pts[159]), up) / Math.max(1, rightW);
  const leftLidGap = dot(sub(pts[282], pts[386]), up) / Math.max(1, leftW);
  const lidGap = (rightLidGap + leftLidGap) * 0.5;

  if (tilt > 0.085) return "upturned";
  if (tilt < -0.055) return "downturned";
  if (aspect < 0.25 || lidGap < 0.26) return "hooded";
  if (aspect > 0.37) return "round";
  return "almond";
}

function classifyEyeSpacing(pts: Pt[]): EyeSpacing {
  const avgEyeW = (dist(pts[33], pts[133]) + dist(pts[263], pts[362])) * 0.5;
  const innerSpan = dist(pts[133], pts[362]);
  const ratio = innerSpan / Math.max(1, avgEyeW);
  if (ratio < 0.96) return "close-set";
  if (ratio > 1.18) return "wide-set";
  return "balanced";
}

function classifyBrowShape(pts: Pt[]): BrowShape {
  const { up } = faceAxes(pts);
  const faceH = dist(pts[10], pts[152]);

  const rightThick = dist(pts[105], pts[52]);
  const leftThick = dist(pts[334], pts[282]);
  const thickRatio = ((rightThick + leftThick) * 0.5) / Math.max(1, faceH);

  const archMeasure = (outer: Pt, peak: Pt, inner: Pt) => {
    const mid = { x: (outer.x + inner.x) * 0.5, y: (outer.y + inner.y) * 0.5 };
    const span = Math.max(1, dist(outer, inner));
    return dot(sub(peak, mid), up) / span;
  };
  const arch =
    (archMeasure(pts[70], pts[105], pts[107]) +
      archMeasure(pts[300], pts[334], pts[336])) *
    0.5;

  if (thickRatio < 0.038) return "delicate";
  if (arch > 0.145) return "arched";
  if (arch < 0.085) return "straight";
  return "soft-arch";
}

function classifyLipShape(pts: Pt[]): LipShape {
  const mouthW = dist(pts[61], pts[291]);
  const lipH = dist(pts[0], pts[17]);
  const ratio = lipH / Math.max(1, mouthW);
  if (ratio > 0.36) return "full";
  if (ratio < 0.25) return "delicate";
  return "balanced";
}

function classifyNoseShape(pts: Pt[]): NoseShape {
  const faceW = dist(pts[234], pts[454]);
  const alarW = dist(pts[129], pts[358]);
  const ratio = alarW / Math.max(1, faceW);
  if (ratio < 0.25) return "slender";
  if (ratio > 0.31) return "broad";
  return "balanced";
}

function classifyUnderEye(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  pts: Pt[],
  cheekDepth: number,
): UnderEyeState {
  const faceW = dist(pts[234], pts[454]);
  const r = Math.max(2, faceW * 0.011);
  // Tear-trough points right beneath inner/center lower lids
  const spots = [229, 230, 231, 449, 450, 451];
  const samples = spots
    .map((i) => samplePatch(data, w, h, pts[i].x, pts[i].y, r))
    .filter((p): p is [number, number, number] => p !== null);

  if (!samples.length) return "bright";
  const underLums = samples.map((p) => luminance(rgbToHex(p[0], p[1], p[2])));
  const avgUnder = underLums.reduce((a, b) => a + b, 0) / underLums.length;
  return avgUnder < cheekDepth * 0.88 ? "soft-shadow" : "bright";
}

/* ---------------- full analysis ---------------- */

export function analyzeFace(canvas: HTMLCanvasElement, pts: Pt[]): FaceAnalysis {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  const { width: w, height: h } = canvas;
  const data = ctx.getImageData(0, 0, w, h).data;

  const faceW = dist(pts[234], pts[454]);
  const r = Math.max(2, faceW * 0.014);
  const spots = [50, 280, 101, 330, 118, 347, 151, 9];
  const patches = spots
    .map((i) => samplePatch(data, w, h, pts[i].x, pts[i].y, r))
    .filter((p): p is [number, number, number] => p !== null);

  const rr = median(patches.map((p) => p[0]));
  const gg = median(patches.map((p) => p[1]));
  const bb = median(patches.map((p) => p[2]));
  const hex = rgbToHex(rr, gg, bb);
  const depth = luminance(hex);
  const category = toneCategory(depth);

  const hue = rgbToHue(rr, gg, bb);
  const golden = (gg - bb) / Math.max(1, rr - bb);
  let undertone: Undertone;
  if (hue >= 30 || golden > 0.62) undertone = "warm";
  else if (hue <= 17 || golden < 0.42) undertone = "cool";
  else undertone = "neutral";

  const lums = patches.map((p) => luminance(rgbToHex(p[0], p[1], p[2])));
  const mean = lums.reduce((a, b) => a + b, 0) / Math.max(1, lums.length);
  const sd = Math.sqrt(
    lums.reduce((a, b) => a + (b - mean) * (b - mean), 0) / Math.max(1, lums.length),
  );
  const confidence = Math.min(0.97, Math.max(0.58, 0.97 - sd * 1.55));

  const faceShape = classifyFaceShape(pts);
  const eyeShape = classifyEyeShape(pts);
  const eyeSpacing = classifyEyeSpacing(pts);
  const browShape = classifyBrowShape(pts);
  const lipShape = classifyLipShape(pts);
  const noseShape = classifyNoseShape(pts);
  const underEyeState = classifyUnderEye(data, w, h, pts, depth);
  const browHex = sampleBrowColor(data, w, h, pts, hex);
  const palette = getPalette(undertone, depth, browHex);

  const partial: FaceAnalysis = {
    tone: {
      category,
      hex,
      depth,
      foundation: foundationShade(category, undertone),
    },
    undertone,
    undertoneLabel: UNDERTONE_LABEL[undertone],
    faceShape,
    eyeShape,
    eyeShapeLabel: EYE_SHAPE_LABEL[eyeShape],
    eyeSpacing,
    eyeSpacingLabel: EYE_SPACING_LABEL[eyeSpacing],
    browShape,
    browShapeLabel: BROW_SHAPE_LABEL[browShape],
    browHex,
    lipShape,
    lipShapeLabel: LIP_SHAPE_LABEL[lipShape],
    noseShape,
    noseShapeLabel: NOSE_SHAPE_LABEL[noseShape],
    underEyeState,
    underEyeLabel: UNDER_EYE_LABEL[underEyeState],
    confidence,
    palette,
    metals: METALS[undertone],
    bestColors: BEST_COLORS[undertone],
    summary: `You have a ${faceShape} face, ${EYE_SHAPE_LABEL[eyeShape].toLowerCase()}, ${BROW_SHAPE_LABEL[browShape].toLowerCase().replace(/ brow$/, "")} brows, and ${category.toLowerCase()} skin with ${UNDERTONE_LABEL[undertone].toLowerCase()} undertones.`,
    suggestions: [],
    tips: buildTips(category, undertone, faceShape, eyeShape, palette),
  };

  const matched = buildAiMatchSettings(partial);
  partial.suggestions = buildSuggestions({
    category,
    undertone,
    faceShape,
    eyeShape,
    eyeSpacing,
    browShape,
    browHex,
    lipShape,
    noseShape,
    underEyeState,
    palette,
    matched,
  });

  return partial;
}

/** Average skin hex used by the renderer for adaptive blending. */
export function skinHexFromAnalysis(a: FaceAnalysis | null): string {
  return a?.tone.hex ?? "#D9A98C";
}

export { hexToRgb };