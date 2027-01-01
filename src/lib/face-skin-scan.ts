import { analyzeImage as analyzeStudioImage } from "@/beauty-studio/lib/vision";
import { analyzeSkin, type SkinReport } from "@/beauty-studio/lib/skin";
import { analyzeFace, analyzeHeadHair, type FaceReport } from "@/lib/face-analysis";
import { refineLandmarks } from "@/lib/stable-landmarks";
import { assessPhotoQuality, type PhotoQuality } from "@/lib/skin-insights";

const MAX_SIDE = 1280;

export type FaceSkinScan = { canvas: HTMLCanvasElement; face: FaceReport; skin: SkinReport; quality: PhotoQuality };

/** Runs the on-device face, hair and skin analysis for one photo. Nothing is uploaded. */
export async function scanFaceAndSkin(file: File, onProgress: (message: string) => void): Promise<FaceSkinScan> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Please choose a JPG, PNG, or WebP photo.");
  if (file.size > 15 * 1024 * 1024) throw new Error("That photo is too large. Please choose one under 15 MB.");
  onProgress("Preparing your photo...");
  const url = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = url;
    await image.decode();
    if (image.naturalWidth < 240 || image.naturalHeight < 240) throw new Error("Please choose a photo at least 240 pixels wide and tall.");
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Could not prepare your photo for the on-device scan.");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    onProgress("Finding your face on this device...");
    await new Promise((resolve) => window.requestAnimationFrame(() => resolve(null)));
    const detected = await analyzeStudioImage(canvas);
    if (!detected) throw new Error("We couldn’t find a face. Try a well-lit photo with your face clearly visible.");
    onProgress("Refining the face map...");
    detected.lm = await refineLandmarks(canvas, detected.lm);
    onProgress("Measuring your skin, face shape and hair...");
    await new Promise((resolve) => window.requestAnimationFrame(() => resolve(null)));
    const skin = analyzeSkin(canvas, detected);
    const points = detected.lm.map((p) => ({ x: p.x / detected.width, y: p.y / detected.height, z: p.z / detected.width }));
    const face = analyzeFace(points, canvas.width, canvas.height);
    if (detected.hairMask) face.headHair = analyzeHeadHair(detected.hairMask, points, detected.width, detected.height, face.pose);
    const xs = detected.lm.map((p) => p.x);
    const quality = assessPhotoQuality(canvas, skin, face.pose, Math.max(...xs) - Math.min(...xs));
    return { canvas, face, skin, quality };
  } finally {
    URL.revokeObjectURL(url);
  }
}
