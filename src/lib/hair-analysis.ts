import type { Landmark } from "@/lib/face-analysis";

export type HairLength = "No hair" | "Short hair" | "Long hair" | "Pulled back";
export type HairlineShape = "Rounded" | "Straight" | "M-shaped" | "Widow's peak";
export type HairCoverage = "No visible hair detected" | "Dense front coverage" | "Medium front coverage" | "Light front coverage";

export type HairlineMeasure = {
  /** Hairline-to-brow height as a share of hairline-to-chin height (the "upper third"). */
  foreheadRatio: number;
  shape: HairlineShape | null;
  /** Height difference between the two temples as a percent of face height. */
  templeAsymmetryPercent: number | null;
  /** Hairline height above the brows (share of face height) at points across the face, -1 (left) to 1 (right). */
  profile: { x: number; height: number }[];
  confidence: "High" | "Medium" | "Low";
};

export type HeadHairAssessment = {
  length: HairLength;
  lengthBasis: string;
  appearance: HairCoverage;
  /** Mean hair confidence just above the hairline, 0–100. */
  frontDensityPercent: number | null;
  /** Mean hair confidence over the top of the head, 0–100. */
  topDensityPercent: number | null;
  hairline: HairlineMeasure | null;
  hairlinePoints: Landmark[];
  notes: string[];
};

const COLUMNS = 21;
const SPAN = 0.46;
const HAIR = 0.5;

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const mean = (values: number[]) => values.reduce((total, value) => total + value, 0) / values.length;

/**
 * Measures the visible front hairline and hair coverage from a hair-segmentation mask.
 * Everything is computed in a face-aligned frame (rotated by the eye line, scaled by face size), so head tilt
 * and photo resolution do not change the result. The hairline is found by walking UP from the brows and taking
 * the first sustained run of hair, which is not fooled by hair above the forehead the way a top-down scan is.
 */
