import type { HeadHairAssessment } from "@/lib/hair-analysis";

export { analyzeHeadHair } from "@/lib/hair-analysis";
export type { HairCoverage, HairLength, HairlineMeasure, HairlineShape, HeadHairAssessment } from "@/lib/hair-analysis";

export type Landmark = { x: number; y: number; z?: number };

export type SymmetryPair = {
  name: string;
  group: "Eyes" | "Brows" | "Nose" | "Mouth" | "Cheeks" | "Jaw";
  score: number;
  /** Horizontal offset of the pair from the face midline, as % of face width. Positive = shifted toward the right of the photo. */
  shiftPercent: number;
  /** Height difference (photo-left minus photo-right), as % of face height. Positive = photo-left point sits lower. */
  heightPercent: number;
};

export type JawLevel = { label: string; width: number };

export type FaceDetail = {
  pairs: SymmetryPair[];
  regions: { name: string; score: number }[];
  midlineShiftPercent: { nose: number; chin: number };
  halfWidths: { left: number; right: number };
  rollDegrees: number;
  jaw: {
    levels: JawLevel[];
    chinWidth: number;
    slope: { left: number; right: number };
    asymmetryPercent: number;
    tendency: "Tapered" | "Balanced" | "Broad";
    chinShape: "Pointed" | "Rounded" | "Broad";
    /** Face-aligned contour, x relative to the midline in face widths, y from the cheekbone line in face heights. */
    contour: { left: { x: number; y: number }[]; right: { x: number; y: number }[]; chin: { x: number; y: number } };
  };
  features: {
    eyeWidth: number;
    noseToEyeGap: number;
    mouthToPupils: number;
    lipRatio: number;
    browToEye: number;
    lipLine: number;
  };
};

export type FaceReport = {
  detail?: FaceDetail;
  score: number;
  shape: string;
  symmetry: number;
  golden: number;
  thirds: number;
  fifths: number;
  eyes: number;
  jaw: number;
  brow: number;
  tilt: number;
  faceRatio: number;
  facialThirds?: { upper: number; middle: number; lower: number };
  eyeGapToEyeWidth?: number;
  eyeSpacing: number;
  jawRatio: number;
  midfaceRatio: number;
  noseWidth: number;
  mouthWidth: number;
  eyeShape: string;
  bestFeature: string;
  priority: string;
  advice: string;
  hairstyles: string[];
  headHair?: HeadHairAssessment;
  pose?: { yaw: number; roll: number };
  qualityNotes?: string[];
};

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));
const rounded = (value: number) => Math.round(value * 100) / 100;

export const SCORE_WEIGHTS = { symmetry: 0.28, golden: 0.18, thirds: 0.14, fifths: 0.13, eyes: 0.14, jaw: 0.13 } as const;

/** Report scores are computed on a 0–100 scale internally; display them on a 0–10 scale. */
export const toTen = (value: number) => (Math.round(value) / 10).toFixed(1);
export const outOfTen = (value: number) => `${toTen(value)}/10`;

const styleByShape: Record<string, string[]> = {
  Oval: ["Soft layers", "Textured bob", "Classic middle part"],
  Round: ["Long face-framing layers", "Side part", "Volume at the crown"],
  Square: ["Soft curtain fringe", "Wavy layers", "Side-swept bob"],
  Heart: ["Chin-length bob", "Soft side fringe", "Collarbone layers"],
  Oblong: ["Curtain bangs", "Cheekbone-length layers", "Soft waves"],
  Diamond: ["Side-swept fringe", "Jaw-length bob", "Soft face-framing layers"],
};

