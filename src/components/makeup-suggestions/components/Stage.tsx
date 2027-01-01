"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  Compare,
  Download,
  Eye,
  Refresh,
  Sparkle,
  Upload,
  XIcon,
} from "./icons";

export type StudioStatus =
  | "idle"
  | "analyzing"
  | "analyzed"
  | "applied"
  | "no-face"
  | "error";

const SAMPLES = [
  { url: "/images/makeup-suggestions/sample-1.jpg", label: "Sample portrait 1" },
  { url: "/images/makeup-suggestions/sample-2.jpg", label: "Sample portrait 2" },
  { url: "/images/makeup-suggestions/sample-3.jpg", label: "Sample portrait 3" },
];

const CHIP =
  "inline-flex items-center gap-1.5 rounded-md bg-[#19181b]/75 px-2.5 py-1.5 text-[11px] font-medium text-white backdrop-blur transition hover:bg-[#19181b]/95";

interface StageProps {
  baseCanvas: HTMLCanvasElement | null;
  renderedCanvas: HTMLCanvasElement | null;
  guideCanvas: HTMLCanvasElement | null;
  showGuide: boolean;
  onToggleGuide: () => void;
  status: StudioStatus;
  errorMsg: string | null;
  assetBasePath?: string;
  onFile: (file: File) => void;
  onSample: (url: string) => void;
  onCamera: (canvas: HTMLCanvasElement) => void;
  onRetry: () => void;
}

