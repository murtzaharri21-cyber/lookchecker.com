"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, SwitchCamera } from "lucide-react";

type CameraCaptureProps = {
  label: string;
  hint: string;
  onCapture: (file: File) => void;
  /** Start with the rear camera, useful for full-outfit shots. */
  startFacing?: "user" | "environment";
};

/** Live camera capture with a front/back flip. The frame never leaves the browser. */
export function CameraCapture({ label, hint, onCapture, startFacing = "user" }: CameraCaptureProps) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">(startFacing);
  const [error, setError] = useState("");

  useEffect(() => () => { stream.current?.getTracks().forEach((track) => track.stop()); }, []);

  function stop() {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setActive(false);
  }

  async function start(mode: "user" | "environment") {
    setError("");
    setLoading(true);
    stream.current?.getTracks().forEach((track) => track.stop());
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access is unavailable. Use HTTPS or localhost, or choose a photo instead.");
      const media = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 1280 } } });
      stream.current = media;
      if (!video.current) throw new Error("Camera preview is not available. Please try again.");
      video.current.srcObject = media;
      await video.current.play();
      setFacing(mode);
      setActive(true);
    } catch (caught) {
      stop();
      if (caught instanceof DOMException && (caught.name === "NotAllowedError" || caught.name === "PermissionDeniedError")) {
        setError("Camera access was denied. Allow camera access in your browser settings, or choose a photo instead.");
      } else {
        setError(caught instanceof Error ? caught.message : "Could not access your camera. Check browser permissions and try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function capture() {
    const element = video.current;
    if (!element || element.videoWidth < 240 || element.videoHeight < 240) { setError("The camera is still starting. Please wait a moment and try again."); return; }
    const canvas = document.createElement("canvas");
    canvas.width = element.videoWidth;
    canvas.height = element.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) { setError("Could not capture a frame. Please try again or choose a photo."); return; }
    context.drawImage(element, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
    if (!blob) { setError("Could not capture a frame. Please try again or choose a photo."); return; }
    stop();
    onCapture(new File([blob], "camera-photo.jpg", { type: "image/jpeg" }));
  }

  const buttonClass = "inline-flex min-h-10 items-center gap-2 rounded-md border border-[#cbdad6] bg-white px-3 text-[12px] font-semibold text-[#245e58] hover:bg-[#f5faf8] disabled:opacity-60";
  return (
    <div>
      {!active && <button type="button" className={buttonClass} disabled={loading} onClick={() => void start(facing)}><Camera size={15} />{loading ? "Opening camera..." : label}</button>}
      <div data-clarity-mask="True" className={active ? "mt-3 w-full max-w-sm overflow-hidden rounded-lg bg-[#19181b]" : "hidden"}>
        <video ref={video} autoPlay muted playsInline aria-label="Live camera preview" className={`aspect-[3/4] w-full object-cover ${facing === "user" ? "scale-x-[-1]" : ""}`} />
      </div>
      {active && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary !min-h-[42px]" onClick={() => void capture()}><Camera size={15} /> Capture and scan</button>
          <button type="button" className={buttonClass} onClick={() => void start(facing === "user" ? "environment" : "user")}><SwitchCamera size={15} /> Flip camera</button>
          <button type="button" className={buttonClass} onClick={stop}><CameraOff size={15} /> Cancel</button>
          <p className="basis-full text-[11px] text-[#514a50]">{hint}</p>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-[11px] text-[#0F766E]">{error}</p>}
    </div>
  );
}
