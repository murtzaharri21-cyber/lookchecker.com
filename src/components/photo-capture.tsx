"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type ReactNode } from "react";
import { Camera, CameraOff, ImagePlus, LoaderCircle, LockKeyhole, ShieldCheck, Sparkles, UploadCloud } from "lucide-react";

type PhotoCaptureProps = {
  title: string;
  description: string;
  processingTitle: string;
  processing: boolean;
  progress: string;
  error: string;
  onFile: (file: File) => void;
  sideKicker: string;
  sideTitle: string;
  sideCopy: string;
  tips: string[];
  privacyNote: string;
  children?: ReactNode;
};

/** Upload, drag-and-drop and live selfie capture. The parent decides what to do with the chosen photo. */
export function PhotoCapture({ title, description, processingTitle, processing, progress, error, onFile, sideKicker, sideTitle, sideCopy, tips, privacyNote, children }: PhotoCaptureProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [dragging, setDragging] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState("");

  useEffect(() => () => { stream.current?.getTracks().forEach((track) => track.stop()); }, []);

  function stopCamera() {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setCameraActive(false);
    setCameraLoading(false);
  }

  async function startCamera() {
    setCameraError("");
    setCameraLoading(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access is unavailable. Use HTTPS or localhost, or choose a photo instead.");
      const media = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } } });
      stream.current = media;
      if (!video.current) throw new Error("Camera preview is not available. Please try again.");
      video.current.srcObject = media;
      await video.current.play();
      setCameraActive(true);
    } catch (caught) {
      stopCamera();
      if (caught instanceof DOMException && (caught.name === "NotAllowedError" || caught.name === "PermissionDeniedError")) {
        setCameraError("Camera access was denied. Allow camera access in your browser settings, or choose a photo instead.");
      } else {
        setCameraError(caught instanceof Error ? caught.message : "Could not access your camera. Check browser permissions and try again.");
      }
    } finally {
      setCameraLoading(false);
    }
  }

  async function capture() {
    const element = video.current;
    if (!element || element.videoWidth < 240 || element.videoHeight < 240) { setCameraError("The camera is still starting. Please wait a moment and try again."); return; }
    const canvas = document.createElement("canvas");
    canvas.width = element.videoWidth;
    canvas.height = element.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) { setCameraError("Could not capture a frame from your camera. Please try again or choose a photo."); return; }
    context.drawImage(element, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
    if (!blob) { setCameraError("Could not capture a frame from your camera. Please try again or choose a photo."); return; }
    stopCamera();
    onFile(new File([blob], "selfie.jpg", { type: "image/jpeg" }));
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (file) onFile(file);
    event.currentTarget.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onFile(file);
  }

  const alertClass = "mt-4 rounded-lg border border-[#B9DDD8] bg-[#F0F8F7] px-4 py-3 text-[12px] leading-relaxed text-[#286D68]";
  return (
    <div className="grid overflow-hidden rounded-2xl border border-[#E2E9E6] bg-white shadow-[0_16px_60px_rgba(45,32,36,.045)] lg:grid-cols-[1.12fr_.88fr]">
      <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a face photo" onChange={handleInput} />
      <div className="p-5 sm:p-8 lg:p-9">
        <div className="scan-dropzone flex min-h-[390px] flex-col items-center justify-center rounded-xl bg-[#fcfaf9] p-6 text-center sm:min-h-[440px]" data-dragging={dragging} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { event.preventDefault(); setDragging(false); }} onDrop={handleDrop}>
          <div data-clarity-mask="True" className={cameraActive ? "relative w-full max-w-[480px] overflow-hidden rounded-xl bg-[#19181b]" : "hidden"}>
            <video ref={video} autoPlay muted playsInline aria-label="Live selfie camera preview" className="aspect-[4/3] w-full scale-x-[-1] object-cover" />
            <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[82%] w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-2 border-dashed border-white/80" />
            <span className="absolute left-3 top-3 rounded-md bg-[#19181b]/75 px-2.5 py-1.5 text-[11px] font-medium text-white">Live selfie preview</span>
          </div>
          {processing ? <>
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#EAF5F3] text-[#0F766E]"><LoaderCircle size={29} className="animate-spin" strokeWidth={1.5} /></div>
            <h2 className="mt-6 font-heading text-[31px] leading-tight">{processingTitle}</h2>
            <p className="mt-2 max-w-[310px] text-[13px] leading-relaxed text-[#514a50]" role="status">{progress}</p>
            <div className="mt-7 h-1.5 w-44 overflow-hidden rounded-full bg-[#DCECE9]"><div className="h-full w-1/2 animate-pulse rounded-full bg-[#0F766E]" /></div>
            <p className="mt-5 flex items-center gap-1.5 text-[11px] text-[#514a50]"><LockKeyhole size={12} /> Your photo never leaves this browser.</p>
          </> : cameraActive ? <>
            <p className="mt-4 text-[12px] text-[#514a50]">Fit your face inside the oval and face a window or soft light.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button type="button" className="btn-primary !min-h-[45px]" onClick={() => void capture()}><Camera size={16} /> Capture and scan</button>
              <button type="button" className="btn-outline-dark !min-h-[45px]" onClick={stopCamera}><CameraOff size={16} /> Cancel</button>
            </div>
          </> : <>
            <div className="grid h-[70px] w-[70px] place-items-center rounded-2xl bg-[#EAF5F3] text-[#0F766E]"><ImagePlus size={29} strokeWidth={1.4} /></div>
            <h2 className="mt-5 font-heading text-[32px] leading-tight">{title}</h2>
            <p className="mt-2 max-w-[340px] text-[13px] leading-[1.75] text-[#514a50]">{description}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button type="button" className="btn-primary !min-h-[47px]" onClick={() => fileInput.current?.click()}><UploadCloud size={16} /> Upload a photo</button>
              <button type="button" className="btn-outline-dark !min-h-[47px]" disabled={cameraLoading} onClick={() => void startCamera()}><Camera size={16} /> {cameraLoading ? "Opening camera..." : "Take a selfie"}</button>
            </div>
            <p className="mt-4 text-[11px] text-[#514a50]">JPG, PNG, or WebP · up to 15 MB · stays on this device</p>
          </>}
        </div>
        {error && <div role="alert" className={alertClass}>{error}</div>}
        {cameraError && <div role="alert" className={alertClass}>{cameraError}</div>}
        {children}
      </div>
      <div className="relative flex flex-col justify-between overflow-hidden bg-[#EAF5F3] p-7 text-[#1b1b1e] sm:p-9 lg:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#0F766E]/10 blur-[90px]" />
        <div className="relative"><span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[.15em] text-[#0F766E]"><Sparkles size={14} /> {sideKicker}</span><h3 className="mt-7 max-w-[300px] font-heading text-[37px] leading-[1.05] tracking-[-.025em]">{sideTitle}</h3><p className="mt-4 max-w-[335px] text-[13px] leading-[1.8] text-[#626a68]">{sideCopy}</p></div>
        <div className="relative mt-10 space-y-3 border-t border-[#cbdad6] pt-6 text-[12px] text-[#4f5b58]">
          {tips.map((tip) => <div key={tip} className="flex items-center gap-3"><Sparkles size={15} className="text-[#0F766E]" />{tip}</div>)}
        </div>
        <div className="relative mt-8 flex items-start gap-2.5 rounded-md border border-[#cbdad6] bg-white/70 px-4 py-3"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-[#0F766E]" /><p className="text-[11px] leading-[1.65] text-[#626a68]">{privacyNote}</p></div>
      </div>
    </div>
  );
}