export default function Stage({
  baseCanvas,
  renderedCanvas,
  guideCanvas,
  showGuide,
  onToggleGuide,
  status,
  errorMsg,
  assetBasePath = "",
  onFile,
  onSample,
  onCamera,
  onRetry,
}: StageProps) {
  const prefix = assetBasePath.replace(/\/$/, "");
  const baseRef = useRef<HTMLCanvasElement>(null);
  const afterRef = useRef<HTMLCanvasElement>(null);
  const guideRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [compare, setCompare] = useState(false);
  const [pos, setPos] = useState(50);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const isApplied = status === "applied";
  const hasAnalysis = status === "analyzed" || status === "applied";

  useEffect(() => {
    const c = baseRef.current;
    if (!c || !baseCanvas) return;
    c.width = baseCanvas.width;
    c.height = baseCanvas.height;
    c.getContext("2d")?.drawImage(baseCanvas, 0, 0);
  }, [baseCanvas]);

  useEffect(() => {
    const c = afterRef.current;
    if (!c || !renderedCanvas) return;
    c.width = renderedCanvas.width;
    c.height = renderedCanvas.height;
    c.getContext("2d")?.drawImage(renderedCanvas, 0, 0);
  }, [renderedCanvas]);

  useEffect(() => {
    const c = guideRef.current;
    if (!c || !guideCanvas) return;
    c.width = guideCanvas.width;
    c.height = guideCanvas.height;
    const g = c.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(guideCanvas, 0, 0);
  }, [guideCanvas]);

  useEffect(() => {
    // Drop comparison mode when the preview returns to the original photo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!isApplied) setCompare(false);
  }, [isApplied]);

  const updatePos = useCallback((clientX: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPos(Math.min(97, Math.max(3, ((clientX - rect.left) / rect.width) * 100)));
  }, []);

  const pickFile = () => fileRef.current?.click();

  const handleFiles = (files: FileList | null) => {
    const f = files?.[0];
    if (f) onFile(f);
  };

  const download = () => {
    const c = afterRef.current;
    if (!c) return;
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = "lookchecker-makeup-look.png";
    a.click();
  };

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {!baseCanvas ? (
        <div
          role="button"
          tabIndex={0}
          onClick={pickFile}
          onKeyDown={(e) => e.key === "Enter" && pickFile()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex min-h-[420px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed bg-white p-6 text-center transition sm:min-h-[480px] ${
            dragOver ? "border-[#0F766E] bg-[#EAF5F3]" : "border-[#E2E9E6] hover:border-[#cce4e0]"
          }`}
        >
          <span className="grid h-[70px] w-[70px] place-items-center rounded-2xl border border-[#E2E9E6] bg-[#EAF5F3] text-[#0F766E]">
            <Upload className="size-6" />
          </span>
          <div className="mt-5">
            <p className="font-heading text-[26px] leading-tight text-[#1b1b1e]">
              Drop a selfie here
            </p>
            <p className="mt-1.5 text-sm text-[#68666c]">
              On-device landmarks estimate your features, then you can explore
              color suggestions and an adjustable makeup preview
            </p>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                pickFile();
              }}
              className="inline-flex h-11 items-center rounded-full bg-[#0F766E] px-5 text-sm font-semibold text-white transition hover:bg-[#115E59]"
            >
              Upload a photo
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setCameraOpen(true);
              }}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-[#E2E9E6] bg-white px-5 text-sm font-semibold text-[#1b1b1e] transition hover:border-[#cce4e0] hover:text-[#0F766E]"
            >
              <Camera className="size-4" /> Take a selfie
            </button>
          </div>
          <div
            className="mt-6 flex items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs text-[#68666c]">No photo handy? Try a model:</span>
            {SAMPLES.map((s) => (
              <button
                key={s.url}
                title={s.label}
                onClick={() => onSample(`${prefix}${s.url}`)}
                className="size-12 overflow-hidden rounded-full border-2 border-white shadow-sm ring-[#E2E9E6] transition hover:scale-105 hover:ring-2 hover:ring-[#0F766E]"
              >
                <Image
                  src={`${prefix}${s.url}`}
                  alt={s.label}
                  width={48}
                  height={48}
                  sizes="48px"
                  className="size-full object-cover"
                />
              </button>
            ))}
          </div>
          <p className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#E2E9E6] bg-[#F8F7F5] px-3 py-1.5 text-[11px] font-medium text-[#68666c]">
            <Check className="size-3.5 text-[#0F766E]" />
            Photo stays in your browser — never uploaded
          </p>
        </div>
      ) : (
        <div
          ref={wrapRef}
          className="relative select-none overflow-hidden rounded-2xl border border-[#E2E9E6] bg-[#F8F7F5]"
        >
          <canvas ref={baseRef} className="block h-auto w-full" />
          <canvas
            ref={afterRef}
            className="absolute inset-0 h-full w-full"
            style={{
              clipPath: compare ? `inset(0 0 0 ${pos}%)` : undefined,
            }}
          />
          {showGuide && guideCanvas && !compare && (
            <canvas
              ref={guideRef}
              className="pointer-events-none absolute inset-0 z-[5] h-full w-full"
            />
          )}

          {compare && isApplied && (
            <div
              className="absolute inset-0 z-10 cursor-ew-resize touch-none"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                updatePos(e.clientX);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1) updatePos(e.clientX);
              }}
            >
              <div
                className="absolute inset-y-0 w-[2px] bg-white/95 shadow-[0_0_14px_rgba(0,0,0,0.4)]"
                style={{ left: `${pos}%` }}
              >
                <span className="absolute top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[#1b1b1e] shadow-lg">
                  <Compare className="size-4" />
                </span>
              </div>
              <span className="absolute left-3 top-3 rounded-md bg-[#19181b]/75 px-2.5 py-1.5 text-[11px] font-medium text-white backdrop-blur">
                Before
              </span>
              <span className="absolute right-3 top-3 rounded-md bg-[#0F766E]/90 px-2.5 py-1.5 text-[11px] font-semibold text-white backdrop-blur">
                After
              </span>
            </div>
          )}

          {!compare && status === "analyzed" && (
            <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-md bg-[#19181b]/75 px-2.5 py-1.5 text-[11px] font-medium text-white backdrop-blur">
              <Check className="size-3.5 text-[#0F766E]" /> Face analyzed · ready to apply
            </span>
          )}

          {!compare && status === "applied" && (
            <span className="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-md bg-[#0F766E]/90 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow backdrop-blur">
              <Sparkle className="size-3" /> Makeup applied
            </span>
          )}

          {status === "analyzing" && (
            <div className="absolute inset-0 z-30 grid place-items-center bg-[#FBFAF8]/75 backdrop-blur-[2px]">
              <div className="flex flex-col items-center gap-3 text-center">
                <span className="size-10 animate-spin rounded-full border-2 border-[#0F766E] border-t-transparent" />
                <p className="text-sm font-semibold text-[#1b1b1e]">
                  Analyzing face, eyes, brows &amp; skin tone…
                </p>
                <p className="max-w-[240px] text-xs text-[#68666c]">
                  Mapping 478 facial landmarks so makeup fits your exact features
                </p>
              </div>
            </div>
          )}

          <div className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button onClick={pickFile} className={CHIP}>
                <Upload className="size-3.5" /> New photo
              </button>
              <button onClick={() => setCameraOpen(true)} className={CHIP}>
                <Camera className="size-3.5" /> Selfie
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {hasAnalysis && (
                <button
                  onClick={onToggleGuide}
                  className={`${CHIP} ${
                    showGuide && !compare ? "!bg-[#EAF5F3] !text-[#0F766E]" : ""
                  }`}
                >
                  <Eye className="size-3.5" /> Face map
                </button>
              )}
              <button
                onClick={() => setCompare((v) => !v)}
                disabled={!isApplied}
                className={`${CHIP} ${compare ? "!bg-[#0F766E] !text-white" : ""} disabled:opacity-40`}
              >
                <Compare className="size-3.5" /> Compare
              </button>
              <button
                onClick={download}
                disabled={status === "analyzing"}
                className={`${CHIP} disabled:opacity-40`}
              >
                <Download className="size-3.5" /> Save photo
              </button>
            </div>
          </div>
        </div>
      )}

      {status === "no-face" && (
        <div className="mt-3 flex items-start gap-3 rounded-xl border border-[#E2E9E6] bg-[#F0F8F7] p-4 text-sm">
          <XIcon className="mt-0.5 size-4 shrink-0 text-[#0F766E]" />
          <div>
            <p className="font-semibold text-[#1b1b1e]">A face wasn&apos;t detected.</p>
            <p className="mt-0.5 text-[#68666c]">
              Try a clearer, front-facing photo with your whole face visible —
              or{" "}
              <button onClick={pickFile} className="font-semibold text-[#0F766E] underline underline-offset-2">
                choose another photo
              </button>
              .
            </p>
          </div>
        </div>
      )}

      {status === "error" && (
        <div className="mt-3 flex items-start gap-3 rounded-xl border border-[#E2E9E6] bg-[#F0F8F7] p-4 text-sm">
          <XIcon className="mt-0.5 size-4 shrink-0 text-[#0F766E]" />
          <div className="flex-1">
            <p className="font-semibold text-[#1b1b1e]">Something went wrong.</p>
            <p className="mt-0.5 text-[#68666c]">
              {errorMsg ?? "The face engine couldn't start."}
            </p>
          </div>
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#115E59]"
          >
            <Refresh className="size-3.5" /> Retry
          </button>
        </div>
      )}

      {cameraOpen && (
        <CameraModal
          onClose={() => setCameraOpen(false)}
          onCapture={(c) => {
            setCameraOpen(false);
            onCamera(c);
          }}
        />
      )}
    </div>
  );
}

/* ---------------- camera modal ---------------- */

function CameraModal({
  onClose,
  onCapture,
}: {
  onClose: () => void;
  onCapture: (canvas: HTMLCanvasElement) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
          setReady(true);
        }
      } catch {
        setErr(
          "Camera access was blocked. Allow camera permission in your browser, or upload a photo instead.",
        );
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const capture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const maxDim = 1100;
    const scale = Math.min(1, maxDim / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    const g = c.getContext("2d");
    if (!g) return;
    g.translate(c.width, 0);
    g.scale(-1, 1); // mirror to match the preview
    g.drawImage(v, 0, 0, c.width, c.height);
    onCapture(c);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b1b1e]/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E9E6] bg-[#FBFAF8] p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between px-1">
          <p className="font-heading text-xl text-[#1b1b1e]">Take a selfie</p>
          <button
            onClick={onClose}
            className="grid size-8 place-items-center rounded-md text-[#68666c] transition hover:bg-[#F8F7F5] hover:text-[#1b1b1e]"
            aria-label="Close camera"
          >
            <XIcon className="size-4" />
          </button>
        </div>
        <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-[#1b1b1e]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="size-full -scale-x-100 object-cover"
          />
          {!ready && !err && (
            <div className="absolute inset-0 grid place-items-center text-sm font-medium text-white/80">
              Starting camera…
            </div>
          )}
          {err && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/90">
              {err}
            </div>
          )}
          <div className="pointer-events-none absolute inset-6 rounded-[46%] border-2 border-dashed border-white/30" />
        </div>
        <div className="mt-4 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-full px-5 py-2.5 text-sm font-semibold text-[#68666c] transition hover:text-[#1b1b1e]"
          >
            Cancel
          </button>
          <button
            onClick={capture}
            disabled={!ready}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0F766E] px-6 text-sm font-semibold text-white transition hover:bg-[#115E59] disabled:opacity-40"
          >
            <Camera className="size-4" /> Capture
          </button>
        </div>
      </div>
    </div>
  );
}