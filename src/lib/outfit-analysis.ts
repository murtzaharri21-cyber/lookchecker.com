import type { InferenceSession as OrtSession } from "onnxruntime-web";

const modelPath = "/models/segformer_b0_clothes_quantized.onnx";
const modelSize = 512;
const maxModelSize = 1024;
const labels = [
  "Background", "Hat", "Hair", "Sunglasses", "Upper-clothes", "Skirt", "Pants", "Dress", "Belt",
  "Left-shoe", "Right-shoe", "Face", "Left-leg", "Right-leg", "Left-arm", "Right-arm", "Bag", "Scarf",
];
const garmentLabels: Record<number, string> = {
  1: "Hat",
  4: "Top",
  5: "Skirt",
  6: "Pants",
  7: "Dress",
  8: "Belt",
  9: "Shoes",
  10: "Shoes",
  16: "Bag",
  17: "Scarf",
};
export const NEUTRAL_COLORS = new Set(["black", "charcoal", "gray", "light gray", "white", "cream", "beige", "brown"]);

export type OutfitFinding = {
  label: string;
  colors: string[];
  photoCoverage: number;
  /** Average colour of the garment's dominant colour group. */
  hex: string;
  hue: number;
  saturation: number;
  lightness: number;
  /** Share of the garment's pixels in its dominant colour name: low values suggest a pattern or print. */
  solidShare: number;
  /** Visible vertical extent as a share of photo height (3rd to 97th percentile of rows). */
  topRow: number;
  bottomRow: number;
};

export type OutfitSwatch = { name: string; hex: string; share: number };

export type OutfitAnalysis = {
  items: OutfitFinding[];
  palette: string[];
  /** Whole-outfit colour mix by visible area. */
  swatches: OutfitSwatch[];
};

let sessionPromise: Promise<OrtSession> | null = null;

function getSession(): Promise<OrtSession> {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      const ort = await import("onnxruntime-web");
      ort.env.wasm.numThreads = 1;
      const response = await fetch(modelPath);
      if (!response.ok) throw new Error(`Could not load outfit model (${response.status}).`);
      const model = await response.arrayBuffer();
      return ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
    })().catch((error: unknown) => {
      sessionPromise = null;
      throw error;
    });
  }
  return sessionPromise;
}

function colorName(red: number, green: number, blue: number): string {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;

  if (lightness < 0.13) return "black";
  if (delta < 0.045) {
    if (lightness > 0.91) return "white";
    if (lightness > 0.68) return "light gray";
    if (lightness < 0.3) return "charcoal";
    return "gray";
  }

  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue = (hue * 60 + 360) % 360;

  if (hue < 55 && lightness < 0.47) return "brown";
  if (hue >= 20 && hue < 60 && lightness > 0.62 && saturation < 0.55) return "beige";
  if (hue < 15 || hue >= 345) return "red";
  if (hue < 42) return "orange";
  if (hue < 68) return "yellow";
  if (hue < 155) return "green";
  if (hue < 195) return "teal";
  if (hue < 255) return "blue";
  if (hue < 305) return "purple";
  return "pink";
}

function toHsl(red: number, green: number, blue: number) {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return { hue: 0, saturation: 0, lightness };
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue: number;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  return { hue: (hue * 60 + 360) % 360, saturation: Math.min(1, saturation), lightness };
}

function toHex(red: number, green: number, blue: number): string {
  return `#${[red, green, blue].map((value) => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, "0")).join("")}`;
}