export function analyzeHeadHair(
  mask: Float32Array,
  landmarks: Landmark[],
  width: number,
  height: number,
  pose?: { yaw: number; roll: number },
): HeadHairAssessment {
  if (landmarks.length < 468 || width <= 0 || height <= 0 || mask.length !== width * height) {
    throw new Error("Hair length could not be estimated from this photo.");
  }

  const raw = (index: number) => ({ x: landmarks[index].x * width, y: landmarks[index].y * height });
  const leftEye = { x: (raw(33).x + raw(133).x) / 2, y: (raw(33).y + raw(133).y) / 2 };
  const rightEye = { x: (raw(362).x + raw(263).x) / 2, y: (raw(362).y + raw(263).y) / 2 };
  const angle = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const origin = { x: (leftEye.x + rightEye.x) / 2, y: (leftEye.y + rightEye.y) / 2 };
  const local = (index: number) => {
    const point = raw(index);
    const dx = point.x - origin.x;
    const dy = point.y - origin.y;
    return { x: dx * cosine + dy * sine, y: -dx * sine + dy * cosine };
  };
  const toImage = (lx: number, ly: number) => ({ x: origin.x + lx * cosine - ly * sine, y: origin.y + lx * sine + ly * cosine });
  /** Hair confidence at a face-aligned point, or -1 when the point is outside the photo. */
  const confidenceAt = (lx: number, ly: number) => {
    const p = toImage(lx, ly);
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    if (x < 0 || x >= width || y < 0 || y >= height) return -1;
    return mask[y * width + x];
  };

  const forehead = local(10);
  const chin = local(152);
  const faceWidth = Math.max(Math.abs(local(454).x - local(234).x), 1);
  const faceHeight = Math.max(Math.abs(chin.y - forehead.y), 1);
  const earLineY = (local(234).y + local(454).y) / 2 + faceHeight * 0.08;
  const browY = (local(105).y + local(334).y) / 2;
  const step = Math.max(1, faceHeight / 240);
  const notes: string[] = [];

  // --- front hairline: walk up from just above the brows and take the first sustained run of hair ---
  const runNeeded = Math.max(3 * step, faceHeight * 0.025);
  const startY = browY - faceHeight * 0.05;
  const endY = forehead.y - faceHeight * 0.6;
  const columns: { s: number; y: number | null }[] = [];
  for (let i = 0; i < COLUMNS; i++) {
    const s = -SPAN + (i * 2 * SPAN) / (COLUMNS - 1);
    const lx = s * faceWidth;
    let runStart: number | null = null;
    let found: number | null = null;
    for (let ly = startY; ly >= endY; ly -= step) {
      const centre = confidenceAt(lx, ly);
      if (centre < 0) break;
      const value = (Math.max(0, confidenceAt(lx - step, ly)) + centre + Math.max(0, confidenceAt(lx + step, ly))) / 3;
      if (value >= HAIR) {
        if (runStart === null) runStart = ly;
        if (runStart - ly >= runNeeded) { found = runStart; break; }
      } else {
        runStart = null;
      }
    }
    columns.push({ s, y: found });
  }

  // Drop outliers (a parting or a stray lock) and smooth each column with its neighbours.
  const heightOf = (y: number) => (browY - y) / faceHeight;
  const rawHeights = columns.map((column) => (column.y === null ? null : heightOf(column.y)));
  const present = rawHeights.filter((value): value is number => value !== null);
  const typical = present.length ? median(present) : 0;
  const cleaned = rawHeights.map((value) => (value !== null && Math.abs(value - typical) <= 0.18 ? value : null));
  const smoothed = cleaned.map((value, index) => {
    if (value === null) return null;
    const near = [cleaned[index - 1], value, cleaned[index + 1]].filter((v): v is number => v !== null && v !== undefined);
    return median(near);
  });
  const found = smoothed.filter((value): value is number => value !== null);
  const foundRatio = found.length / COLUMNS;
  const centralHeights = smoothed.filter((value, index): value is number => value !== null && Math.abs(columns[index].s) <= 0.3);
  const hairHeight = centralHeights.length >= 3 ? median(centralHeights) : null;

  const foreheadCovered = hairHeight !== null && hairHeight < 0.13;
  if (foreheadCovered) notes.push("Hair or a fringe sits close to your brows, so the real hairline is hidden. Push hair back for a hairline reading.");
  const noHairline = hairHeight === null || found.length < 6 || foreheadCovered;
  if (!foreheadCovered && (hairHeight === null || found.length < 6)) notes.push("A clear front hairline was not found. This happens with very short or shaved hair, hats, strong shadows or low contrast between hair and skin.");

  // --- coverage: how much of the area above the hairline is hair ---
  const bandMean = (fromY: number, toY: number) => {
    let total = 0;
    let count = 0;
    const lxStep = Math.max(step, faceWidth / 60);
    for (let ly = toY; ly <= fromY; ly += step) {
      for (let lx = -0.5 * faceWidth; lx <= 0.5 * faceWidth; lx += lxStep) {
        const value = confidenceAt(lx, ly);
        if (value < 0) continue;
        total += value;
        count++;
      }
    }
    return count ? total / count : null;
  };
  const hairY = noHairline || hairHeight === null ? browY - faceHeight * 0.05 : browY - hairHeight * faceHeight;
  let headTop = forehead.y - faceHeight * 0.9;
  let topCutOff = false;
  for (let ly = hairY; ly >= forehead.y - faceHeight * 0.9; ly -= step) {
    const probe: number[] = [];
    for (let lx = -0.3 * faceWidth; lx <= 0.3 * faceWidth; lx += faceWidth / 12) probe.push(confidenceAt(lx, ly));
    if (probe.some((value) => value < 0)) { topCutOff = true; headTop = ly; break; }
    if (mean(probe) < 0.35) { headTop = ly + step; break; }
  }
  const frontTop = Math.max(headTop, hairY - faceHeight * 0.22);
  const frontMean = hairY - frontTop >= faceHeight * 0.04 ? bandMean(hairY - faceHeight * 0.02, frontTop) : null;
  const topTop = Math.max(headTop, hairY - faceHeight * 0.5);
  const topMean = frontTop - topTop >= faceHeight * 0.05 && hairY - faceHeight * 0.22 > headTop ? bandMean(hairY - faceHeight * 0.22, topTop) : null;
  if (topCutOff) notes.push("The top of your head is cut off by the photo edge, so top-of-head coverage is partly unknown. Leave space above your hair.");

  // Hair present above the brows at all? Guards against hats, bald heads and out-of-frame crops.
  let crownHair = 0;
  let crownTotal = 0;
  for (let ly = forehead.y - faceHeight * 0.42; ly <= forehead.y + faceHeight * 0.02; ly += step * 2) {
    for (let lx = -0.5 * faceWidth; lx <= 0.5 * faceWidth; lx += faceWidth / 40) {
      const value = confidenceAt(lx, ly);
      if (value < 0) continue;
      crownTotal++;
      if (value >= 0.45) crownHair++;
    }
  }
  const crownFraction = crownTotal ? crownHair / crownTotal : 0;
  const noVisibleHair = crownTotal === 0 || crownFraction < 0.1;

  // --- length: hair beside the face and below the jaw, or hair pulled up / tied back ---
  let beyondSide = 0;
  let beyondSideHair = 0;
  let belowEar = 0;
  let belowEarHair = 0;
  const sideInner = faceWidth * 0.56;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - origin.x;
      const dy = y - origin.y;
      const lx = dx * cosine + dy * sine;
      const ly = -dx * sine + dy * cosine;
      const side = Math.abs(lx);
      if (side >= faceWidth * 0.39 && side <= faceWidth * 0.95 && ly > earLineY && ly < chin.y + faceHeight * 1.1) {
        belowEar++;
        if (mask[y * width + x] >= 0.35) belowEarHair++;
      }
      if (side >= sideInner && side <= faceWidth * 0.9 && ly >= forehead.y - faceHeight * 0.15 && ly <= earLineY) {
        beyondSide++;
        if (mask[y * width + x] >= 0.45) beyondSideHair++;
      }
    }
  }
  const hangsBelowEar = belowEar > 0 && belowEarHair / belowEar >= 0.02;
  const sideFraction = beyondSide ? beyondSideHair / beyondSide : 0;
  const massHeight = (hairY - headTop) / faceHeight;
  let length: HairLength;
  let lengthBasis: string;
  if (noVisibleHair) {
    length = "No hair";
    lengthBasis = "Almost no hair was detected above the forehead.";
  } else if (hangsBelowEar) {
    length = "Long hair";
    lengthBasis = "Hair is detected beside the face and below the ear line.";
  } else if (sideFraction < 0.12 && massHeight >= 0.2 && crownFraction >= 0.5) {
    length = "Pulled back";
    lengthBasis = "Hair is gathered above the head with little beside the face, so its length can’t be judged from the front.";
  } else {
    length = "Short hair";
    lengthBasis = "No hair is detected below the ear line.";
  }

  // --- hairline geometry ---
  let hairline: HairlineMeasure | null = null;
  const hairlinePoints: Landmark[] = [];
  if (!noVisibleHair && !noHairline && hairHeight !== null) {
    const groupMean = (lo: number, hi: number) => {
      const values = smoothed.filter((value, index): value is number => value !== null && Math.abs(columns[index].s) >= lo && Math.abs(columns[index].s) <= hi);
      return values.length ? mean(values) : null;
    };
    const centre = groupMean(0, 0.1);
    const mid = groupMean(0.14, 0.28);
    const temple = groupMean(0.32, 0.46);
    let shape: HairlineShape | null = null;
    if (centre !== null && mid !== null && temple !== null) {
      const dm = mid - centre;
      const dt = temple - centre;
      shape = dm >= 0.05 ? "Widow's peak" : dt >= 0.03 ? "M-shaped" : dt <= -0.05 ? "Rounded" : "Straight";
    }
    const sideMean = (sign: number) => {
      const values = smoothed.filter((value, index): value is number => value !== null && columns[index].s * sign >= 0.32);
      return values.length >= 2 ? mean(values) : null;
    };
    const leftTemple = sideMean(-1);
    const rightTemple = sideMean(1);
    const asymmetry = leftTemple !== null && rightTemple !== null ? Math.abs(leftTemple - rightTemple) * 100 : null;
    const hairlineY = browY - hairHeight * faceHeight;
    const foreheadRatio = (browY - hairlineY) / Math.max(chin.y - hairlineY, 1);

    const turned = pose ? Math.abs(pose.yaw) : 0;
    const tilted = pose ? Math.abs(pose.roll) : 0;
    if (turned >= 10) notes.push(`Your head is turned about ${Math.round(turned)}°, which skews the temples. Face the camera straight on for a fairer reading.`);
    if (tilted >= 8) notes.push(`Your head is tilted about ${Math.round(tilted)}°. The scan levelled the eye line, but a level head is more reliable.`);
    const confidence = foundRatio >= 0.8 && turned < 8 && tilted < 6 && !topCutOff ? "High" : foundRatio >= 0.55 && turned < 15 ? "Medium" : "Low";

    hairline = {
      foreheadRatio: Math.round(foreheadRatio * 1000) / 1000,
      shape,
      templeAsymmetryPercent: asymmetry === null ? null : Math.round(asymmetry * 10) / 10,
      profile: columns.flatMap((column, index) => (smoothed[index] === null ? [] : [{ x: Math.round((column.s / SPAN) * 100) / 100, height: Math.round((smoothed[index] as number) * 1000) / 1000 }])),
      confidence,
    };
    columns.forEach((column, index) => {
      const value = smoothed[index];
      if (value === null) return;
      const p = toImage(column.s * faceWidth, browY - value * faceHeight);
      hairlinePoints.push({ x: p.x / width, y: p.y / height });
    });
  }

  const densities = [frontMean, topMean].filter((value): value is number => value !== null);
  const lowest = densities.length ? Math.min(...densities) : null;
  const appearance: HairCoverage = noVisibleHair
    ? "No visible hair detected"
    : lowest === null || lowest >= 0.85
      ? "Dense front coverage"
      : lowest >= 0.6
        ? "Medium front coverage"
        : "Light front coverage";
  if (appearance === "Light front coverage") notes.push("Lighter coverage can mean fine or light-coloured hair, a visible parting, short styling or segmentation limits, not necessarily less hair.");
  if (!noVisibleHair && frontMean === null) notes.push("Hair above the hairline is too short to measure coverage.");

  return {
    length,
    lengthBasis,
    appearance,
    frontDensityPercent: noVisibleHair || frontMean === null ? null : Math.round(frontMean * 100),
    topDensityPercent: noVisibleHair || topMean === null ? null : Math.round(topMean * 100),
    hairline,
    hairlinePoints,
    notes,
  };
}
