import type { InferenceSession } from "onnxruntime-web";
import type { Landmark } from "@/lib/face-analysis";

const MODEL_PATH = "/models/age_googlenet.onnx";
const INPUT_SIZE = 224;
// Caffe BGR channel means the network was trained with.
const MEAN_BGR = [104, 117, 123];
// The network was trained on loosely cropped faces (face ≈ half the frame); tight crops make it misread adults as toddlers.
const CROP_MARGINS = [1.7, 1.9, 2.1];

export const AGE_BUCKETS = [
  { label: "0–2", min: 0, max: 2 },
  { label: "4–6", min: 4, max: 6 },
  { label: "8–12", min: 8, max: 12 },
  { label: "15–20", min: 15, max: 20 },
  { label: "25–32", min: 25, max: 32 },
  { label: "38–43", min: 38, max: 43 },
  { label: "48–53", min: 48, max: 53 },
  { label: "60+", min: 60, max: 100 },
];

export type AgeEstimate = {
  range: string;
  confidence: "Low" | "Moderate";
  probabilities: number[];
};

let sessionPromise: Promise<InferenceSession> | null = null;

function getSession(): Promise<InferenceSession> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const ort = await import("onnxruntime-web");
      ort.env.wasm.numThreads = 1;
      const response = await fetch(MODEL_PATH);
      if (!response.ok) throw new Error(`Could not load the age model (${response.status}).`);
      return ort.InferenceSession.create(await response.arrayBuffer(), { executionProviders: ["wasm"] });
    })().catch((error: unknown) => {
      sessionPromise = null;
      throw error;
    });
  }
  return sessionPromise;
}

function cropToTensor(image: HTMLImageElement, cx: number, cy: number, side: number, mirror: boolean): Float32Array {
  const canvas = document.createElement("canvas");
  canvas.width = INPUT_SIZE;
  canvas.height = INPUT_SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Your browser could not prepare the photo for the age estimate.");
  context.fillStyle = `rgb(${MEAN_BGR[2]},${MEAN_BGR[1]},${MEAN_BGR[0]})`;
  context.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE);
  if (mirror) {
    context.translate(INPUT_SIZE, 0);
    context.scale(-1, 1);
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(image, cx - side / 2, cy - side / 2, side, side, 0, 0, INPUT_SIZE, INPUT_SIZE);
  const pixels = context.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE).data;
  const plane = INPUT_SIZE * INPUT_SIZE;
  const data = new Float32Array(plane * 3);
  for (let i = 0; i < plane; i += 1) {
    data[i] = pixels[i * 4 + 2] - MEAN_BGR[0];
    data[plane + i] = pixels[i * 4 + 1] - MEAN_BGR[1];
    data[plane * 2 + i] = pixels[i * 4] - MEAN_BGR[2];
  }
  return data;
}

/**
 * Estimates an age bracket on-device. The network is overconfident on a single crop, so the result averages
 * several fixed crops and their mirror images, which also makes the answer repeatable for the same photo.
 */
export async function estimateAgeRange(image: HTMLImageElement, landmarks: Landmark[]): Promise<AgeEstimate> {
  if (!landmarks.length) throw new Error("A face is needed to estimate an age range.");
  const [ort, session] = await Promise.all([import("onnxruntime-web"), getSession()]);
  const xs = landmarks.map((p) => p.x * image.naturalWidth);
  const ys = landmarks.map((p) => p.y * image.naturalHeight);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const faceSize = Math.max(maxX - minX, maxY - minY);

  const totals = new Array<number>(AGE_BUCKETS.length).fill(0);
  let runs = 0;
  for (const margin of CROP_MARGINS) {
    for (const mirror of [false, true]) {
      const input = new ort.Tensor("float32", cropToTensor(image, cx, cy, faceSize * margin, mirror), [1, 3, INPUT_SIZE, INPUT_SIZE]);
      const output = (await session.run({ [session.inputNames[0]]: input }))[session.outputNames[0]];
      const values = output?.data as Float32Array | undefined;
      if (!values || values.length !== AGE_BUCKETS.length) throw new Error("The age model returned an unsupported result.");
      values.forEach((value, index) => { totals[index] += value; });
      runs += 1;
    }
  }

  const probabilities = totals.map((total) => total / runs);
  const sum = probabilities.reduce((a, b) => a + b, 0) || 1;
  const normalized = probabilities.map((value) => value / sum);
  const top = normalized.indexOf(Math.max(...normalized));
  let low = top;
  let high = top;
  // Include a neighbouring bracket when it is nearly as likely, so the range reflects the real uncertainty.
  for (const neighbour of [top - 1, top + 1]) {
    if (neighbour >= 0 && neighbour < normalized.length && normalized[neighbour] >= normalized[top] * 0.6) {
      low = Math.min(low, neighbour);
      high = Math.max(high, neighbour);
    }
  }
  const lower = AGE_BUCKETS[low].min;
  const upper = AGE_BUCKETS[high].max;
  return {
    range: upper >= 100 ? `${lower}+` : `${lower}–${upper}`,
    confidence: normalized[top] >= 0.75 ? "Moderate" : "Low",
    probabilities: normalized,
  };
}
