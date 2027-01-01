import type { EyeShape, FaceAnalysis, FaceShape, MakeupSettings, NoseShape, Pt } from "./types";
import { darken, lighten, luminance, mixHex, rgba } from "./looks";

/* Canonical MediaPipe 478-point Face Mesh index groups (verified from tesselation) */
const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109,
];
const LIPS_OUTER = [
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37,
  39, 40, 185,
];
const LIPS_INNER = [
  78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82,
  81, 80, 191,
];

interface EyeDef {
  side: -1 | 1;
  upper: number[];
  lower: number[];
  ring: number[];
  crease: number[];
  orbital: number[];
  underTop: number[];
  underBot: number[];
  browTop: number[];
  browBot: number[];
  browPoly: number[];
}

const EYES: EyeDef[] = [
  {
    side: -1,
    upper: [33, 246, 161, 160, 159, 158, 157, 173, 133],
    lower: [33, 7, 163, 144, 145, 153, 154, 155, 133],
    ring: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246],
    crease: [130, 247, 30, 29, 27, 28, 56, 190, 243],
    orbital: [113, 225, 224, 223, 222, 221, 189],
    underTop: [25, 110, 24, 23, 22, 26, 112],
    underBot: [31, 228, 229, 230, 231, 232, 233],
    browTop: [70, 63, 105, 66, 107],
    browBot: [46, 53, 52, 65, 55],
    browPoly: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
  },
  {
    side: 1,
    upper: [263, 466, 388, 387, 386, 385, 384, 398, 362],
    lower: [263, 249, 390, 373, 374, 380, 381, 382, 362],
    ring: [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466],
    crease: [359, 467, 260, 259, 257, 258, 286, 414, 463],
    orbital: [342, 445, 444, 443, 442, 441, 413],
    underTop: [255, 339, 254, 253, 252, 256, 341],
    underBot: [261, 448, 449, 450, 451, 452, 453],
    browTop: [300, 293, 334, 296, 336],
    browBot: [276, 283, 282, 295, 285],
    browPoly: [300, 293, 334, 296, 336, 285, 295, 282, 283, 276],
  },
];

const NOSE_SIDE_LEFT = [193, 122, 196, 3, 51];
const NOSE_SIDE_RIGHT = [417, 351, 419, 248, 281];
const NOSE_RIDGE = [168, 6, 197, 195, 5, 4];

/* ---------------- math & canvas helpers ---------------- */

function mk(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext("2d");
  if (!g) throw new Error("2D context unavailable");
  return g;
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const norm = (v: Pt): Pt => {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
};
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
const centroid = (pts: Pt[]): Pt => ({
  x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
  y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
});
const scalePts = (pts: Pt[], c: Pt, f: number): Pt[] =>
  pts.map((p) => ({ x: c.x + (p.x - c.x) * f, y: c.y + (p.y - c.y) * f }));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function sampleCurve(pts: Pt[], t: number): Pt {
  const n = pts.length;
  if (n === 0) return { x: 0, y: 0 };
  if (n === 1) return pts[0];
  const u = clamp(t, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(u));
  return lerpPt(pts[i], pts[i + 1], u - i);
}

function traceClosed(g: CanvasRenderingContext2D, pts: Pt[], smooth = true) {
  if (pts.length < 3) return;
  if (!smooth) {
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.closePath();
    return;
  }
  const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const start = mid(pts[pts.length - 1], pts[0]);
  g.moveTo(start.x, start.y);
  for (let i = 0; i < pts.length; i++) {
    const next = pts[(i + 1) % pts.length];
    const m = mid(pts[i], next);
    g.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y);
  }
  g.closePath();
}

function traceOpen(g: CanvasRenderingContext2D, pts: Pt[]) {
  if (pts.length < 2) return;
  g.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 2) {
    g.lineTo(pts[1].x, pts[1].y);
    return;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const m = { x: (pts[i].x + pts[i + 1].x) * 0.5, y: (pts[i].y + pts[i + 1].y) * 0.5 };
    g.quadraticCurveTo(pts[i].x, pts[i].y, m.x, m.y);
  }
  const last = pts[pts.length - 1];
  g.lineTo(last.x, last.y);
}

function softEllipse(
  g: CanvasRenderingContext2D,
  c: Pt,
  rx: number,
  ry: number,
  rot: number,
  color: string,
  alpha: number,
) {
  if (alpha <= 0.004 || rx <= 0.5 || ry <= 0.5) return;
  g.save();
  g.translate(c.x, c.y);
  g.rotate(rot);
  g.scale(1, ry / rx);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  grad.addColorStop(0, rgba(color, alpha));
  grad.addColorStop(0.5, rgba(color, alpha * 0.58));
  grad.addColorStop(0.82, rgba(color, alpha * 0.16));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(-rx, -rx, rx * 2, rx * 2);
  g.restore();
}

function punchOutEyes(
  g: CanvasRenderingContext2D,
  pts: Pt[],
  scale = 1.0,
  blurPx = 0.6,
) {
  g.save();
  g.globalCompositeOperation = "destination-out";
  if (blurPx > 0) g.filter = `blur(${blurPx.toFixed(1)}px)`;
  g.fillStyle = "#000";
  for (const eye of EYES) {
    const ring = eye.ring.map((i) => pts[i]);
    const shaped = scale === 1 ? ring : scalePts(ring, centroid(ring), scale);
    g.beginPath();
    traceClosed(g, shaped, true);
    g.fill();
  }
  g.restore();
}

/* ---------------- local face coordinate frame ---------------- */

interface FaceFrame {
  right: Pt;
  up: Pt;
  roll: number;
  faceW: number;
  u: number;
  leftScale: number;
  rightScale: number;
  fc: Pt;
}

function computeFrame(pts: Pt[]): FaceFrame {
  const right = norm(sub(pts[263], pts[33]));
  const roll = Math.atan2(right.y, right.x);
  const up = { x: right.y, y: -right.x };
  const faceW = dist(pts[234], pts[454]);
  const bridge = pts[6];
  const half = Math.max(1, faceW * 0.5);
  const leftScale = clamp(dist(bridge, pts[234]) / half, 0.48, 1.15);
  const rightScale = clamp(dist(bridge, pts[454]) / half, 0.48, 1.15);
  const fc = centroid(FACE_OVAL.map((i) => pts[i]));
  return { right, up, roll, faceW, u: faceW / 100, leftScale, rightScale, fc };
}

