"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Camera, CameraOff, Droplets, ImagePlus, LoaderCircle, LockKeyhole, RotateCcw, ShieldCheck, Sparkles, UploadCloud } from "lucide-react";
import { analyzeImage as analyzeStudioImage } from "@/beauty-studio/lib/vision";
import { analyzeSkin, type SkinReport } from "@/beauty-studio/lib/skin";
import { analyzeFace, toTen } from "@/lib/face-analysis";
import { refineLandmarks } from "@/lib/stable-landmarks";
import { assessPhotoQuality, combineSkinType, scoreLabel, type PhotoQuality, type SkinFeel } from "@/lib/skin-insights";

const MAX_SIDE = 1280;
const LAYERS = [
  { key: "none", label: "Photo" },
  { key: "redness", label: "Redness" },
  { key: "shine", label: "Shine" },
  { key: "texture", label: "Texture" },
  { key: "spots", label: "Spots" },
] as const;
type LayerKey = (typeof LAYERS)[number]["key"];

type Result = { canvas: HTMLCanvasElement; report: SkinReport; quality: PhotoQuality; faceWidthPx: number };

const SKIN_TYPE_NOTES: Record<string, string> = {
  Normal: "Balanced: no strong shine, dryness or texture pattern stood out.",
  Dry: "Low surface shine with a rougher texture reading. Skin like this can feel tight and benefits from barrier-supporting moisture.",
  Oily: "Noticeable shine across the face, not only the centre. Oil-balancing, lightweight products usually suit this pattern.",
  Combination: "Shine is concentrated in the forehead, nose and chin (the T-zone) while the cheeks are calmer.",
};

const TONE_STYLE = { good: "bg-[#E4F3EE] text-[#1d6b4c]", fair: "bg-[#FFF3DC] text-[#8a5a10]", watch: "bg-[#FBE7E4] text-[#9a3a2c]" } as const;

function LayerView({ result, layer }: { result: Result; layer: LayerKey }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    target.width = result.canvas.width;
    target.height = result.canvas.height;
    const context = target.getContext("2d");
    if (!context) return;
    context.drawImage(result.canvas, 0, 0);
    if (layer === "none") return;
    const { box, maps, spots } = result.report;
    context.drawImage(maps[layer], box.x, box.y, box.w, box.h);
    if (layer === "spots") {
      context.strokeStyle = "rgba(255,255,255,.95)";
      context.lineWidth = Math.max(1.5, result.canvas.width / 500);
      for (const spot of spots) {
        context.beginPath();
        context.arc(spot.x, spot.y, Math.max(5, result.canvas.width / 150), 0, Math.PI * 2);
        context.stroke();
      }
    }
  }, [result, layer]);
  return <canvas ref={ref} className="block h-auto w-full" role="img" aria-label={`Your photo with the ${layer === "none" ? "original" : layer} view`} />;
}

