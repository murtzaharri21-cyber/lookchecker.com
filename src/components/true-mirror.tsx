"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Camera, CameraOff, FlipHorizontal, ImagePlus, LockKeyhole, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { translateTool, type ToolCopyKey } from "@/lib/tool-copy";
import { useLocale } from "@/lib/use-locale";

export function TrueMirror() {
  const locale = useLocale();
  const copy = (key: ToolCopyKey, fallback: string) => translateTool(locale, key) === key ? fallback : translateTool(locale, key);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const photoUrlRef = useRef<string | null>(null);
  const photoRequestRef = useRef(0);
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mirrored, setMirrored] = useState(true);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [error, setError] = useState("");

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
  }, []);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
  }, []);

  useEffect(() => {
    if (!active) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;

    video.srcObject = stream;
    void video.play().catch((caught: unknown) => {
      if (streamRef.current !== stream) return;
      setError(caught instanceof Error ? caught.message : "Could not start the camera preview.");
      stopCamera();
    });

    return () => {
      if (video.srcObject === stream) video.srcObject = null;
    };
  }, [active, stopCamera]);

  function removePhoto() {
    photoRequestRef.current += 1;
    if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
    photoUrlRef.current = null;
    setPhotoUrl(null);
  }

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    const requestId = ++photoRequestRef.current;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP selfie.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError("Choose an image smaller than 15 MB.");
      return;
    }

    const url = URL.createObjectURL(file);
    try {
      const image = new window.Image();
      image.src = url;
      await image.decode();
      if (requestId !== photoRequestRef.current) {
        URL.revokeObjectURL(url);
        return;
      }

      stopCamera();
      if (photoUrlRef.current) URL.revokeObjectURL(photoUrlRef.current);
      photoUrlRef.current = url;
      setPhotoUrl(url);
    } catch {
      URL.revokeObjectURL(url);
      if (requestId === photoRequestRef.current) setError("Could not open that image. Choose a different selfie.");
    }
  }

  async function startCamera() {
    setLoading(true); setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Your browser does not support camera access on this page.");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false });
      streamRef.current = stream;
      removePhoto();
      setActive(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not access your camera. Check browser permissions and try again.");
    } finally { setLoading(false); }
  }
  const previewActive = active || Boolean(photoUrl);

  return <div className="mx-auto grid max-w-[1160px] gap-5 px-5 pb-20 sm:px-8 lg:grid-cols-[1.15fr_.85fr]">
    <div className="overflow-hidden rounded-xl border border-[#E2E9E6] bg-[#EAF5F3]">
      <div data-clarity-mask="True" className="relative flex aspect-[4/3] items-center justify-center overflow-hidden sm:aspect-[16/10]">
        {active && <video ref={videoRef} autoPlay muted playsInline className={`absolute inset-0 h-full w-full object-cover ${mirrored ? "scale-x-[-1]" : ""}`} />}
        {photoUrl && <Image src={photoUrl} alt="Uploaded selfie preview" fill sizes="(max-width: 1024px) 100vw, 55vw" unoptimized className={`object-cover ${mirrored ? "scale-x-[-1]" : ""}`} />}
        <div className="pointer-events-none absolute inset-0 border-[18px] border-[#0F766E]/10" />
        {!previewActive && <>
          <Image
            src="/images/true-mirror.webp"
            alt="Portrait seen through a curved glass mirror, illustrating the True Mirror tool"
            fill
            sizes="(max-width: 1024px) 100vw, 55vw"
            preload
            className="object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 px-6 pb-6 pt-16 text-white">
            <h2 className="font-heading text-[30px] leading-tight">{copy("mirrorTitle", "A different perspective.")}</h2>
            <p className="mt-2 max-w-[340px] text-[13px] leading-relaxed text-white/85">{copy("mirrorDescription", "Open your camera to see the familiar mirror and the unmirrored you.")}</p>
          </div>
        </>}
        {previewActive && <span className="absolute left-4 top-4 rounded-md bg-[#19181b]/75 px-2.5 py-1.5 text-[11px] font-medium text-white/90">{mirrored ? copy("mirrorView", "Mirrored view") : copy("trueView", "True view · as others see you")}</span>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dce7e4] bg-white px-5 py-4">
        <p className="flex items-center gap-1.5 text-[11px] text-[#626a68]"><LockKeyhole size={13} /> {photoUrl ? "Your photo stays on this device. Never uploaded." : copy("cameraPrivate", "Live only. Never recorded or uploaded.")}</p>
        {previewActive && <button type="button" onClick={() => setMirrored(!mirrored)} className="inline-flex items-center gap-1.5 rounded-md bg-[#EAF5F3] px-4 py-2 text-[12px] font-semibold text-[#1b1b1e] hover:bg-[#dcece9]"><FlipHorizontal size={14} /> {mirrored ? copy("trueView", "See true view") : copy("mirrorView", "See mirror view")}</button>}
      </div>
    </div>
    <div className="flex flex-col rounded-xl border border-[#E2E9E6] bg-white p-7 sm:p-9">
      <span className="section-kicker !text-[10px]">Unmirrored, uninterrupted</span>
      <h3 className="mt-2 font-heading text-[37px] leading-[1.08]">{copy("faceInFocus", "See your face a new way.")}</h3>
      <p className="mt-4 text-[13px] leading-[1.8] text-[#514a50]">{copy("mirrorExplanation", "Your usual mirror reverses left and right. The true-view toggle shows the orientation people see across from you. It may feel unfamiliar at first, but it is still you.")}</p>
      <div className="mt-6 space-y-3 border-t border-[#E8EFEC] pt-5">
        <div className="flex items-center gap-2.5 text-[12px] text-[#554e54]"><ShieldCheck size={17} className="text-[#0F766E]" /> {copy("deviceOnly", "Entirely on your device")}</div>
        <div className="flex items-center gap-2.5 text-[12px] text-[#554e54]"><FlipHorizontal size={17} className="text-[#0F766E]" /> Switch back and forth whenever you like</div>
        <div className="flex items-center gap-2.5 text-[12px] text-[#554e54]"><CameraOff size={17} className="text-[#0F766E]" /> Stop the camera with one click</div>
      </div>
      <div className="mt-auto pt-8">
        <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a selfie" onChange={(event) => void handlePhotoChange(event)} />
        {active
          ? <button type="button" onClick={stopCamera} className="btn-outline-dark w-full"><CameraOff size={16} /> {copy("stopCamera", "Stop camera")}</button>
          : <button type="button" onClick={() => void startCamera()} disabled={loading} className="btn-primary w-full disabled:opacity-60"><Camera size={16} /> {loading ? copy("openingCamera", "Opening camera...") : copy("openCamera", "Open my camera")}</button>}
        {!active && <button type="button" onClick={() => photoInputRef.current?.click()} className="btn-outline-dark mt-3 w-full"><ImagePlus size={16} /> {photoUrl ? copy("choosePhoto", "Choose a different selfie") : copy("choosePhoto", "Upload a selfie")}</button>}
        {photoUrl && <button type="button" onClick={removePhoto} className="mt-3 w-full text-[12px] font-medium text-[#626a68] hover:text-[#1b1b1e]">{copy("removePhoto", "Remove photo")}</button>}
        {error && <p role="alert" className="mt-3 text-[12px] leading-relaxed text-[#0F766E]">{error}</p>}
        <Link href="/tools/attractiveness" className="mt-4 flex items-center justify-center gap-1 text-[12px] font-medium text-[#0F766E] hover:underline">Or try a photo analysis <ArrowUpRight size={13} /></Link>
      </div>
    </div>
  </div>;
}