/* ---------------- specialized feature renderers ---------------- */

/** Anatomical multi-zone eyeshadow (mobile lid + outer-V crease + optional lower smudge), masked cleanly around the eyeball. */
function drawEyeshadow(
  w: number,
  h: number,
  pts: Pt[],
  frame: FaceFrame,
  s: MakeupSettings,
  eyeShape: EyeShape,
): HTMLCanvasElement {
  const layer = mk(w, h);
  if (s.shadow <= 0.02) return layer;
  const g = ctx2d(layer);

  for (const eye of EYES) {
    const upper = eye.upper.map((i) => pts[i]);
    const lower = eye.lower.map((i) => pts[i]);
    const crease = eye.crease.map((i) => pts[i]);
    const orbital = eye.orbital.map((i) => pts[i]);
    const outer = upper[0];
    const inner = upper[upper.length - 1];
    const eyeW = dist(outer, inner);
    const outDir = norm(sub(outer, inner));
    const upDir = frame.up;

    const orbitalBlend =
      eyeShape === "hooded" ? 0.64 : eyeShape === "round" ? 0.46 : 0.42;
    const wingOut =
      eyeShape === "round"
        ? 0.25
        : eyeShape === "downturned"
          ? 0.22
          : eyeShape === "hooded"
            ? 0.2
            : 0.17;
    const wingUp =
      eyeShape === "downturned"
        ? 0.24
        : eyeShape === "hooded"
          ? 0.2
          : eyeShape === "round"
            ? 0.16
            : 0.15;

    const steps = 14;
    const botPts: Pt[] = [];
    const topPts: Pt[] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const lidPt = sampleCurve(upper, t);
      const crPt = sampleCurve(crease, t);
      const orbPt = sampleCurve(orbital, t);
      const innerFade = 1 - Math.pow(t, 2.2) * 0.62;
      const topTarget = lerpPt(crPt, orbPt, orbitalBlend * innerFade);
      const lifted = lerpPt(lidPt, topTarget, 0.92);
      botPts.push(lidPt);
      topPts.push(lifted);
    }

    const outerWing = add(add(outer, mul(outDir, eyeW * wingOut)), mul(upDir, eyeW * wingUp));
    const poly = [outerWing, ...topPts, ...[...botPts].reverse()];

    const gradFrom = lerpPt(sampleCurve(upper, 0.28), outerWing, 0.2);
    const gradTo = add(sampleCurve(orbital, 0.35), mul(upDir, eyeW * 0.08));
    const grad = g.createLinearGradient(gradFrom.x, gradFrom.y, gradTo.x, gradTo.y);
    grad.addColorStop(0, rgba(s.shadowColor, s.shadow * 0.62));
    grad.addColorStop(0.5, rgba(s.shadowColor, s.shadow * 0.4));
    grad.addColorStop(0.85, rgba(s.shadowColor, s.shadow * 0.14));
    grad.addColorStop(1, rgba(s.shadowColor, 0));

    g.save();
    g.filter = `blur(${Math.max(1.5, eyeW * 0.095).toFixed(1)}px)`;
    g.fillStyle = grad;
    g.beginPath();
    traceClosed(g, poly, true);
    g.fill();
    g.restore();

    const outerCenter = lerpPt(sampleCurve(crease, 0.16), outerWing, 0.38);
    const outerAngle = Math.atan2(outerWing.y - upper[2].y, outerWing.x - upper[2].x);
    softEllipse(
      g,
      outerCenter,
      eyeW * 0.3,
      eyeW * 0.14,
      outerAngle,
      darken(s.shadowColor, 0.56),
      s.shadow * 0.44,
    );

    const lashBase = upper.slice(0, 7).map((p, idx) =>
      add(p, mul(upDir, eyeW * (0.045 - idx * 0.004))),
    );
    g.save();
    g.filter = `blur(${Math.max(1, eyeW * 0.055).toFixed(1)}px)`;
    g.strokeStyle = rgba(darken(s.shadowColor, 0.62), s.shadow * 0.42);
    g.lineWidth = Math.max(1.2, eyeW * 0.075);
    g.lineCap = "round";
    g.beginPath();
    traceOpen(g, lashBase);
    g.stroke();
    g.restore();

    if (s.shadow > 0.34 && eyeShape !== "downturned") {
      const lowerOuter = lower.slice(0, 5).map((p) =>
        sub(p, mul(upDir, eyeW * 0.045)),
      );
      g.save();
      g.filter = `blur(${Math.max(1.2, eyeW * 0.065).toFixed(1)}px)`;
      g.strokeStyle = rgba(darken(s.shadowColor, 0.72), (s.shadow - 0.3) * 0.42);
      g.lineWidth = Math.max(1, eyeW * 0.065);
      g.lineCap = "round";
      g.beginPath();
      traceOpen(g, lowerOuter);
      g.stroke();
      g.restore();
    }
  }

  punchOutEyes(g, pts, 1.01, Math.max(0.6, frame.u * 0.25));
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.filter = `blur(${Math.max(1, frame.u * 0.5).toFixed(1)}px)`;
  g.fillStyle = "#000";
  for (const eye of EYES) {
    const brow = eye.browPoly.map((i) => pts[i]);
    g.beginPath();
    traceClosed(g, brow, true);
    g.fill();
  }
  g.restore();

  return layer;
}