function MetricRow({ label, score, value, desc }: { label: string; score: number; value: string; desc: string }) {
  const status = scoreLabel(score);
  return (
    <div className="rounded-lg border border-[#e0e9e6] bg-[#fbfcfb] p-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className="text-[12px] font-semibold text-[#273330]">{label}</h4>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONE_STYLE[status.tone]}`}>{status.text}</span>
      </div>
      <div className="mt-3 flex items-baseline justify-between"><span className="font-heading text-[26px] leading-none text-[#0F766E]">{toTen(score)}<span className="text-[13px] text-[#6b7773]">/10</span></span><span className="font-mono text-[10px] text-[#6b7773]">{value}</span></div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#e9efed]"><div className="h-full rounded-full bg-[#16877D]" style={{ width: `${score}%` }} /></div>
      <p className="mt-2.5 text-[11px] leading-[1.65] text-[#514a50]">{desc}</p>
    </div>
  );
}

export function SkinScan() {
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraVideo = useRef<HTMLVideoElement>(null);
  const cameraStream = useRef<MediaStream | null>(null);
  const objectUrl = useRef<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "processing" | "done">("idle");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [layer, setLayer] = useState<LayerKey>("none");
  const [feel, setFeel] = useState<SkinFeel>("unsure");
  const [concern, setConcern] = useState("none");

  useEffect(() => () => {
    cameraStream.current?.getTracks().forEach((track) => track.stop());
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
  }, []);

  const processFile = useCallback(async (file?: File) => {
    if (!file) return;
    setError(""); setCameraError(""); setResult(null);
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setError("Please choose a JPG, PNG, or WebP photo."); return; }
    if (file.size > 15 * 1024 * 1024) { setError("That photo is too large. Please choose one under 15 MB."); return; }
    setPhase("processing");
    setProgress("Preparing your photo...");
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
      setProgress("Finding your face on this device...");
      await new Promise((resolve) => window.requestAnimationFrame(() => resolve(null)));
      const detected = await analyzeStudioImage(canvas);
      if (!detected) throw new Error("We couldn’t find a face. Try a well-lit photo with your face clearly visible.");
      setProgress("Refining the face map...");
      detected.lm = await refineLandmarks(canvas, detected.lm);
      setProgress("Measuring tone, texture, shine and redness...");
      await new Promise((resolve) => window.requestAnimationFrame(() => resolve(null)));
      const report = analyzeSkin(canvas, detected);
      const points = detected.lm.map((p) => ({ x: p.x / detected.width, y: p.y / detected.height, z: p.z / detected.width }));
      const face = analyzeFace(points, canvas.width, canvas.height);
      const xs = detected.lm.map((p) => p.x);
      const faceWidthPx = Math.max(...xs) - Math.min(...xs);
      const quality = assessPhotoQuality(canvas, report, face.pose, faceWidthPx);
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
      setLayer("none");
      setResult({ canvas, report, quality, faceWidthPx });
      setPhase("done");
    } catch (caught) {
      console.error("Skin scan failed:", caught);
      setError(caught instanceof Error ? caught.message : "We couldn’t analyze that photo. Please try another one.");
      setPhase("idle");
    } finally {
      URL.revokeObjectURL(url);
      setProgress("");
    }
  }, []);

  function stopCamera() {
    cameraStream.current?.getTracks().forEach((track) => track.stop());
    cameraStream.current = null;
    if (cameraVideo.current) cameraVideo.current.srcObject = null;
    setCameraActive(false);
    setCameraLoading(false);
  }

  async function startCamera() {
    setCameraError("");
    setCameraLoading(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access is unavailable. Use HTTPS or localhost, or choose a photo instead.");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } } });
      cameraStream.current = stream;
      if (!cameraVideo.current) throw new Error("Camera preview is not available. Please try again.");
      cameraVideo.current.srcObject = stream;
      await cameraVideo.current.play();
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

  async function captureSelfie() {
    const video = cameraVideo.current;
    if (!video || video.videoWidth < 240 || video.videoHeight < 240) { setCameraError("The camera is still starting. Please wait a moment and try again."); return; }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) { setCameraError("Could not capture a frame from your camera. Please try again or choose a photo."); return; }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.95));
    if (!blob) { setCameraError("Could not capture a frame from your camera. Please try again or choose a photo."); return; }
    stopCamera();
    await processFile(new File([blob], "selfie.jpg", { type: "image/jpeg" }));
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    void processFile(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  }
  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault(); setDragging(false);
    void processFile(event.dataTransfer.files?.[0]);
  }
  function reset() { setPhase("idle"); setResult(null); setError(""); }

  const selectClass = "min-h-11 rounded-md border border-[#d7e2df] bg-white px-3 text-[13px] font-normal text-[#303432] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15";

  if (phase === "done" && result) {
    const { report, quality } = result;
    const combined = combineSkinType(report.skinType, feel);
    const sensitive = feel === "sensitive" || report.metrics.find((m) => m.key === "redness")!.score < 55;
    const overall = scoreLabel(report.overall);
    const qualityStyle = quality.level === "Good" ? TONE_STYLE.good : quality.level === "Fair" ? TONE_STYLE.fair : TONE_STYLE.watch;
    return (
      <div className="mx-auto max-w-[1160px] px-5 pb-20 sm:px-8">
        <div className="space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="section-kicker !text-[10px]">Your private skin scan</p><h2 className="mt-1 font-heading text-[36px] leading-tight">Your skin, measured.</h2></div>
            <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#695e65] hover:text-[#0F766E]"><RotateCcw size={14} /> Scan another photo</button>
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[.85fr_1.15fr]">
            <div data-clarity-mask="True" className="overflow-hidden rounded-xl border border-[#E2E9E6] bg-white lg:sticky lg:top-20">
              <div className="bg-[#252026]"><LayerView result={result} layer={layer} /></div>
              <div className="flex flex-wrap gap-1.5 px-4 py-3" role="tablist" aria-label="Skin map layers">
                {LAYERS.map((item) => <button key={item.key} type="button" role="tab" aria-selected={layer === item.key} onClick={() => setLayer(item.key)} className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${layer === item.key ? "bg-[#0F766E] text-white" : "bg-[#EAF5F3] text-[#245e58] hover:bg-[#d9eeea]"}`}>{item.label}</button>)}
              </div>
              <p className="flex items-center gap-1.5 border-t border-[#eef2f0] px-4 py-3 text-[11px] text-[#514a50]"><LockKeyhole size={13} className="text-[#0F766E]" /> Photo stays on your device</p>
            </div>

            <div className="space-y-5">
              <div className="rounded-xl border border-[#E2E9E6] bg-white p-6 sm:p-8">
                <div className="flex items-center justify-between gap-2"><span className="section-kicker !text-[10px]">Skin type</span><span className="rounded-full bg-[#EAF5F3] px-2.5 py-1 text-[10px] font-medium text-[#0F766E]">Photo + your answers</span></div>
                <div className="mt-4 flex flex-wrap items-end gap-4">
                  <span className="font-heading text-[clamp(44px,6vw,64px)] leading-[.95] tracking-[-.04em] text-[#0F766E]">{combined.type}</span>
                  {sensitive && <span className="mb-1.5 rounded-full bg-[#FBE7E4] px-2.5 py-1 text-[11px] font-semibold text-[#9a3a2c]">Sensitivity-prone</span>}
                </div>
                <p className="mt-4 text-[13px] leading-[1.8] text-[#58635f]">{SKIN_TYPE_NOTES[combined.type]}</p>
                <p className="mt-2 text-[12px] leading-[1.8] text-[#716a71]">{combined.basis} T-zone shine {(report.shine.tzone * 100).toFixed(1)}% vs. cheeks {(report.shine.cheek * 100).toFixed(1)}%.{sensitive ? " Redness in the photo or your answer suggests keeping routines gentle." : ""}</p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E2E9E6] bg-white p-6">
                  <span className="section-kicker !text-[10px]">Overall skin score</span>
                  <div className="mt-3 flex items-end gap-2"><span className="font-heading text-[56px] leading-[.95] tracking-[-.04em] text-[#0F766E]">{toTen(report.overall)}</span><span className="mb-1.5 text-[14px] text-[#6b7773]">/10</span></div>
                  <span className={`mt-3 inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${TONE_STYLE[overall.tone]}`}>{overall.text}</span>
                  <p className="mt-3 text-[11px] leading-[1.7] text-[#514a50]">A weighted summary of the eight measurements below, for this photo only.</p>
                </div>
                <div className="rounded-xl border border-[#E2E9E6] bg-white p-6">
                  <span className="section-kicker !text-[10px]">Tone and undertone</span>
                  <div className="mt-3 flex items-center gap-4">
                    <span className="h-16 w-16 shrink-0 rounded-full border border-black/10 shadow-inner" style={{ background: report.toneHex }} aria-label={`Measured skin colour ${report.toneHex}`} />
                    <div><p className="font-heading text-[24px] leading-tight text-[#1b1b1e]">{report.depth}</p><p className="text-[12px] text-[#514a50]">{report.undertone} undertone</p></div>
                  </div>
                  <p className="mt-3 text-[11px] leading-[1.7] text-[#514a50]">Sun-sensitivity guide: Fitzpatrick-style type {report.fitzpatrick}. Lighting changes colour readings, so treat this as an estimate.</p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E9E6] bg-white p-6">
                <div className="flex items-center justify-between gap-2"><span className="section-kicker !text-[10px]">Photo reliability</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${qualityStyle}`}>{quality.level}</span></div>
                {quality.notes.length ? <ul className="mt-3 space-y-1.5 text-[12px] leading-[1.7] text-[#58635f]">{quality.notes.map((note) => <li key={note} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />{note}</li>)}</ul> : <p className="mt-3 text-[12px] leading-[1.7] text-[#58635f]">Lighting, sharpness, size and head angle look good, so these readings are as reliable as a single photo allows.</p>}
                {quality.level === "Poor" && <p className="mt-3 rounded-md bg-[#FBE7E4] px-3 py-2 text-[11px] leading-relaxed text-[#9a3a2c]">We recommend retaking the photo before relying on these results.</p>}
              </div>
            </div>
          </div>

          <section aria-labelledby="skin-metrics-title" className="rounded-2xl border border-[#cbdad6] bg-white p-5 sm:p-8">
            <h3 id="skin-metrics-title" className="font-heading text-[30px] leading-tight">What we measured</h3>
            <p className="mt-2 max-w-[700px] text-[12px] leading-[1.8] text-[#58635f]">Each reading is computed from the skin pixels of this photo after correcting colour using the whites of your eyes. Switch the photo layers above to see where redness, shine, texture and spots were found.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{report.metrics.map((metric) => <MetricRow key={metric.key} label={metric.label} score={metric.score} value={metric.value} desc={metric.desc} />)}</div>
            {report.concerns.length > 0 && <p className="mt-5 rounded-lg bg-[#EAF5F3] px-4 py-3 text-[12px] leading-[1.8] text-[#245e58]"><strong className="font-semibold">Areas with the most room to care for:</strong> {report.concerns.join(", ")}.{concern === "redness" ? " You mentioned redness, which matches the redness reading." : concern === "spots" ? " You mentioned spots, which matches the clarity reading." : ""}</p>}
          </section>

          <section aria-labelledby="skin-routine-title" className="rounded-2xl border border-[#cbdad6] bg-white p-5 sm:p-8">
            <h3 id="skin-routine-title" className="flex items-center gap-2 font-heading text-[30px] leading-tight"><Droplets size={20} className="text-[#0F766E]" /> A simple routine to start from</h3>
            <ol className="mt-5 grid gap-3 sm:grid-cols-2">{report.routine.map((item, index) => <li key={item.step} className="rounded-lg border border-[#e0e9e6] bg-[#fbfcfb] p-4"><p className="font-mono text-[10px] text-[#0F766E]">{String(index + 1).padStart(2, "0")} · {item.step}</p><p className="mt-1.5 text-[13px] font-semibold text-[#273330]">{item.product}</p><p className="mt-1 text-[11px] leading-[1.7] text-[#514a50]">{item.why}</p></li>)}</ol>
            <p className="mt-5 border-t border-[#dce7e4] pt-4 text-[11px] leading-[1.8] text-[#514a50]">Introduce one new product at a time and patch-test first. Active ingredients such as retinoids and acids can irritate, so skip any that do not suit you. This is cosmetic guidance from a photo. It can’t diagnose acne, rosacea, eczema, moles or any skin condition. See a qualified professional for persistent, painful, changing or worrying skin concerns.</p>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1160px] px-5 pb-20 sm:px-8">
      <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a face photo" onChange={handleInput} />
      <div className="grid overflow-hidden rounded-2xl border border-[#E2E9E6] bg-white shadow-[0_16px_60px_rgba(45,32,36,.045)] lg:grid-cols-[1.12fr_.88fr]">
        <div className="p-5 sm:p-8 lg:p-9">
          <div className="scan-dropzone flex min-h-[390px] flex-col items-center justify-center rounded-xl bg-[#fcfaf9] p-6 text-center sm:min-h-[440px]" data-dragging={dragging} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={(event) => { event.preventDefault(); setDragging(false); }} onDrop={handleDrop}>
            <div data-clarity-mask="True" className={cameraActive ? "relative w-full max-w-[480px] overflow-hidden rounded-xl bg-[#19181b]" : "hidden"}>
              <video ref={cameraVideo} autoPlay muted playsInline aria-label="Live selfie camera preview" className="aspect-[4/3] w-full scale-x-[-1] object-cover" />
              <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[82%] w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-2 border-dashed border-white/80" />
              <span className="absolute left-3 top-3 rounded-md bg-[#19181b]/75 px-2.5 py-1.5 text-[11px] font-medium text-white">Live selfie preview</span>
            </div>
            {phase === "processing" ? <>
              <div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#EAF5F3] text-[#0F766E]"><LoaderCircle size={29} className="animate-spin" strokeWidth={1.5} /></div>
              <h2 className="mt-6 font-heading text-[31px] leading-tight">Reading your skin.</h2>
              <p className="mt-2 max-w-[310px] text-[13px] leading-relaxed text-[#514a50]" role="status">{progress}</p>
              <div className="mt-7 h-1.5 w-44 overflow-hidden rounded-full bg-[#DCECE9]"><div className="h-full w-1/2 animate-pulse rounded-full bg-[#0F766E]" /></div>
              <p className="mt-5 flex items-center gap-1.5 text-[11px] text-[#514a50]"><LockKeyhole size={12} /> Your photo never leaves this browser.</p>
            </> : cameraActive ? <>
              <p className="mt-4 text-[12px] text-[#514a50]">Fit your face inside the oval, face a window or soft light, and remove glasses.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button type="button" className="btn-primary !min-h-[45px]" onClick={() => void captureSelfie()}><Camera size={16} /> Capture and scan</button>
                <button type="button" className="btn-outline-dark !min-h-[45px]" onClick={stopCamera}><CameraOff size={16} /> Cancel</button>
              </div>
            </> : <>
              <div className="grid h-[70px] w-[70px] place-items-center rounded-2xl bg-[#EAF5F3] text-[#0F766E]"><ImagePlus size={29} strokeWidth={1.4} /></div>
              <h2 className="mt-5 font-heading text-[32px] leading-tight">Scan your skin.</h2>
              <p className="mt-2 max-w-[340px] text-[13px] leading-[1.75] text-[#514a50]">Upload a clear, front-facing photo or take a selfie. We measure tone, texture, shine, redness, spots and under-eye brightness, then work out your skin type.</p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button type="button" className="btn-primary !min-h-[47px]" onClick={() => fileInput.current?.click()}><UploadCloud size={16} /> Upload a photo</button>
                <button type="button" className="btn-outline-dark !min-h-[47px]" disabled={cameraLoading} onClick={() => void startCamera()}><Camera size={16} /> {cameraLoading ? "Opening camera..." : "Take a selfie"}</button>
              </div>
              <p className="mt-4 text-[11px] text-[#514a50]">JPG, PNG, or WebP · up to 15 MB · stays on this device</p>
            </>}
          </div>
          {error && <div role="alert" className="mt-4 rounded-lg border border-[#B9DDD8] bg-[#F0F8F7] px-4 py-3 text-[12px] leading-relaxed text-[#286D68]">{error}</div>}
          {cameraError && <div role="alert" className="mt-4 rounded-lg border border-[#B9DDD8] bg-[#F0F8F7] px-4 py-3 text-[12px] leading-relaxed text-[#286D68]">{cameraError}</div>}

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-[12px] font-medium text-[#393d3b]">How does your skin usually feel after washing? <span className="font-normal text-[#6b7773]">(improves accuracy)</span>
              <select className={selectClass} value={feel} onChange={(event) => setFeel(event.target.value as SkinFeel)}>
                <option value="unsure">Not sure / varies</option><option value="comfortable">Comfortable</option><option value="dry">Dry or tight</option><option value="shiny">Shiny or oily</option><option value="sensitive">Easily irritated</option>
              </select>
            </label>
            <label className="grid gap-2 text-[12px] font-medium text-[#393d3b]">Anything you’d like to focus on?
              <select className={selectClass} value={concern} onChange={(event) => setConcern(event.target.value)}>
                <option value="none">No particular concern</option><option value="redness">Occasional redness</option><option value="spots">Occasional spots</option>
              </select>
            </label>
          </div>
        </div>
        <div className="relative flex flex-col justify-between overflow-hidden bg-[#EAF5F3] p-7 text-[#1b1b1e] sm:p-9 lg:p-10">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#0F766E]/10 blur-[90px]" />
          <div className="relative"><span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[.15em] text-[#0F766E]"><Sparkles size={14} /> The private skin scan</span><h3 className="mt-7 max-w-[300px] font-heading text-[37px] leading-[1.05] tracking-[-.025em]">Measured from your actual photo.</h3><p className="mt-4 max-w-[335px] text-[13px] leading-[1.8] text-[#626a68]">Colour is balanced using the whites of your eyes, then skin pixels on the forehead, cheeks, nose and chin are analysed for tone, shine, texture, redness and marks.</p></div>
          <div className="relative mt-10 space-y-3 border-t border-[#cbdad6] pt-6 text-[12px] text-[#4f5b58]">
            {["Bare skin, no filters or beauty mode", "Soft, even daylight facing a window", "Face straight on, hair off the forehead"].map((tip) => <div key={tip} className="flex items-center gap-3"><Sparkles size={15} className="text-[#0F766E]" />{tip}</div>)}
          </div>
          <div className="relative mt-8 flex items-start gap-2.5 rounded-md border border-[#cbdad6] bg-white/70 px-4 py-3"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-[#0F766E]" /><p className="text-[11px] leading-[1.65] text-[#626a68]">Everything runs on this device. Cosmetic guidance only, not a medical diagnosis.</p></div>
        </div>
      </div>
    </div>
  );
}