export function analyzeFace(landmarks: Landmark[], imageWidth: number, imageHeight: number): FaceReport {
  if (landmarks.length < 468 || imageWidth <= 0 || imageHeight <= 0) {
    throw new Error("A complete face could not be measured. Try a clearer, front-facing photo.");
  }

  const flat = (index: number) => ({
    x: landmarks[index].x * imageWidth,
    y: landmarks[index].y * imageHeight,
    z: (landmarks[index].z ?? 0) * imageWidth,
  });
  // Estimate head yaw from the depth difference across the cheeks, then rotate the mesh back to face the camera.
  const cheekPairs: [number, number][] = [[234, 454], [127, 356], [93, 323], [132, 361]];
  let cheekDx = 0;
  let cheekDz = 0;
  for (const [a, b] of cheekPairs) {
    cheekDx += flat(b).x - flat(a).x;
    cheekDz += flat(b).z - flat(a).z;
  }
  const maxYaw = (40 * Math.PI) / 180;
  const yaw = Math.max(-maxYaw, Math.min(maxYaw, Math.atan2(cheekDz, Math.abs(cheekDx) || 1)));
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const raw = (index: number) => {
    const p = flat(index);
    return { x: p.x * cosYaw + p.z * sinYaw, y: p.y };
  };
  const leftEye = { x: (raw(33).x + raw(133).x) / 2, y: (raw(33).y + raw(133).y) / 2 };
  const rightEye = { x: (raw(362).x + raw(263).x) / 2, y: (raw(362).y + raw(263).y) / 2 };
  const eyeLineAngle = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const origin = { x: (leftEye.x + rightEye.x) / 2, y: (leftEye.y + rightEye.y) / 2 };
  const point = (index: number) => {
    const { x, y } = raw(index);
    const dx = x - origin.x;
    const dy = y - origin.y;
    return {
      x: dx * Math.cos(eyeLineAngle) + dy * Math.sin(eyeLineAngle),
      y: -dx * Math.sin(eyeLineAngle) + dy * Math.cos(eyeLineAngle),
    };
  };
  const distance = (a: number, b: number) => {
    const p = point(a);
    const q = point(b);
    return Math.hypot(p.x - q.x, p.y - q.y);
  };
  const faceWidth = Math.max(distance(234, 454), 1);
  const faceHeight = Math.max(distance(10, 152), 1);
  const jawWidth = distance(172, 397);
  const jawRatio = jawWidth / faceWidth;
  const faceRatio = faceHeight / faceWidth;
  const pupilDistance = landmarks.length > 473 ? distance(468, 473) : Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y);
  const eyeSpacing = pupilDistance / faceWidth;
  const leftEyeWidth = distance(33, 133);
  const rightEyeWidth = distance(362, 263);
  const eyeGap = distance(133, 362);
  const leftOpening = distance(159, 145);
  const rightOpening = distance(386, 374);
  const eyeOpeningRatio = ((leftEyeWidth + rightEyeWidth) / 2) / Math.max((leftOpening + rightOpening) / 2, 1);

  const midline = (point(1).x + point(4).x + point(152).x + point(168).x) / 4;
  const pairs: [number, number][] = [
    [33, 263], [133, 362], [70, 300], [105, 334], [61, 291], [93, 323],
    [172, 397], [234, 454], [129, 358], [159, 386], [145, 374], [136, 365],
  ];
  const pairError = ([left, right]: [number, number]) => {
    const a = point(left);
    const b = point(right);
    return Math.abs(a.x + b.x - 2 * midline) / faceWidth + Math.abs(a.y - b.y) / faceHeight * 0.7;
  };
  const symmetryError = pairs.reduce((total, pair) => total + pairError(pair), 0) / pairs.length;
  const symmetry = Math.round(clamp(100 - symmetryError * 510, 35, 98));
  const browError = ([70, 300] as [number, number]).map(point);
  const brow = Math.round(clamp(100 - (Math.abs(browError[0].y - browError[1].y) / faceHeight) * 620, 35, 98));

  const upperThird = Math.abs(point(168).y - point(10).y) / faceHeight;
  const middleThird = Math.abs(point(2).y - point(168).y) / faceHeight;
  const lowerThird = Math.abs(point(152).y - point(2).y) / faceHeight;
  const thirdTotal = upperThird + middleThird + lowerThird || 1;
  const thirds = Math.round(clamp(97 - (
    Math.abs(upperThird / thirdTotal - 0.30) +
    Math.abs(middleThird / thirdTotal - 0.36) +
    Math.abs(lowerThird / thirdTotal - 0.34)
  ) * 95, 35, 98));
  const eyeGapToEyeWidth = eyeGap / Math.max((leftEyeWidth + rightEyeWidth) / 2, 1);
  const fifths = Math.round(clamp(96 - Math.abs(eyeGapToEyeWidth - 1.05) * 38, 35, 98));
  const golden = Math.round(clamp(96 - Math.abs(faceRatio - 1.48) * 70, 35, 98));
  const jaw = Math.round(clamp(96 - Math.abs(jawRatio - 0.77) * 125, 35, 98));
  const outerLeft = point(33);
  const innerLeft = point(133);
  const innerRight = point(362);
  const outerRight = point(263);
  const tiltLeft = Math.atan2(innerLeft.y - outerLeft.y, innerLeft.x - outerLeft.x) * 180 / Math.PI;
  const tiltRight = Math.atan2(innerRight.y - outerRight.y, outerRight.x - innerRight.x) * 180 / Math.PI;
  const tilt = rounded((tiltLeft + tiltRight) / 2);
  const eyes = Math.round(clamp(96 - Math.abs(eyeSpacing - 0.46) * 95 - Math.abs(tilt - 3) * 1.1, 35, 98));
  const midfaceRatio = distance(168, 2) / faceHeight;
  const noseWidth = distance(129, 358) / faceWidth;
  const mouthWidth = distance(61, 291) / faceWidth;

  let shape = "Oval";
  if (faceRatio > 1.56) shape = "Oblong";
  else if (jawRatio > 0.88 && faceRatio < 1.53) shape = "Square";
  else if (jawRatio < 0.69) shape = "Heart";
  else if (faceRatio < 1.27) shape = "Round";
  else if (jawRatio < 0.74 && faceRatio > 1.41) shape = "Diamond";

  const eyeShape = eyeOpeningRatio > 3.3 ? "Elongated" : eyeOpeningRatio > 2.55 ? "Almond" : "Round";
  const score = Math.round(symmetry * SCORE_WEIGHTS.symmetry + golden * SCORE_WEIGHTS.golden + thirds * SCORE_WEIGHTS.thirds + fifths * SCORE_WEIGHTS.fifths + eyes * SCORE_WEIGHTS.eyes + jaw * SCORE_WEIGHTS.jaw);
  const areas = [
    { name: "Facial symmetry", value: symmetry, advice: "For a more balanced photo, face the camera straight on in soft, even daylight." },
    { name: "Face proportions", value: golden, advice: "Try face-framing layers or a different part to play with how your proportions read." },
    { name: "Facial thirds", value: thirds, advice: "A fringe or a little volume near the cheekbones can change the visual balance of your face." },
    { name: "Eye framing", value: eyes, advice: "A subtle brow tidy-up can frame your eyes without changing what makes them yours." },
    { name: "Jaw framing", value: jaw, advice: "Experiment with hair length around your jawline to bring out your natural shape." },
    { name: "Facial fifths", value: fifths, advice: "Eyewear and eyebrow styling are an easy way to experiment with the frame around your eyes." },
  ];
  const ranked = [...areas].sort((a, b) => b.value - a.value);

  const yawDegrees = Math.round(yaw * 180 / Math.PI);
  const rollDegrees = Math.round(eyeLineAngle * 180 / Math.PI);

  const pairMeta: [number, number, string, SymmetryPair["group"]][] = [
    [33, 263, "Outer eye corners", "Eyes"], [133, 362, "Inner eye corners", "Eyes"],
    [159, 386, "Upper eyelids", "Eyes"], [145, 374, "Lower eyelids", "Eyes"],
    [70, 300, "Outer brows", "Brows"], [105, 334, "Brow peaks", "Brows"],
    [129, 358, "Nostrils", "Nose"], [61, 291, "Mouth corners", "Mouth"],
    [93, 323, "Upper cheeks", "Cheeks"], [234, 454, "Cheekbones", "Cheeks"],
    [172, 397, "Jaw corners", "Jaw"], [136, 365, "Lower jaw", "Jaw"],
  ];
  const symmetryPairs: SymmetryPair[] = pairMeta.map(([l, r, name, group]) => {
    const a = point(l);
    const b = point(r);
    const shift = (a.x + b.x - 2 * midline) / 2 / faceWidth;
    const height = (a.y - b.y) / faceHeight;
    return { name, group, score: Math.round(clamp(100 - pairError([l, r]) * 510, 20, 98)), shiftPercent: rounded(shift * 100), heightPercent: rounded(height * 100) };
  });
  const regionNames: SymmetryPair["group"][] = ["Eyes", "Brows", "Nose", "Mouth", "Cheeks", "Jaw"];
  const regions = regionNames.map((name) => {
    const items = symmetryPairs.filter((pair) => pair.group === name);
    return { name: name === "Cheeks" ? "Cheeks" : name, score: Math.round(items.reduce((total, item) => total + item.score, 0) / items.length) };
  });
  const faceMid = (point(234).x + point(454).x) / 2;
  const jawLevels: [number, number, string][] = [
    [234, 454, "Cheekbone"], [93, 323, "Upper cheek"], [132, 361, "Cheek-jaw"], [58, 288, "Upper jaw"], [172, 397, "Jaw corner"],
    [136, 365, "Mid jaw"], [150, 379, "Lower jaw"], [149, 378, "Jaw-chin"], [176, 400, "Chin side"], [148, 377, "Chin base"],
  ];
  const cheekY = (point(234).y + point(454).y) / 2;
  const norm = (index: number) => ({ x: rounded((point(index).x - midline) / faceWidth), y: rounded((point(index).y - cheekY) / faceHeight) });
  const slopeOf = (corner: number) => {
    const c = point(corner);
    const chin = point(152);
    return Math.round(Math.atan2(Math.abs(chin.y - c.y), Math.max(Math.abs(chin.x - c.x), 1)) * 180 / Math.PI);
  };
  const slopeLeft = slopeOf(172);
  const slopeRight = slopeOf(397);
  const jawAsym = jawLevels.slice(2).reduce((total, [l, r]) => {
    const left = Math.abs(point(l).x - midline);
    const right = Math.abs(point(r).x - midline);
    return total + Math.abs(left - right) / faceWidth;
  }, 0) / (jawLevels.length - 2);
  const chinWidth = distance(148, 377) / faceWidth;
  const tendency = jawRatio < 0.74 ? "Tapered" : jawRatio > 0.85 ? "Broad" : "Balanced";
  const chinShape = chinWidth < 0.2 ? "Pointed" : chinWidth > 0.3 ? "Broad" : "Rounded";
  const upperLip = distance(0, 13);
  const lowerLip = distance(14, 17);
  const stomion = { y: (point(13).y + point(14).y) / 2 };
  const noseBase = point(2).y;
  const browEye = (Math.abs(point(105).y - point(159).y) + Math.abs(point(334).y - point(386).y)) / 2;
  const detail: FaceDetail = {
    pairs: symmetryPairs,
    regions,
    midlineShiftPercent: { nose: rounded(((point(1).x - faceMid) / faceWidth) * 100), chin: rounded(((point(152).x - faceMid) / faceWidth) * 100) },
    halfWidths: { left: rounded(((midline - point(234).x) / faceWidth) * 100), right: rounded(((point(454).x - midline) / faceWidth) * 100) },
    rollDegrees: rounded((eyeLineAngle * 180) / Math.PI),
    jaw: {
      levels: jawLevels.map(([l, r, label]) => ({ label, width: rounded(distance(l, r) / faceWidth) })),
      chinWidth: rounded(chinWidth),
      slope: { left: slopeLeft, right: slopeRight },
      asymmetryPercent: rounded(jawAsym * 100),
      tendency,
      chinShape,
      contour: { left: jawLevels.map(([l]) => norm(l)), right: jawLevels.map(([, r]) => norm(r)), chin: norm(152) },
    },
    features: {
      eyeWidth: rounded(((leftEyeWidth + rightEyeWidth) / 2) / faceWidth),
      noseToEyeGap: rounded(noseWidth / Math.max(eyeGap / faceWidth, 0.01)),
      mouthToPupils: rounded(mouthWidth / Math.max(eyeSpacing, 0.01)),
      lipRatio: rounded(lowerLip / Math.max(upperLip, 0.5)),
      browToEye: rounded(browEye / faceHeight),
      lipLine: rounded((stomion.y - noseBase) / Math.max(point(152).y - noseBase, 1)),
    },
  };
  const qualityNotes: string[] = [];
  if (Math.abs(yawDegrees) >= 10) qualityNotes.push(`Your head is turned about ${Math.abs(yawDegrees)}°. The scan corrected for the turn, but a straight-on photo gives a more reliable reading.`);
  if (Math.abs(rollDegrees) >= 8) qualityNotes.push(`Your head is tilted about ${Math.abs(rollDegrees)}°. The scan levelled the eye line before measuring.`);
  if (landmarks.length > 14 && distance(13, 14) / faceHeight > 0.035) qualityNotes.push("Your mouth appears open, which lengthens the lower face. A relaxed, closed mouth gives steadier jaw and thirds readings.");
  if (faceWidth / Math.min(imageWidth, imageHeight) < 0.22) qualityNotes.push("Your face is small in this photo. A closer photo with the face filling more of the frame is more accurate.");

  return {
    score, shape, symmetry, golden, thirds, fifths, eyes, jaw, brow, detail,
    tilt, faceRatio: rounded(faceRatio), eyeSpacing: rounded(eyeSpacing),
    facialThirds: {
      upper: rounded(upperThird / thirdTotal),
      middle: rounded(middleThird / thirdTotal),
      lower: rounded(lowerThird / thirdTotal),
    },
    eyeGapToEyeWidth: rounded(eyeGapToEyeWidth),
    jawRatio: rounded(jawRatio), midfaceRatio: rounded(midfaceRatio),
    noseWidth: rounded(noseWidth), mouthWidth: rounded(mouthWidth),
    eyeShape, bestFeature: ranked[0].name, priority: ranked[ranked.length - 1].name,
    advice: ranked[ranked.length - 1].advice,
    hairstyles: styleByShape[shape],
    pose: { yaw: yawDegrees, roll: rollDegrees },
    qualityNotes,
  };
}

export const sampleReport: FaceReport = {
  score: 86, shape: "Oval", symmetry: 88, golden: 84, thirds: 91, fifths: 86,
  eyes: 93, jaw: 80, brow: 89, tilt: 2.1, faceRatio: 1.46, eyeSpacing: 0.46,
  jawRatio: 0.78, facialThirds: { upper: 0.30, middle: 0.36, lower: 0.34 }, eyeGapToEyeWidth: 1.05,
  midfaceRatio: 0.39, noseWidth: 0.24, mouthWidth: 0.38,
  eyeShape: "Almond", bestFeature: "Eye framing", priority: "Jaw framing",
  advice: "Experiment with hair length around your jawline to bring out your natural shape.",
  hairstyles: ["Soft layers", "Textured bob", "Classic middle part"],
};