/** Precision tapered eyeliner (offset cleanly above lash margin) + seamless tilted wing + lash-root mascara. */
function drawLinerAndLashes(
  w: number,
  h: number,
  pts: Pt[],
  frame: FaceFrame,
  s: MakeupSettings,
  eyeShape: EyeShape,
): HTMLCanvasElement {
  const layer = mk(w, h);
  if (s.liner <= 0.02 && s.mascara <= 0.02) return layer;
  const g = ctx2d(layer);

  for (const eye of EYES) {
    const upper = eye.upper.map((i) => pts[i]);
    const lower = eye.lower.map((i) => pts[i]);
    const outer = upper[0];
    const inner = upper[upper.length - 1];
    const eyeW = dist(outer, inner);
    const outDir = norm(sub(outer, inner));
    const upDir = frame.up;

    if (s.mascara > 0.02) {
      const rootPts = upper.map((p, idx) => {
        const t = 1 - idx / (upper.length - 1);
        return add(p, mul(upDir, eyeW * (0.012 + t * 0.018)));
      });
      g.save();
      g.filter = `blur(${Math.max(0.3, eyeW * 0.014).toFixed(2)}px)`;
      g.strokeStyle = rgba("#151112", s.mascara * 0.72);
      g.lineWidth = Math.max(0.8, eyeW * (0.024 + s.mascara * 0.028));
      g.lineCap = "round";
      g.beginPath();
      traceOpen(g, rootPts);
      g.stroke();

      const lashCount = 7;
      g.strokeStyle = rgba("#151112", s.mascara * 0.42);
      g.lineWidth = Math.max(0.55, eyeW * 0.012);
      for (let i = 0; i < lashCount; i++) {
        const f = i / (lashCount - 1);
        const uParam = 0.04 + f * 0.48;
        const base = sampleCurve(upper, uParam);
        const lashLen = eyeW * (0.095 - f * 0.045) * (0.55 + s.mascara * 0.45);
        const dir = norm(add(mul(upDir, 0.75 + f * 0.25), mul(outDir, 0.65 - f * 0.35)));
        const tip = add(base, mul(dir, lashLen));
        const ctrl = add(base, mul(add(dir, mul(upDir, 0.25)), lashLen * 0.5));
        g.beginPath();
        g.moveTo(base.x, base.y);
        g.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
        g.stroke();
      }
      g.restore();
    }

    if (s.liner > 0.02) {
      const startInnerT =
        eyeShape === "hooded" ? 0.72 : eyeShape === "round" ? 0.78 : 0.88;
      const maxThick =
        eyeW *
        (eyeShape === "hooded"
          ? 0.03 + s.liner * 0.042
          : 0.036 + s.liner * 0.056);

      const hasWing = s.liner > 0.16;
      const wingLenFactor =
        eyeShape === "round"
          ? 0.25
          : eyeShape === "almond"
            ? 0.22
            : eyeShape === "downturned"
              ? 0.21
              : eyeShape === "hooded"
                ? 0.16
                : 0.14;
      const wingLift =
        eyeShape === "downturned"
          ? 0.74
          : eyeShape === "hooded"
            ? 0.56
            : eyeShape === "almond"
              ? 0.5
              : eyeShape === "round"
                ? 0.42
                : 0.36;

      const lowerSlope = norm(sub(outer, lower[2]));
      const idealWingDir = norm(add(outDir, mul(upDir, wingLift)));
      const wingDir = norm(add(mul(idealWingDir, 0.78), mul(lowerSlope, 0.22)));
      const wingLen = hasWing ? eyeW * wingLenFactor * clamp((s.liner - 0.1) / 0.9, 0.25, 1) : 0;

      const outerAnchor =
        eyeShape === "downturned"
          ? add(sampleCurve(upper, 0.06), mul(upDir, eyeW * 0.015))
          : outer;
      const wingTip = add(outerAnchor, mul(wingDir, wingLen));

      const samples = 14;
      const botEdge: Pt[] = [];
      const topEdge: Pt[] = [];
      for (let k = 0; k <= samples; k++) {
        const frac = k / samples;
        const curveT = startInnerT * (1 - frac);
        const base = sampleCurve(upper, curveT);
        const thick = maxThick * (0.14 + 0.86 * Math.pow(frac, 1.35));
        botEdge.push(add(base, mul(upDir, eyeW * 0.005)));
        topEdge.push(add(base, mul(upDir, thick + eyeW * 0.008)));
      }

      const ribbon: Pt[] = [...botEdge];
      if (hasWing && wingLen > 1) {
        const wingMidBot = lerpPt(outerAnchor, wingTip, 0.55);
        const wingMidTop = lerpPt(topEdge[topEdge.length - 1], wingTip, 0.48);
        ribbon.push(wingMidBot, wingTip, wingMidTop);
      }
      ribbon.push(...[...topEdge].reverse());

      g.save();
      g.filter = `blur(${Math.max(0.22, eyeW * 0.009).toFixed(2)}px)`;
      g.fillStyle = rgba(s.linerColor, clamp(0.28 + s.liner * 0.68, 0, 0.95));
      g.beginPath();
      traceClosed(g, ribbon, false);
      g.fill();

      if (s.liner > 0.62 && eyeShape !== "downturned") {
        const lowPts = lower.slice(0, 4).map((p) => sub(p, mul(upDir, eyeW * 0.022)));
        g.filter = `blur(${Math.max(0.6, eyeW * 0.025).toFixed(2)}px)`;
        g.strokeStyle = rgba(s.linerColor, (s.liner - 0.62) * 0.72);
        g.lineWidth = Math.max(0.8, eyeW * 0.032);
        g.lineCap = "round";
        g.beginPath();
        traceOpen(g, lowPts);
        g.stroke();
      }
      g.restore();
    }
  }

  punchOutEyes(g, pts, 0.98, Math.max(0.25, frame.u * 0.1));
  return layer;
}