export async function analyzeOutfitImage(file: File): Promise<OutfitAnalysis> {
  const [ort, session, bitmap] = await Promise.all([
    import("onnxruntime-web"),
    getSession(),
    createImageBitmap(file),
  ]);
  try {
    const scale = Math.min(
      modelSize / Math.min(bitmap.width, bitmap.height),
      maxModelSize / Math.max(bitmap.width, bitmap.height),
    );
    const inputWidth = Math.max(1, Math.round(bitmap.width * scale));
    const inputHeight = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = inputWidth;
    canvas.height = inputHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Your browser could not prepare the outfit photo for analysis.");
    context.drawImage(bitmap, 0, 0, inputWidth, inputHeight);
    const pixels = context.getImageData(0, 0, inputWidth, inputHeight).data;
    const planeSize = inputWidth * inputHeight;
    const inputData = new Float32Array(planeSize * 3);
    const mean = [0.485, 0.456, 0.406];
    const standardDeviation = [0.229, 0.224, 0.225];
    for (let pixel = 0; pixel < planeSize; pixel += 1) {
      inputData[pixel] = (pixels[pixel * 4] / 255 - mean[0]) / standardDeviation[0];
      inputData[planeSize + pixel] = (pixels[pixel * 4 + 1] / 255 - mean[1]) / standardDeviation[1];
      inputData[planeSize * 2 + pixel] = (pixels[pixel * 4 + 2] / 255 - mean[2]) / standardDeviation[2];
    }

    const input = new ort.Tensor("float32", inputData, [1, 3, inputHeight, inputWidth]);
    const output = (await session.run({ [session.inputNames[0]]: input }))[session.outputNames[0]];
    if (!output || !(output.data instanceof Float32Array) || output.dims.length !== 4 || output.dims[1] !== labels.length) {
      throw new Error("The outfit model returned an unsupported result.");
    }

    const [, classCount, outputHeight, outputWidth] = output.dims;
    const outputPixels = outputHeight * outputWidth;
    if (output.data.length !== classCount * outputPixels) throw new Error("The outfit model returned an incomplete result.");

    const counts = new Map<string, number>();
    type ColorStat = { count: number; r: number; g: number; b: number };
    const colorStats = new Map<string, Map<string, ColorStat>>();
    const rowHistograms = new Map<string, Uint32Array>();
    for (let pixel = 0; pixel < outputPixels; pixel += 1) {
      let bestClass = 0;
      let bestLogit = Number.NEGATIVE_INFINITY;
      let expTotal = 0;
      for (let classId = 0; classId < classCount; classId += 1) {
        const logit = output.data[classId * outputPixels + pixel];
        if (logit > bestLogit) {
          expTotal = expTotal * Math.exp(bestLogit - logit) + 1;
          bestLogit = logit;
          bestClass = classId;
        } else {
          expTotal += Math.exp(logit - bestLogit);
        }
      }

      const garment = garmentLabels[bestClass];
      if (!garment || 1 / expTotal < 0.35) continue;
      counts.set(garment, (counts.get(garment) ?? 0) + 1);
      const classColors = colorStats.get(garment) ?? new Map<string, ColorStat>();
      const x = Math.min(inputWidth - 1, Math.floor(((pixel % outputWidth) + 0.5) * inputWidth / outputWidth));
      const outputRow = Math.floor(pixel / outputWidth);
      const y = Math.min(inputHeight - 1, Math.floor((outputRow + 0.5) * inputHeight / outputHeight));
      const sourcePixel = (y * inputWidth + x) * 4;
      const red = pixels[sourcePixel];
      const green = pixels[sourcePixel + 1];
      const blue = pixels[sourcePixel + 2];
      const color = colorName(red, green, blue);
      const stat = classColors.get(color) ?? { count: 0, r: 0, g: 0, b: 0 };
      stat.count += 1;
      stat.r += red;
      stat.g += green;
      stat.b += blue;
      classColors.set(color, stat);
      colorStats.set(garment, classColors);
      const rows = rowHistograms.get(garment) ?? new Uint32Array(outputHeight);
      rows[outputRow] += 1;
      rowHistograms.set(garment, rows);
    }

    const minimumPixels = Math.max(20, Math.ceil(outputPixels * 0.01));
    const rowPercentile = (rows: Uint32Array, total: number, fraction: number) => {
      let seen = 0;
      for (let row = 0; row < rows.length; row += 1) {
        seen += rows[row];
        if (seen >= total * fraction) return row / rows.length;
      }
      return 1;
    };
    const items: OutfitFinding[] = [...counts.entries()]
      .filter(([, count]) => count >= minimumPixels)
      .sort((first, second) => second[1] - first[1])
      .map(([label, count]) => {
        const stats = [...(colorStats.get(label)?.entries() ?? [])].sort((first, second) => second[1].count - first[1].count);
        const dominant = stats[0]?.[1];
        const average = dominant
          ? toHsl(dominant.r / dominant.count, dominant.g / dominant.count, dominant.b / dominant.count)
          : { hue: 0, saturation: 0, lightness: 0.5 };
        const rows = rowHistograms.get(label) ?? new Uint32Array(outputHeight);
        return {
          label,
          colors: stats.filter(([, stat]) => stat.count >= count * 0.15).slice(0, 2).map(([color]) => color),
          photoCoverage: Math.round((count / outputPixels) * 100),
          hex: dominant ? toHex(dominant.r / dominant.count, dominant.g / dominant.count, dominant.b / dominant.count) : "#999999",
          hue: Math.round(average.hue),
          saturation: Math.round(average.saturation * 100) / 100,
          lightness: Math.round(average.lightness * 100) / 100,
          solidShare: dominant ? Math.round((dominant.count / count) * 100) / 100 : 1,
          topRow: rowPercentile(rows, count, 0.03),
          bottomRow: rowPercentile(rows, count, 0.97),
        };
      });
    const palette = [...new Set(items.flatMap((item) => item.colors))];

    const mix = new Map<string, ColorStat>();
    for (const item of items) {
      for (const [color, stat] of colorStats.get(item.label) ?? []) {
        const total = mix.get(color) ?? { count: 0, r: 0, g: 0, b: 0 };
        total.count += stat.count; total.r += stat.r; total.g += stat.g; total.b += stat.b;
        mix.set(color, total);
      }
    }
    const mixTotal = [...mix.values()].reduce((sum, stat) => sum + stat.count, 0) || 1;
    const swatches: OutfitSwatch[] = [...mix.entries()]
      .sort((first, second) => second[1].count - first[1].count)
      .map(([name, stat]) => ({ name, hex: toHex(stat.r / stat.count, stat.g / stat.count, stat.b / stat.count), share: stat.count / mixTotal }))
      .filter((swatch) => swatch.share >= 0.05)
      .slice(0, 5);

    return { items, palette, swatches };
  } finally {
    bitmap.close();
  }
}
