"use client";

import { useCallback, useRef, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { Camera, ImagePlus, LoaderCircle, LockKeyhole, ScanFace } from "lucide-react";
import CameraModal from "@/beauty-studio/components/CameraModal";
import Studio from "@/beauty-studio/components/Studio";
import { analyzeImage, type FaceData } from "@/beauty-studio/lib/vision";
import { HAIR_COLORS, HAIRSTYLES } from "@/beauty-studio/lib/hair";

const MAX_SIDE = 1280;
const MAX_FILE_SIZE = 15 * 1024 * 1024;

type Crop = { x: number; y: number; width: number; height: number };
type Session = { src: HTMLCanvasElement; face: FaceData; id: number };

function makeCanvas(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Your browser could not prepare this photo.");
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function faceWidth(face: FaceData) {
  const left = face.lm[234];
  const right = face.lm[454];
  return Math.hypot(right.x - left.x, right.y - left.y);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function cropAroundFace(canvas: HTMLCanvasElement, face: FaceData): Crop {
  const points = [face.lm[10], face.lm[152], face.lm[234], face.lm[454]];
  const left = Math.min(...points.map((point) => point.x));
  const right = Math.max(...points.map((point) => point.x));
  const top = Math.min(...points.map((point) => point.y));
  const bottom = Math.max(...points.map((point) => point.y));
  const width = Math.min(canvas.width, Math.max((right - left) * 2.7, 180));
  const height = Math.min(canvas.height, Math.max((bottom - top) * 2.1, 220));
  const centerX = (left + right) / 2;
  const centerY = top + (bottom - top) * 0.48;
  return {
    x: Math.round(clamp(centerX - width / 2, 0, canvas.width - width)),
    y: Math.round(clamp(centerY - height * 0.42, 0, canvas.height - height)),
    width: Math.round(width),
    height: Math.round(height),
  };
}

function makeCrop(canvas: HTMLCanvasElement, crop: Crop) {
  const scale = Math.min(2.5, MAX_SIDE / Math.max(crop.width, crop.height));
  const cropped = document.createElement("canvas");
  cropped.width = Math.max(1, Math.round(crop.width * scale));
  cropped.height = Math.max(1, Math.round(crop.height * scale));
  const context = cropped.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Your browser could not zoom in on this photo.");
  context.imageSmoothingQuality = "high";
  context.drawImage(canvas, crop.x, crop.y, crop.width, crop.height, 0, 0, cropped.width, cropped.height);
  return cropped;
}

function mapFaceToCanvas(face: FaceData, crop: Crop, canvas: HTMLCanvasElement): FaceData {
  const scaleX = crop.width / face.width;
  const scaleY = crop.height / face.height;
  const hairMask = face.hairMask ? new Float32Array(canvas.width * canvas.height) : null;

  if (face.hairMask && hairMask) {
    for (let y = 0; y < crop.height; y++) {
      const sourceY = Math.min(face.height - 1, Math.floor((y / crop.height) * face.height));
      const destinationRow = (crop.y + y) * canvas.width + crop.x;
      const sourceRow = sourceY * face.width;
      for (let x = 0; x < crop.width; x++) {
        const sourceX = Math.min(face.width - 1, Math.floor((x / crop.width) * face.width));
        hairMask[destinationRow + x] = face.hairMask[sourceRow + sourceX];
      }
    }
  }

  return {
    ...face,
    lm: face.lm.map((point) => ({
      x: crop.x + point.x * scaleX,
      y: crop.y + point.y * scaleY,
      z: point.z * scaleX,
    })),
    width: canvas.width,
    height: canvas.height,
    hairMask,
  };
}

async function analyzePortrait(
  canvas: HTMLCanvasElement,
  onProgress: (progress: number, label: string) => void,
): Promise<FaceData> {
  onProgress(5, "Finding your face…");
  let firstFace: FaceData | null = null;
  let firstError: unknown = null;

  try {
    firstFace = await analyzeImage(canvas, onProgress);
  } catch (error) {
    firstError = error;
    if (error instanceof Error && error.message.includes("more than one face")) throw error;
  }

  if (firstFace && faceWidth(firstFace) >= Math.min(140, canvas.width * 0.25)) return firstFace;

  const crops = firstFace
    ? [cropAroundFace(canvas, firstFace)]
    : [
        { x: canvas.width * 0.14, y: canvas.height * 0.04, width: canvas.width * 0.72, height: canvas.height * 0.88 },
        { x: canvas.width * 0.24, y: canvas.height * 0.08, width: canvas.width * 0.52, height: canvas.height * 0.72 },
      ];

  let bestFace = firstFace;
  for (let index = 0; index < crops.length; index++) {
    const crop = {
      x: Math.round(crops[index].x),
      y: Math.round(crops[index].y),
      width: Math.max(1, Math.min(canvas.width - Math.round(crops[index].x), Math.round(crops[index].width))),
      height: Math.max(1, Math.min(canvas.height - Math.round(crops[index].y), Math.round(crops[index].height))),
    };
    if (crop.width < 100 || crop.height < 100) continue;

    onProgress(62 + index * 12, "Zooming in to refine the face scan…");
    try {
      const croppedFace = await analyzeImage(makeCrop(canvas, crop));
      if (!croppedFace) continue;
      const mappedFace = mapFaceToCanvas(croppedFace, crop, canvas);
      if (!bestFace || faceWidth(mappedFace) >= faceWidth(bestFace)) bestFace = mappedFace;
    } catch (error) {
      if (!firstError) firstError = error;
    }
  }

  if (bestFace) return bestFace;
  if (firstError instanceof Error && !firstError.message.includes("face")) throw firstError;
  throw new Error("We couldn't detect a clear face. Try a closer, well-lit portrait with your eyes, nose and jaw visible.");
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This photo could not be opened. Please choose another image."));
    image.src = url;
  });
}

export default function HairstyleTryOnTool() {
  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef(0);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [work, setWork] = useState<{ preview: string; progress: number; label: string } | null>(null);
  const [error, setError] = useState("");
  const [session, setSession] = useState<Session | null>(null);

  const processCanvas = useCallback(async (source: HTMLCanvasElement, requestId = ++requestRef.current) => {
    setError("");
    try {
      const src = makeCanvas(source, source.width, source.height);
      const preview = src.toDataURL("image/jpeg", 0.84);
      setWork({ preview, progress: 3, label: "Preparing your photo…" });
      await new Promise((resolve) => window.setTimeout(resolve, 40));
      const face = await analyzePortrait(src, (progress, label) => {
        if (requestId === requestRef.current) setWork({ preview, progress, label });
      });
      if (requestId === requestRef.current) setSession({ src, face, id: Date.now() });
    } catch (caught) {
      if (requestId === requestRef.current) {
        setError(caught instanceof Error ? caught.message : "The face scan could not be completed. Try another photo.");
      }
    } finally {
      if (requestId === requestRef.current) setWork(null);
    }
  }, []);

  const handleUpload = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("Choose an image smaller than 15 MB.");
      return;
    }

    const requestId = ++requestRef.current;
    setError("");
    setWork(null);
    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      const canvas = makeCanvas(image, image.naturalWidth, image.naturalHeight);
      if (requestId === requestRef.current) await processCanvas(canvas, requestId);
    } catch (caught) {
      if (requestId === requestRef.current) setError(caught instanceof Error ? caught.message : "This photo could not be opened.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }, [processCanvas]);

  const startNewPhoto = () => {
    requestRef.current++;
    setSession(null);
    setWork(null);
    setError("");
  };

  if (session) {
    return (
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-stone-950 font-sans text-stone-200">
        <Studio key={session.id} src={session.src} face={session.face} onNew={startNewPhoto} mode="hairstyle" />
      </div>
    );
  }

  return (
    <div className="relative min-h-[min(780px,calc(100dvh-9rem))] overflow-hidden rounded-3xl border border-white/10 bg-stone-950 px-5 py-10 text-stone-200 shadow-2xl sm:px-8 sm:py-14">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#f3c3a3]/10 blur-[100px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 h-96 w-96 rounded-full bg-[#e48b9b]/10 blur-[110px]" />
      <div className="relative mx-auto flex max-w-3xl flex-col items-center text-center">
        <div className="grid h-14 w-14 place-items-center rounded-2xl border border-[#f3c3a3]/20 bg-[#f3c3a3]/10 text-[#f3c3a3]">
          <ScanFace size={27} strokeWidth={1.6} />
        </div>
        <p className="mt-6 text-[11px] uppercase tracking-[0.24em] text-[#f3c3a3]">On-device style studio</p>
        <h2 className="mt-3 font-display text-4xl leading-tight text-white sm:text-5xl">
          Find your next look.
        </h2>
        <p className="mt-4 max-w-xl text-sm leading-6 text-stone-400 sm:text-base">
          Explore hairstyles and hair colors fitted to your detected face and head shape. Your photo is analyzed and styled locally in your browser.
        </p>

        {work ? (
          <div className="mt-9 w-full max-w-sm">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/10 bg-stone-900">
              <Image src={work.preview} alt="Your portrait being analyzed" fill unoptimized className="object-contain" />
              <div className="absolute inset-0 bg-black/35" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-left">
                <div className="mb-2 flex items-center gap-2 text-sm text-white">
                  <LoaderCircle size={16} className="animate-spin text-[#f3c3a3]" />
                  {work.label}
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#f3c3a3] to-[#e48b9b] transition-all" style={{ width: `${work.progress}%` }} />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-9 flex w-full max-w-sm flex-col gap-3">
            <button type="button" onClick={() => inputRef.current?.click()} className="btn-gold flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold">
              <ImagePlus size={17} />
              Upload a portrait
            </button>
            <button type="button" onClick={() => setCameraOpen(true)} className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 text-sm font-semibold text-white transition hover:bg-white/10">
              <Camera size={17} />
              Take a selfie
            </button>
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleUpload} className="sr-only" />
          </div>
        )}

        {error && <p role="alert" className="mt-5 max-w-lg rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-left text-sm text-rose-200">{error}</p>}

        <div className="mt-8 flex items-center gap-2 text-xs text-stone-500">
          <LockKeyhole size={14} className="text-emerald-300" />
          JPG, PNG, or WebP · photo stays on your device · no upload to a server
        </div>
        <div className="mt-10 grid w-full max-w-lg grid-cols-3 gap-3 border-t border-white/10 pt-6 text-center">
          {[
            [String(HAIRSTYLES.length), "hairstyles"],
            [String(HAIR_COLORS.length), "hair shades"],
            ["3", "fit controls"],
          ].map(([value, label]) => (
            <div key={label}>
              <div className="font-display text-2xl text-white">{value}</div>
              <div className="mt-1 text-[11px] text-stone-500">{label}</div>
            </div>
          ))}
        </div>
      </div>
      {cameraOpen && (
        <CameraModal
          onClose={() => setCameraOpen(false)}
          onCapture={(canvas) => {
            setCameraOpen(false);
            void processCanvas(canvas);
          }}
        />
      )}
    </div>
  );
}