/** Realistic ombré + micro hair-stroke eyebrows matched to the user's brow contour and color. */
function drawEyebrows(
  w: number,
  h: number,
  pts: Pt[],
  frame: FaceFrame,
  s: MakeupSettings,
): HTMLCanvasElement {
  const layer = mk(w, h);
  if (s.brow <= 0.02) return layer;
  const g = ctx2d(layer);

  for (const eye of EYES) {
    const topCurve = eye.browTop.map((i) => pts[i]);
    const botCurve = eye.browBot.map((i) => pts[i]);
    const eyeW = dist(pts[eye.upper[0]], pts[eye.upper[eye.upper.length - 1]]);

    const samples = 22;
    const upperPts: Pt[] = [];
    const lowerPts: Pt[] = [];
    const spine: Pt[] = [];
    const widths: number[] = [];

    for (let k = 0; k <= samples; k++) {
      const t = k / samples;
      const tp = sampleCurve(topCurve, t);
      const bp = sampleCurve(botCurve, t);
      const center = lerpPt(bp, tp, 0.56);
      const rawHalf = dist(tp, bp) * 0.5;
      const tailTaper = clamp(t / 0.22, 0.18, 1);
      const headTaper = t > 0.85 ? 1 - ((t - 0.85) / 0.15) * 0.18 : 1;
      const half = rawHalf * 0.62 * tailTaper * headTaper;

      const normal = norm(sub(tp, bp));
      spine.push(center);
      widths.push(half);
      upperPts.push(add(center, mul(normal, half)));
      lowerPts.push(sub(center, mul(normal, half)));
    }

    const browBand = [...upperPts, ...[...lowerPts].reverse()];
    const outerPt = spine[0];
    const innerPt = spine[spine.length - 1];

    const grad = g.createLinearGradient(innerPt.x, innerPt.y, outerPt.x, outerPt.y);
    grad.addColorStop(0, rgba(s.browColor, s.brow * 0.08));
    grad.addColorStop(0.18, rgba(s.browColor, s.brow * 0.34));
    grad.addColorStop(0.45, rgba(s.browColor, s.brow * 0.54));
    grad.addColorStop(0.84, rgba(s.browColor, s.brow * 0.56));
    grad.addColorStop(1, rgba(s.browColor, s.brow * 0.26));

    g.save();
    g.filter = `blur(${Math.max(0.8, eyeW * 0.042).toFixed(2)}px)`;
    g.fillStyle = grad;
    g.beginPath();
    traceClosed(g, browBand, true);
    g.fill();
    g.restore();

    const hairColor = darken(s.browColor, 0.82);
    const strokeCount = 17;
    g.save();
    g.filter = `blur(${Math.max(0.25, eyeW * 0.011).toFixed(2)}px)`;
    g.lineCap = "round";
    g.lineWidth = Math.max(0.65, frame.faceW * 0.0024);

    for (let i = 1; i < strokeCount; i++) {
      const t = i / strokeCount;
      const idx = Math.min(samples - 1, Math.floor(t * samples));
      const c = spine[idx];
      const next = spine[Math.max(0, idx - 1)];
      const alongTail = norm(sub(next, c));
      const half = widths[idx];

      const upWeight = t > 0.72 ? 0.85 : t > 0.32 ? 0.45 : 0.14;
      const hairDir = norm(add(mul(alongTail, 1 - upWeight * 0.55), mul(frame.up, upWeight)));
      const strokeLen = Math.max(half * 1.45, eyeW * 0.065);

      const density = t > 0.82 ? 0.42 : t < 0.15 ? 0.55 : 0.85;
      const p0 = sub(c, mul(hairDir, strokeLen * 0.48));
      const p1 = add(c, mul(hairDir, strokeLen * 0.52));

      g.strokeStyle = rgba(hairColor, s.brow * 0.38 * density);
      g.beginPath();
      g.moveTo(p0.x, p0.y);
      g.lineTo(p1.x, p1.y);
      g.stroke();
    }
    g.restore();
  }

  return layer;
}

