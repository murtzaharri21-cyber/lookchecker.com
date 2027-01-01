import type { SkinReport } from "@/beauty-studio/lib/skin";

export type SkinFeel = "comfortable" | "dry" | "shiny" | "sensitive" | "unsure";
export type SkinTypeName = SkinReport["skinType"];

const FEEL_TO_TYPE: Record<SkinFeel, SkinTypeName | null> = {
  comfortable: "Normal",
  dry: "Dry",
  shiny: "Oily",
  sensitive: null,
  unsure: null,
};

/** A photo shows shine and texture but cannot feel tightness, so the user's own answer is combined with the scan. */
export function combineSkinType(photo: SkinTypeName, feel: SkinFeel): { type: SkinTypeName; basis: string } {
  const reported = FEEL_TO_TYPE[feel];
  if (!reported) return { type: photo, basis: "Based on the shine and texture pattern in your photo." };
  if (reported === photo) return { type: photo, basis: "Your photo and your own answer agree." };
  if (photo === "Normal") return { type: reported, basis: "Your photo shows no strong pattern, so this follows how your skin feels after washing." };
  if (reported === "Normal") return { type: photo, basis: "Your photo shows a pattern even though your skin feels comfortable after washing." };
  return { type: "Combination", basis: "Your photo and your answer point in different directions, which often means combination skin." };
}

export function scoreLabel(score: number): { text: string; tone: "good" | "fair" | "watch" } {
  if (score >= 80) return { text: "Looks healthy", tone: "good" };
  if (score >= 65) return { text: "Fair", tone: "fair" };
  return { text: "Worth some care", tone: "watch" };
}

export type PhotoQuality = { level: "Good" | "Fair" | "Poor"; notes: string[] };

function sharpnessOf(canvas: HTMLCanvasElement, box: { x: number; y: number; w: number; h: number }): number {
  const width = 256;
  const height = Math.max(32, Math.round((width * box.h) / Math.max(box.w, 1)));
  const probe = document.createElement("canvas");
  probe.width = width;
  probe.height = height;
  const context = probe.getContext("2d", { willReadFrequently: true });
  if (!context) return Number.POSITIVE_INFINITY;
  context.drawImage(canvas, box.x, box.y, box.w, box.h, 0, 0, width, height);
  const { data } = context.getImageData(0, 0, width, height);
  const gray = new Float32Array(width * height);
  for (let i = 0; i < gray.length; i += 1) gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  let sum = 0;
  let sumSquares = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const laplacian = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - width] - gray[i + width];
      sum += laplacian;
      sumSquares += laplacian * laplacian;
      count += 1;
    }
  }
  const mean = sum / count;
  return sumSquares / count - mean * mean;
}

/** Checks the conditions that most affect skin-photo readings, so weak photos are flagged instead of over-trusted. */
export function assessPhotoQuality(
  canvas: HTMLCanvasElement,
  report: SkinReport,
  pose: { yaw: number; roll: number } | undefined,
  faceWidthPx: number,
): PhotoQuality {
  const notes: string[] = [];
  let problems = 0;
  let warnings = 0;
  const brightness = report.lab[0];
  if (brightness < 35) { notes.push("The photo is quite dark, which hides texture and can exaggerate shadows. Face a window or soft light."); problems += 1; }
  else if (brightness > 82) { notes.push("The photo is very bright, which can wash out redness and texture. Move out of direct light."); problems += 1; }
  const sharpness = sharpnessOf(canvas, report.box);
  if (sharpness < 6) { notes.push("The photo looks blurry or heavily smoothed, so fine texture can't be read reliably. Hold still and keep the lens clean."); problems += 1; }
  else if (sharpness < 14) { notes.push("The photo is a little soft. A sharper photo gives a more reliable texture reading."); warnings += 1; }
  if (faceWidthPx < 160) { notes.push("Your face is small in the photo. Move closer so it fills more of the frame."); problems += 1; }
  if (pose && Math.abs(pose.yaw) >= 12) { notes.push(`Your head is turned about ${Math.abs(pose.yaw)}°. Face the camera straight on so both cheeks are compared fairly.`); warnings += 1; }
  if (pose && Math.abs(pose.roll) >= 10) { notes.push(`Your head is tilted about ${Math.abs(pose.roll)}°. Keep your head level.`); warnings += 1; }
  const cast = Math.max(...report.wbGain) - Math.min(...report.wbGain);
  if (cast > 0.14) { notes.push("The lighting has a strong colour cast, so tone and undertone are less certain. Use neutral white daylight."); warnings += 1; }
  const level = problems > 0 ? "Poor" : warnings > 0 ? "Fair" : "Good";
  return { level, notes };
}