/** Deterministic sun-kissed faux freckles anchored to nose & upper cheek landmarks so they move with head pose. */
function drawFreckles(
  w: number,
  h: number,
  pts: Pt[],
  frame: FaceFrame,
  s: MakeupSettings,
  skinHex: string,
): HTMLCanvasElement {
  const layer = mk(w, h);
  if (s.freckles <= 0.02) return layer;
  const g = ctx2d(layer);
  const { right, up, faceW } = frame;
  const P = (i: number) => pts[i];
  const freckleColor = mixHex(darken(skinHex, 0.52), "#7E482C", 0.48);

  // Anchor coordinates (landmark index, rightOffset in faceW, upOffset in faceW, radiusFactor, alphaFactor)
  const seeds: Array<[number, number, number, number, number]> = [
    // Nose bridge cluster
    [195, -0.018, 0.012, 0.0046, 0.9],
    [195, 0.012, -0.008, 0.0038, 0.75],
    [5, -0.026, 0.005, 0.0042, 0.85],
    [5, 0.022, 0.014, 0.0036, 0.7],
    [5, 0.004, -0.014, 0.0044, 0.85],
    [4, -0.015, 0.018, 0.0035, 0.65],
    [4, 0.019, 0.01, 0.0039, 0.8],
    [197, -0.008, 0.004, 0.0034, 0.65],
    [197, 0.015, -0.009, 0.0038, 0.7],
    // Viewer-left upper cheek cluster
    [118, -0.022, 0.008, 0.0045, 0.88],
    [118, 0.014, -0.014, 0.0036, 0.72],
    [118, -0.04, -0.016, 0.0041, 0.78],
    [101, -0.016, 0.016, 0.0043, 0.82],
    [101, 0.018, 0.004, 0.0035, 0.68],
    [101, -0.032, -0.012, 0.0038, 0.7],
    [50, 0.01, 0.022, 0.0037, 0.62],
    [50, -0.02, 0.015, 0.004, 0.66],
    // Viewer-right upper cheek cluster
    [347, 0.022, 0.008, 0.0045, 0.88],
    [347, -0.014, -0.012, 0.0036, 0.72],
    [347, 0.038, -0.015, 0.0041, 0.76],
    [330, 0.016, 0.016, 0.0043, 0.82],
    [330, -0.018, 0.004, 0.0035, 0.68],
    [330, 0.032, -0.01, 0.0038, 0.7],
    [280, -0.01, 0.022, 0.0037, 0.62],
    [280, 0.02, 0.015, 0.004, 0.66],
  ];

  g.save();
  g.filter = `blur(${Math.max(0.35, faceW * 0.0014).toFixed(2)}px)`;
  for (const [idx, rx, uy, radF, aF] of seeds) {
    const p = add(add(P(idx), mul(right, rx * faceW)), mul(up, uy * faceW));
    const r = Math.max(0.85, faceW * radF);
    g.fillStyle = rgba(freckleColor, s.freckles * 0.44 * aF);
    g.beginPath();
    g.arc(p.x, p.y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  return layer;
}

/* ---------------- main makeup renderer ---------------- */

export function renderMakeup(
  base: HTMLCanvasElement,
  pts: Pt[] | null,
  s: MakeupSettings,
  skinHex: string,
  faceShape: FaceShape = "oval",
  eyeShape: EyeShape = "almond",
  noseShape: NoseShape = "balanced",
): HTMLCanvasElement {
  const w = base.width;
  const h = base.height;
  const out = mk(w, h);
  const g = ctx2d(out);
  g.drawImage(base, 0, 0);
  if (!pts || pts.length < 468) return out;

  const P = (i: number) => pts[i];
  const map = (idx: number[]) => idx.map(P);
  const frame = computeFrame(pts);
  const { faceW, u, roll, up, fc, leftScale, rightScale } = frame;
  const lum = luminance(skinHex);
  const face = map(FACE_OVAL);

  /* --- 1. Foundation: masked soft-focus preserving eyes, brows & lips --- */
  if (s.smooth > 0.02) {
    const blurred = mk(w, h);
    const bg = ctx2d(blurred);
    bg.filter = `blur(${Math.max(1.8, faceW * 0.015).toFixed(1)}px)`;
    bg.drawImage(base, 0, 0);
    bg.filter = "none";

    const mask = mk(w, h);
    const mg = ctx2d(mask);
    mg.fillStyle = "#fff";
    mg.beginPath();
    traceClosed(mg, scalePts(face, fc, 0.99));
    mg.fill();
    mg.globalCompositeOperation = "destination-out";
    for (const eye of EYES) {
      const ring = map(eye.ring);
      mg.beginPath();
      traceClosed(mg, scalePts(ring, centroid(ring), 1.4));
      mg.fill();
      const brow = map(eye.browPoly);
      mg.beginPath();
      traceClosed(mg, scalePts(brow, centroid(brow), 1.25));
      mg.fill();
    }
    const lipsO = map(LIPS_OUTER);
    mg.beginPath();
    traceClosed(mg, scalePts(lipsO, centroid(lipsO), 1.18));
    mg.fill();

    bg.globalCompositeOperation = "destination-in";
    bg.drawImage(mask, 0, 0);

    g.globalAlpha = s.smooth * 0.58;
    g.drawImage(blurred, 0, 0);
    g.globalAlpha = 1;

    g.save();
    g.beginPath();
    traceClosed(g, scalePts(face, fc, 0.99));
    g.clip();
    g.globalCompositeOperation = "soft-light";
    g.globalAlpha = s.smooth * 0.24;
    g.fillStyle = lighten(skinHex, 0.16);
    g.fillRect(0, 0, w, h);
    g.restore();
  }

  /* --- 1b. Under-eye brightener / concealer (targeted tear-trough lift) --- */
  if (s.concealer > 0.02) {
    const conc = mk(w, h);
    const cg = ctx2d(conc);
    const brightColor = mixHex(lighten(skinHex, 0.36), "#FFF1E2", 0.26);
    for (const eye of EYES) {
      const outer = P(eye.upper[0]);
      const inner = P(eye.upper[eye.upper.length - 1]);
      const eyeW = dist(outer, inner);
      const tearTrough = lerpPt(P(eye.underTop[5]), P(eye.underBot[5]), 0.52);
      const midUnder = lerpPt(P(eye.underTop[3]), P(eye.underBot[3]), 0.6);
      const outerLift = add(
        lerpPt(outer, P(eye.underBot[0]), 0.62),
        mul(norm(sub(outer, inner)), eyeW * 0.12),
      );
      softEllipse(cg, tearTrough, eyeW * 0.24, eyeW * 0.13, roll, brightColor, s.concealer * 0.42);
      softEllipse(cg, midUnder, eyeW * 0.34, eyeW * 0.13, roll, brightColor, s.concealer * 0.36);
      softEllipse(
        cg,
        outerLift,
        eyeW * 0.22,
        eyeW * 0.095,
        roll - eye.side * 0.28,
        brightColor,
        s.concealer * 0.32,
      );
    }
    punchOutEyes(cg, pts, 1.04, Math.max(1.2, u * 0.6));
    g.save();
    g.beginPath();
    traceClosed(g, scalePts(face, fc, 0.99));
    g.clip();
    g.globalCompositeOperation = "screen";
    g.globalAlpha = lum < 0.46 ? 0.38 : 0.56;
    g.drawImage(conc, 0, 0);
    g.restore();
  }

  /* --- 2. Face-shape-adapted blush, sun-kissed bronzer & eyeshadow pigment layer --- */
  const pig = mk(w, h);
  const pg = ctx2d(pig);

  // Sun-kissed bronzer along forehead temples, upper cheekbones & nose bridge
  if (s.bronzer > 0.02) {
    const sides: Array<{ temple: Pt; ear: Pt; cheek: Pt; side: -1 | 1; sc: number }> = [
      { temple: P(54), ear: P(234), cheek: P(123), side: -1, sc: leftScale },
      { temple: P(284), ear: P(454), cheek: P(352), side: 1, sc: rightScale },
    ];
    for (const { temple, ear, cheek, side, sc } of sides) {
      const topPerimeter = lerpPt(temple, P(10), 0.25);
      softEllipse(
        pg,
        lerpPt(topPerimeter, fc, 0.07),
        faceW * 0.14 * sc,
        faceW * 0.07,
        roll + side * 0.25,
        s.bronzerColor,
        s.bronzer * 0.34,
      );
      const upperCheek = lerpPt(cheek, ear, 0.22);
      softEllipse(
        pg,
        lerpPt(upperCheek, fc, 0.08),
        faceW * 0.14 * sc,
        faceW * 0.075,
        roll + side * 0.26,
        s.bronzerColor,
        s.bronzer * 0.36,
      );
    }
    // Subtle sun-kissed warmth across the nose bridge
    softEllipse(pg, P(195), faceW * 0.095, faceW * 0.042, roll, s.bronzerColor, s.bronzer * 0.2);
  }

  if (s.blush > 0.02) {
    const sides: Array<{
      apple: Pt;
      outerCheek: Pt;
      outerEye: Pt;
      jaw: Pt;
      side: -1 | 1;
      sc: number;
    }> = [
      { apple: P(50), outerCheek: P(123), outerEye: P(33), jaw: P(58), side: -1, sc: leftScale },
      { apple: P(280), outerCheek: P(352), outerEye: P(263), jaw: P(288), side: 1, sc: rightScale },
    ];
    for (const { apple, outerCheek, outerEye, jaw, side, sc } of sides) {
      const highCheek = lerpPt(apple, outerCheek, 0.42);
      let c: Pt;
      let rx = faceW * 0.135 * sc;
      let ry = faceW * 0.088;
      let angOffset = 0.22;

      if (faceShape === "round") {
        c = lerpPt(highCheek, outerEye, 0.2);
        rx = faceW * 0.14 * sc;
        ry = faceW * 0.078;
        angOffset = 0.34;
      } else if (faceShape === "square") {
        c = apple;
        rx = faceW * 0.12 * sc;
        ry = faceW * 0.1;
        angOffset = 0.12;
      } else if (faceShape === "heart") {
        c = lerpPt(apple, jaw, 0.16);
        rx = faceW * 0.132 * sc;
        ry = faceW * 0.088;
        angOffset = 0.18;
      } else if (faceShape === "oblong") {
        c = lerpPt(apple, outerCheek, 0.25);
        rx = faceW * 0.145 * sc;
        ry = faceW * 0.078;
        angOffset = 0.05;
      } else if (faceShape === "diamond") {
        c = lerpPt(apple, P(1), 0.1);
        rx = faceW * 0.115 * sc;
        ry = faceW * 0.088;
        angOffset = 0.14;
      } else {
        c = lerpPt(apple, highCheek, 0.55);
      }

      c = lerpPt(c, fc, sc < 0.78 ? 0.1 : 0.02);
      const rot = roll + side * angOffset;
      softEllipse(pg, c, rx, ry, rot, s.blushColor, s.blush * 0.52);
    }
  }

  const shadowLayer = drawEyeshadow(w, h, pts, frame, s, eyeShape);
  pg.drawImage(shadowLayer, 0, 0);

  /* --- 3. Lips + precision Lip Liner border (open vs closed mouth aware) --- */
  const lipPig = mk(w, h);
  const lipTint = mk(w, h);
  const mouthGap = dist(P(13), P(14)) / Math.max(1, dist(P(0), P(17)));
  const mouthOpen = mouthGap > 0.08;
  const outerLip = map(LIPS_OUTER);
  const innerLip = map(LIPS_INNER);

  if (s.lip > 0.02) {
    const drawLipShape = (target: CanvasRenderingContext2D, color: string, blur: number) => {
      target.save();
      target.filter = `blur(${blur.toFixed(2)}px)`;
      target.fillStyle = color;
      target.beginPath();
      traceClosed(target, outerLip);
      if (mouthOpen) {
        traceClosed(target, innerLip);
        target.fill("evenodd");
      } else {
        target.fill();
      }
      target.restore();
    };

    const lpg = ctx2d(lipPig);
    drawLipShape(lpg, rgba(s.lipColor, s.lip * 0.78), Math.max(0.6, u * 0.32));

    const ltg = ctx2d(lipTint);
    const veilAlpha = lum < 0.46 ? s.lip * 0.16 : s.lip * 0.24;
    const veilHex = lum < 0.46 ? darken(s.lipColor, 0.78) : s.lipColor;
    drawLipShape(ltg, rgba(veilHex, veilAlpha), Math.max(0.7, u * 0.38));
  }

  // Lip liner border & subtle outer-corner ombré shading
  const lipLinerLayer = mk(w, h);
  if (s.lipLiner > 0.02) {
    const llg = ctx2d(lipLinerLayer);
    llg.save();
    llg.filter = `blur(${Math.max(0.75, u * 0.52).toFixed(2)}px)`;
    llg.strokeStyle = rgba(s.lipLinerColor, s.lipLiner * 0.54);
    llg.lineWidth = Math.max(1.1, u * (0.7 + s.lipLiner * 0.75));
    llg.lineJoin = "round";
    llg.beginPath();
    traceClosed(llg, outerLip);
    llg.stroke();

    // Soft outer mouth-corner shading for 3D ombré lip depth
    const mouthW = dist(P(61), P(291));
    softEllipse(llg, lerpPt(P(61), P(14), 0.14), mouthW * 0.13, mouthW * 0.065, roll, s.lipLinerColor, s.lipLiner * 0.24);
    softEllipse(llg, lerpPt(P(291), P(14), 0.14), mouthW * 0.13, mouthW * 0.065, roll, s.lipLinerColor, s.lipLiner * 0.24);
    llg.restore();

    if (mouthOpen) {
      llg.save();
      llg.globalCompositeOperation = "destination-out";
      llg.fillStyle = "#000";
      llg.beginPath();
      traceClosed(llg, innerLip);
      llg.fill();
      llg.restore();
    }
  }

  /* --- 4. Detail layer: cheek/jaw/nose contour, brows, eyeliner, lashes & freckles --- */
  const det = mk(w, h);
  const dg = ctx2d(det);
  const contourColor = mixHex(darken(skinHex, 0.56), "#724531", 0.34);

  if (s.contour > 0.02) {
    const sides: Array<{
      cheek: Pt;
      jaw: Pt;
      jawCorner: Pt;
      temple: Pt;
      ear: Pt;
      sc: number;
    }> = [
      { cheek: P(116), jaw: P(58), jawCorner: P(172), temple: P(54), ear: P(234), sc: leftScale },
      { cheek: P(345), jaw: P(288), jawCorner: P(397), temple: P(284), ear: P(454), sc: rightScale },
    ];
    for (const { cheek, jaw, jawCorner, temple, ear, sc } of sides) {
      const c0 = lerpPt(cheek, jaw, 0.52);
      const c = lerpPt(c0, fc, sc < 0.78 ? 0.14 : 0.06);
      const rot = Math.atan2(jaw.y - cheek.y, jaw.x - cheek.x);
      softEllipse(dg, c, faceW * 0.155 * sc, faceW * 0.052, rot, contourColor, s.contour * 0.38);

      const templeStrength = faceShape === "heart" || faceShape === "square" ? 0.3 : 0.2;
      const t = lerpPt(temple, ear, 0.28);
      softEllipse(
        dg,
        lerpPt(t, fc, 0.08),
        faceW * 0.075 * sc,
        faceW * 0.045,
        rot,
        contourColor,
        s.contour * templeStrength,
      );

      if (faceShape === "square" || faceShape === "round") {
        softEllipse(
          dg,
          lerpPt(jawCorner, fc, 0.08),
          faceW * 0.08 * sc,
          faceW * 0.045,
          rot,
          contourColor,
          s.contour * 0.28,
        );
      }
    }

    if (faceShape === "oblong") {
      softEllipse(dg, lerpPt(P(10), fc, 0.08), faceW * 0.18, faceW * 0.05, roll, contourColor, s.contour * 0.24);
      softEllipse(dg, lerpPt(P(152), fc, 0.06), faceW * 0.09, faceW * 0.035, roll, contourColor, s.contour * 0.22);
    }
  }

  // Parallel nose-bridge sculpting tailored to noseShape
  if (s.noseContour > 0.02) {
    const ridgePts = map(NOSE_RIDGE);
    const leftSide = map(NOSE_SIDE_LEFT);
    const rightSide = map(NOSE_SIDE_RIGHT);
    const inwardPull = noseShape === "broad" ? 0.36 : noseShape === "slender" ? 0.12 : 0.24;

    const drawSideShadow = (sidePts: Pt[], scale: number) => {
      const path = sidePts.map((sp, i) =>
        lerpPt(sp, ridgePts[Math.min(ridgePts.length - 1, i)], inwardPull),
      );
      dg.save();
      dg.filter = `blur(${Math.max(1.4, u * 1.4).toFixed(1)}px)`;
      dg.strokeStyle = rgba(contourColor, s.noseContour * 0.42 * clamp(scale, 0.6, 1.05));
      dg.lineWidth = Math.max(1.2, u * 2.1);
      dg.lineCap = "round";
      dg.beginPath();
      traceOpen(dg, path);
      dg.stroke();
      dg.restore();
    };

    drawSideShadow(leftSide, leftScale);
    drawSideShadow(rightSide, rightScale);
    // Subtle tip-underside lift shadow
    softEllipse(dg, lerpPt(P(4), P(2), 0.72), faceW * 0.04, faceW * 0.022, roll, contourColor, s.noseContour * 0.24);
  }

  const browLayer = drawEyebrows(w, h, pts, frame, s);
  const eyeDetailLayer = drawLinerAndLashes(w, h, pts, frame, s, eyeShape);
  const freckleLayer = drawFreckles(w, h, pts, frame, s, skinHex);
  dg.drawImage(browLayer, 0, 0);
  dg.drawImage(eyeDetailLayer, 0, 0);
  dg.drawImage(freckleLayer, 0, 0);
  if (s.lipLiner > 0.02) dg.drawImage(lipLinerLayer, 0, 0);

  /* --- 5. Light layer: lid shimmer, inner-corner pop, gloss & cheekbone highlight --- */
  const gl = mk(w, h);
  const lg = ctx2d(gl);

  if (s.shimmer > 0.02) {
    const shimmerColor = lighten(s.shadowColor, 0.62);
    for (const eye of EYES) {
      const upper = eye.upper.map((i) => pts[i]);
      const crease = eye.crease.map((i) => pts[i]);
      const outer = upper[0];
      const inner = upper[upper.length - 1];
      const eyeW = dist(outer, inner);
      const outDir = norm(sub(outer, inner));

      const lidCenter = lerpPt(sampleCurve(upper, 0.5), sampleCurve(crease, 0.5), 0.48);
      softEllipse(lg, lidCenter, eyeW * 0.24, eyeW * 0.11, roll, shimmerColor, s.shimmer * 0.42);

      const tearDuct = sub(inner, mul(outDir, eyeW * 0.05));
      softEllipse(lg, tearDuct, eyeW * 0.1, eyeW * 0.07, roll, "#FFF3E6", s.shimmer * 0.36);
    }
    punchOutEyes(lg, pts, 0.98, Math.max(0.3, u * 0.15));
  }

  if (s.gloss > 0.02) {
    const lipC = centroid(outerLip);
    const lowerLip = lerpPt(P(14), P(17), 0.54);
    const lipW = dist(P(61), P(291));
    const lipH = dist(P(0), P(17));
    softEllipse(lg, lowerLip, lipW * 0.28, Math.max(lipH * 0.22, u), roll, "#FFFFFF", s.gloss * 0.44);
    softEllipse(
      lg,
      add(lipC, mul(up, lipH * 0.3)),
      lipW * 0.16,
      Math.max(lipH * 0.12, u * 0.65),
      roll,
      "#FFFFFF",
      s.gloss * 0.24,
    );
  }

  if (s.glow > 0.02) {
    const glowColor = lum < 0.46 ? "#F5CE9E" : "#FFEBD6";
    const glowScale = lum < 0.46 ? 0.72 : 1.0;
    const sides: Array<{ apple: Pt; outerCheek: Pt; outerEye: Pt; side: -1 | 1; sc: number; browArch: Pt }> = [
      { apple: P(50), outerCheek: P(123), outerEye: P(33), side: -1, sc: leftScale, browArch: P(224) },
      { apple: P(280), outerCheek: P(352), outerEye: P(263), side: 1, sc: rightScale, browArch: P(444) },
    ];
    for (const { apple, outerCheek, outerEye, side, sc, browArch } of sides) {
      const c0 = lerpPt(lerpPt(apple, outerCheek, 0.52), outerEye, 0.26);
      const c = lerpPt(c0, fc, sc < 0.78 ? 0.12 : 0.04);
      softEllipse(
        lg,
        c,
        faceW * 0.095 * sc,
        faceW * 0.04,
        roll + side * 0.26,
        glowColor,
        s.glow * 0.28 * glowScale,
      );
      softEllipse(
        lg,
        browArch,
        faceW * 0.048 * sc,
        faceW * 0.018,
        roll + side * 0.16,
        glowColor,
        s.glow * 0.12 * glowScale,
      );
    }
    softEllipse(lg, P(6), faceW * 0.028, faceW * 0.085, roll, glowColor, s.glow * 0.25);
    softEllipse(lg, P(1), faceW * 0.026, faceW * 0.022, roll, glowColor, s.glow * 0.2);
    softEllipse(lg, add(P(0), mul(up, u * 0.6)), faceW * 0.032, faceW * 0.014, roll, glowColor, s.glow * 0.22);
    softEllipse(lg, P(151), faceW * 0.14, faceW * 0.075, roll, glowColor, s.glow * 0.13);
    softEllipse(lg, lerpPt(P(152), P(17), 0.38), faceW * 0.045, faceW * 0.03, roll, glowColor, s.glow * 0.14);
  }

  /* --- 6. Composite clipped cleanly to the face --- */
  g.save();
  g.beginPath();
  traceClosed(g, scalePts(face, fc, 1.015));
  g.clip();

  g.globalCompositeOperation = lum < 0.46 ? "hard-light" : "multiply";
  g.drawImage(pig, 0, 0);

  if (s.lip > 0.02) {
    g.globalCompositeOperation = lum < 0.46 ? "hard-light" : "multiply";
    g.drawImage(lipPig, 0, 0);
    g.globalCompositeOperation = lum < 0.46 ? "soft-light" : "source-over";
    g.drawImage(lipTint, 0, 0);
  }

  g.globalCompositeOperation = "multiply";
  g.drawImage(det, 0, 0);

  if (s.liner > 0.02 || s.mascara > 0.02) {
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 0.32;
    g.drawImage(eyeDetailLayer, 0, 0);
    g.globalAlpha = 1;
  }

  g.globalCompositeOperation = "screen";
  g.drawImage(gl, 0, 0);
  g.restore();

  g.globalCompositeOperation = "source-over";
  return out;
}

/* ---------------- face analysis map overlay ---------------- */

/** Draws a delicate mapping guide so users can inspect detected eyes, brows, under-eye, cheeks, nose & lips. */
export function renderFaceGuide(
  base: HTMLCanvasElement,
  pts: Pt[],
  analysis: FaceAnalysis,
): HTMLCanvasElement {
  const out = mk(base.width, base.height);
  const g = ctx2d(out);
  const frame = computeFrame(pts);
  const { faceW, roll, up, fc, leftScale, rightScale } = frame;
  const P = (i: number) => pts[i];
  const map = (idx: number[]) => idx.map(P);

  g.save();
  g.strokeStyle = "rgba(255, 255, 255, 0.52)";
  g.lineWidth = Math.max(1.2, faceW * 0.004);
  g.setLineDash([6, 6]);
  g.beginPath();
  traceClosed(g, map(FACE_OVAL), true);
  g.stroke();
  g.setLineDash([]);

  for (const eye of EYES) {
    g.strokeStyle = "rgba(233, 205, 184, 0.9)";
    g.lineWidth = Math.max(1.4, faceW * 0.0045);
    g.beginPath();
    traceOpen(g, map(eye.crease).slice(1, -1));
    g.stroke();

    g.strokeStyle = "rgba(255, 255, 255, 0.85)";
    g.lineWidth = Math.max(1.1, faceW * 0.0035);
    g.beginPath();
    traceClosed(g, map(eye.ring), true);
    g.stroke();

    // Under-eye brightener crescent guide
    g.strokeStyle = "rgba(141, 209, 200, 0.85)";
    g.lineWidth = Math.max(1.1, faceW * 0.0035);
    g.setLineDash([3, 3]);
    g.beginPath();
    traceOpen(g, map(eye.underBot));
    g.stroke();
    g.setLineDash([]);

    const topC = map(eye.browTop);
    const botC = map(eye.browBot);
    const spine = topC.map((tp, i) => lerpPt(botC[i], tp, 0.56));
    g.strokeStyle = "rgba(196, 82, 106, 0.92)";
    g.lineWidth = Math.max(1.6, faceW * 0.005);
    g.beginPath();
    traceOpen(g, spine);
    g.stroke();
    for (const sp of spine) {
      g.fillStyle = "#FFFFFF";
      g.beginPath();
      g.arc(sp.x, sp.y, Math.max(2, faceW * 0.0055), 0, Math.PI * 2);
      g.fill();
    }
  }

  const blushZones: Array<{ c: Pt; side: -1 | 1; sc: number }> = [
    {
      c: lerpPt(
        P(50),
        P(123),
        analysis.faceShape === "diamond" || analysis.faceShape === "square" ? 0.1 : 0.36,
      ),
      side: -1,
      sc: leftScale,
    },
    {
      c: lerpPt(
        P(280),
        P(352),
        analysis.faceShape === "diamond" || analysis.faceShape === "square" ? 0.1 : 0.36,
      ),
      side: 1,
      sc: rightScale,
    },
  ];
  for (const z of blushZones) {
    const center = lerpPt(z.c, fc, 0.06);
    g.save();
    g.translate(center.x, center.y);
    g.rotate(roll + z.side * 0.22);
    g.strokeStyle = "rgba(244, 155, 132, 0.85)";
    g.lineWidth = Math.max(1.3, faceW * 0.004);
    g.setLineDash([4, 4]);
    g.beginPath();
    g.ellipse(0, 0, faceW * 0.11 * z.sc, faceW * 0.068, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  // Nose sculpt parallel guides + bridge highlight line
  const ridgePts = map(NOSE_RIDGE);
  const drawNoseGuide = (sideIds: number[]) => {
    const ptsSide = map(sideIds).map((sp, i) =>
      lerpPt(sp, ridgePts[Math.min(ridgePts.length - 1, i)], 0.24),
    );
    g.strokeStyle = "rgba(233, 205, 184, 0.72)";
    g.lineWidth = Math.max(1.1, faceW * 0.0035);
    g.setLineDash([3, 3]);
    g.beginPath();
    traceOpen(g, ptsSide);
    g.stroke();
    g.setLineDash([]);
  };
  drawNoseGuide(NOSE_SIDE_LEFT);
  drawNoseGuide(NOSE_SIDE_RIGHT);

  g.strokeStyle = "rgba(196, 82, 106, 0.9)";
  g.lineWidth = Math.max(1.4, faceW * 0.0045);
  g.beginPath();
  traceClosed(g, map(LIPS_OUTER), true);
  g.stroke();

  const nbTop = add(P(6), mul(up, faceW * 0.03));
  const nbBot = P(1);
  g.strokeStyle = "rgba(255, 235, 214, 0.85)";
  g.lineWidth = Math.max(1.4, faceW * 0.0045);
  g.beginPath();
  g.moveTo(nbTop.x, nbTop.y);
  g.lineTo(nbBot.x, nbBot.y);
  g.stroke();

  g.restore();
  return out;
}