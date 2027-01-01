"use client";
/* eslint-disable @next/next/no-img-element */

import "@/app/beauty-studio.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Camera, Check, CheckCircle2, ChevronDown, Download, Eraser, Expand, Focus, ImagePlus, Info, LoaderCircle, LockKeyhole, Mars, RotateCcw, ScanFace, Scissors, ShieldCheck, SlidersHorizontal, Sparkles, Upload, Venus, WandSparkles, X } from "lucide-react";
import { useLocale } from "@/lib/use-locale";
import { translateHairstyleCopy } from "@/lib/hairstyle-copy";
import { faceMetrics, getMeta, loadImage, preparePhoto, quickPose, rebuildManual, scanPortrait, type FaceScan, type LivePose, type Placement } from "@/lib/hairstyle-engine/face-analysis";
import { DEFAULT_ADJUST, exportPreview, hairSupported, renderLook, type Layer } from "@/lib/hairstyle-engine/try-on";
import { BEARD_COLORS, classifyShape, EMPTY_LOOK, FRAME_COLORS, HAIR_COLORS, isFaceShape, LENS_TINTS, SHAPES, getStyle, makeAnalysis, shapeScores, styles, type FaceAnalysis, type Look, type Profile, type Style, type Swatch } from "@/lib/hairstyle-engine/styles";
import { FRAMES } from "@/lib/hairstyle-engine/glasses";
import { Modal, StyleThumbnail } from "./hairstyle-studio-ui";

type Feature = "hair" | "glasses" | "beard";
type ModalName = "camera" | "preview" | "privacy" | null;
type Chip = { text: string; warn?: boolean };
type Translate = (text: string, values?: Record<string, string | number>) => string;

const SAMPLES: Record<Profile, string> = { men: "/images/demo-portrait.jpg", women: "/images/demo-portrait-woman.jpg" };
const FEATURES: { id: Feature; label: string; short: string; icon: typeof Scissors; blurb: string }[] = [
  { id: "hair", label: "Hair", short: "Haircuts & colour", icon: Scissors, blurb: "Cuts, texture and colour" },
];
const COPY: Record<Feature, { title: string; subtitle: string }> = {
  hair: { title: "Choose your next hairstyle.", subtitle: "Your current hair is cleared first, then the new cut is fitted to your head shape." },
  glasses: { title: "Find frames that fit your face.", subtitle: "Try optical frames, black frames and sunglasses, then adjust colour and lens tint." },
  beard: { title: "Shape the finishing touch.", subtitle: "Compare stubble, full beards, goatees and moustache details mapped to your jaw." },
};
const FILTERS: Record<Feature, { id: string; label: string }[]> = {
  hair: [{ id: "all", label: "All cuts" }, { id: "short", label: "Short" }, { id: "medium", label: "Medium" }, { id: "long", label: "Long & textured" }],
  glasses: [{ id: "all", label: "All frames" }, { id: "optical", label: "Optical" }, { id: "sunglasses", label: "Sunglasses" }, { id: "black", label: "Black frames" }],
  beard: [{ id: "all", label: "All beards" }, { id: "stubble", label: "Stubble" }, { id: "full", label: "Full beard" }, { id: "details", label: "Details & moustaches" }],
};
const LAYERS: { id: Layer; label: string }[] = [{ id: "hair", label: "Hair" }];
const SHORT_CUTS = new Set(["textured-crop", "modern-quiff", "clean-buzz", "natural-curls", "classic-part", "slick-back", "french-crop", "pompadour", "faux-hawk", "ivy-league", "comb-over", "short-locs", "tipped-locs", "pixie", "top-knot", "low-bun", "space-buns", "shaved-head"]);
const LONG_CUTS = new Set(["long-waves-m", "man-bun", "textured-afro", "long-waves", "curtain-bangs", "bouncy-curls", "sleek-straight", "natural-volume", "glam-curls", "side-ponytail", "box-braids", "loose-beach-curls"]);
const STUBBLE = new Set(["light-stubble", "heavy-stubble", "cheek-stubble"]);
const FULL_BEARDS = new Set(["short-boxed", "full-beard", "long-beard", "ducktail", "garibaldi", "chin-curtain"]);

function inLibrary(style: Style, profile: Profile) {
  return style.category === "beard" || style.group === "all" || style.group === profile;
}
function countFor(feature: Feature, profile: Profile) {
  return styles.filter((style) => style.category === feature && inLibrary(style, profile)).length;
}
function matchesFilter(style: Style, filter: string) {
  if (filter === "all") return true;
  if (style.category === "hair") return filter === "short" ? SHORT_CUTS.has(style.id) : filter === "long" ? LONG_CUTS.has(style.id) : !SHORT_CUTS.has(style.id) && !LONG_CUTS.has(style.id);
  if (style.category === "glasses") return filter === "sunglasses" ? style.id.startsWith("sun-") : filter === "black" ? style.id.startsWith("black-") || style.id.startsWith("sun-") : !style.id.startsWith("sun-");
  return filter === "stubble" ? STUBBLE.has(style.id) : filter === "full" ? FULL_BEARDS.has(style.id) : !STUBBLE.has(style.id) && !FULL_BEARDS.has(style.id);
}
const rgbCss = (rgb: number[]) => `rgb(${rgb.map((value) => Math.round(value)).join(",")})`;

function scanChips(scan: FaceScan | null, t: Translate): Chip[] {
  if (!scan) return [];
  if (scan.manual) return [{ text: t("No face locked — adjust the guide below"), warn: true }];
  const report = scan.report;
  const chips: Chip[] = [{ text: t("Face locked · {confidence}%", { confidence: report.confidence }) }];
  if (report.method === "zoom" || report.method === "scan") chips.push({ text: t("Auto-zoomed {zoom}×", { zoom: report.zoom.toFixed(1) }) });
  else if (report.method === "wide") chips.push({ text: t("Close-up handled") });
  else if (report.method === "rotated") chips.push({ text: t("Rotation corrected") });
  else if (report.distance === "close") chips.push({ text: t("Close-up") });
  if (report.enhanced) chips.push({ text: t("Lighting recovered") });
  chips.push({
    text: report.pose === "front"
      ? t("Facing forward")
      : report.pose === "profile"
        ? t("Side pose")
        : t("Turned {degrees}°", { degrees: Math.abs(report.yawDeg) }),
    warn: report.pose === "profile",
  });
  if (!hairSupported(scan)) chips.push({ text: t("Hair needs a less extreme angle"), warn: true });
  else if (scan.removal?.hairPatch) chips.push({ text: t("Hair mapped") });
  return chips;
}

function analysisForScan(scan: FaceScan, sample: boolean): FaceAnalysis {
  if (scan.manual) return makeAnalysis("oval", "manual", null);
  const metrics = faceMetrics(scan);
  return makeAnalysis(
    classifyShape(metrics),
    sample ? "sample" : "landmarks",
    scan.removal?.skinColor ?? null,
    shapeScores(metrics),
  );
}

function liveGuide(pose: LivePose | null, t: Translate): { text: string; good: boolean } {
  if (!pose || !pose.found) return { text: t("Looking for your face…"), good: false };
  if (pose.size < 0.24) return { text: t("Move a little closer"), good: false };
  if (pose.size > 0.8) return { text: t("Move back a little"), good: false };
  if (pose.offset > 0.2) return { text: t("Centre your face in the oval"), good: false };
  if (Math.abs(pose.yawDeg) > 14) return { text: t("Turn to face the camera"), good: false };
  if (Math.abs(pose.rollDeg) > 12) return { text: t("Level your head"), good: false };
  return { text: t("Perfect — hold still and take the photo"), good: true };
}

function Swatches({ label, items, value, onPick, suits, auto, t }: { label: string; items: Swatch[]; value: string; onPick: (id: string) => void; suits?: string[]; auto?: string; t: Translate }) {
  return (
    <div className="beauty-option-row">
      <span>{t(label)}</span>
      <div className="beauty-swatches">
        {items.map((item) => {
          const suitsTone = !!suits?.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={`beauty-swatch ${value === item.id ? "selected" : ""} ${suitsTone ? "suits" : ""} ${item.id === "clear" ? "clear" : ""}`}
              style={item.rgb ? { background: rgbCss(item.rgb) } : item.id === "clear" ? undefined : { background: auto ?? "#0f766e" }}
              aria-label={`${t(label)}: ${t(item.name)}`}
              aria-pressed={value === item.id}
              title={`${t(item.name)}${suitsTone ? ` · ${t("suits your skin tone")}` : ""}`}
              onClick={() => onPick(item.id)}
            >
              {!item.rgb && item.id !== "clear" ? "A" : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function HairstyleTryOn() {
  const locale = useLocale();
  const t = useCallback((text: string, values?: Record<string, string | number>) => translateHairstyleCopy(locale, text, values), [locale]);
  const [profile, setProfile] = useState<Profile>("women");
  const [feature, setFeature] = useState<Feature>("hair");
  const [filters, setFilters] = useState<Record<Feature, string>>({ hair: "all", glasses: "all", beard: "all" });
  const [look, setLook] = useState<Look>(EMPTY_LOOK);
  const [photo, setPhoto] = useState({ src: SAMPLES.women, sample: true });
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [scan, setScan] = useState<FaceScan | null>(null);
  const [analysis, setAnalysis] = useState<FaceAnalysis>(() => makeAnalysis("oval", "sample", null));
  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState("");
  const [rendering, setRendering] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [options, setOptions] = useState({ removeHair: true, removeBeard: true, autoFrame: true, showMesh: false });
  const [adjust, setAdjust] = useState(DEFAULT_ADJUST);
  const [adjusting, setAdjusting] = useState(false);
  const [layer, setLayer] = useState<Layer>("hair");
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [modal, setModal] = useState<ModalName>(null);
  const [previewData, setPreviewData] = useState("");
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [livePose, setLivePose] = useState<LivePose | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const runRef = useRef(0);

  const notify = useCallback((message: string, error = false) => setToast({ message, error }), []);
  const scrollToTool = useCallback(() => document.getElementById("beauty-tool")?.scrollIntoView({ behavior: "smooth", block: "start" }), []);
  const upload = () => { scrollToTool(); fileRef.current?.click(); };
  const recommended = analysis.recommended[profile];
  const palette = analysis.palette;
  const currentFilter = filters[feature];
  const list = useMemo(() => styles
    .filter((style) => style.category === feature && inLibrary(style, profile) && matchesFilter(style, currentFilter))
    .map((style, index) => ({ style, index, score: (recommended[style.category] === style.id ? 4 : 0) + (style.bestFor.includes(analysis.shape) ? 2 : 0) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.style), [feature, profile, recommended, analysis.shape, currentFilter]);
  const focus = list.find((style) => style.id === look[feature]) ?? list.find((style) => style.id === recommended[feature]) ?? list[0];
  const hasLook = look.hair !== "none" || look.glasses !== "none" || look.beard !== "none";
  const chips = scanChips(scan, t);
  const autoHair = scan?.removal?.hairColor ? rgbCss(scan.removal.hairColor) : "rgb(62,43,33)";
  const guide = liveGuide(livePose, t);
  const locked = !!scan && !scan.manual;
  const report = scan?.report;

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 5200);
    return () => clearTimeout(timeout);
  }, [toast]);

  const runScan = useCallback(async (src: string, sample: boolean) => {
    const run = ++runRef.current;
    setPhoto({ src, sample });
    setScanning(true);
    setScanNote("");
    setShowOriginal(false);
    setAdjust(DEFAULT_ADJUST);
    setPlacement(null);
    try {
      const [img, meta] = await Promise.all([loadImage(src), getMeta()]);
      if (run !== runRef.current) return;
      setImage(img);
      setScan(null);
      const result = await scanPortrait(img, meta);
      if (run !== runRef.current) return;
      setScan(result);
      setAnalysis(analysisForScan(result, sample));
      if (result.manual) {
        const message = t("We couldn't read facial landmarks in this photo, so the head position was estimated. Use the guide sliders below the photo, or try a clearer front-facing picture.");
        setScanNote(message);
        notify(message, true);
      } else if (!sample) {
        const resultReport = result.report;
        if (resultReport.pose === "profile") {
          setScanNote(t("Your head is turned about {degrees}°. Hair previews work best when both eyes are visible.", { degrees: Math.abs(resultReport.yawDeg) }));
        }
        notify(t("Face locked with {confidence}% confidence. Choose a hairstyle to start.", { confidence: resultReport.confidence }));
      }
    } catch (error) {
      if (run !== runRef.current) return;
      const message = t(error instanceof Error ? error.message : "Something went wrong while scanning this photo.");
      setScanNote(message);
      notify(message, true);
    } finally {
      if (run === runRef.current) setScanning(false);
    }
  }, [notify, t]);

  useEffect(() => {
    if (!placement || !image) return;
    const run = runRef.current;
    const timeout = setTimeout(async () => {
      try {
        const next = await rebuildManual(image, await getMeta(), placement);
        if (run === runRef.current) setScan(next);
      } catch (error) {
        if (run === runRef.current) {
          notify(t(error instanceof Error ? error.message : "The manual face guide couldn't be updated."));
        }
      }
    }, 160);
    return () => clearTimeout(timeout);
  }, [placement, image, notify, t]);

  useEffect(() => {
    if (!image) return;
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      setRendering(true);
      const buffer = document.createElement("canvas");
      void renderLook(buffer, image, scan, { ...look, lips: "none" }, { original: showOriginal, ...options, adjust }).then(() => {
        if (cancelled || !canvasRef.current) return;
        canvasRef.current.width = buffer.width;
        canvasRef.current.height = buffer.height;
        canvasRef.current.getContext("2d")?.drawImage(buffer, 0, 0);
        setRendering(false);
      }).catch(() => {
        if (!cancelled) {
          setRendering(false);
          notify(t("This preview couldn't load. Try another style or reset the look."), true);
        }
      });
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timeout); };
  }, [image, scan, look, showOriginal, options, adjust, notify, t]);

  useEffect(() => {
    if (modal !== "camera") return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error(t("Camera access isn't available in this browser. You can upload a photo instead."));
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
        if (cancelled) { stream.getTracks().forEach((track) => track.stop()); return; }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          if (!cancelled) setCameraReady(true);
        }
      } catch (error) {
        if (!cancelled) setCameraError(error instanceof DOMException && error.name === "NotAllowedError" ? t("Camera permission was denied. Allow access in your browser settings, or upload a photo instead.") : error instanceof Error ? t(error.message) : t("We couldn't open your camera. Please upload a photo instead."));
      }
    })();
    return () => { cancelled = true; stream?.getTracks().forEach((track) => track.stop()); };
  }, [modal, t]);

  useEffect(() => {
    if (modal !== "camera" || !cameraReady) return;
    let cancelled = false;
    let busy = false;
    const timer = setInterval(async () => {
      if (busy || !videoRef.current) return;
      busy = true;
      try {
        const pose = await quickPose(videoRef.current);
        if (!cancelled) setLivePose(pose);
      } finally { busy = false; }
    }, 350);
    return () => { cancelled = true; clearInterval(timer); };
  }, [modal, cameraReady]);

  async function handleFile(file?: File) {
    if (!file) return;
    try { await runScan(await preparePhoto(file), false); }
    catch (error) { notify(error instanceof Error ? t(error.message) : t("That photo couldn't be opened."), true); }
  }

  function switchLibrary(next: Profile) {
    if (next === profile) return;
    setProfile(next);
    setShowOriginal(false);
    if (photo.sample) void runScan(SAMPLES[next], true);
  }

  function chooseFeature(next: Feature) {
    setFeature(next);
    scrollToTool();
  }

  function pick(style: Style) {
    setLook((current) => {
      const removing = current[style.category] === style.id;
      const next = { ...current, [style.category]: removing ? "none" : style.id, lips: "none" } as Look;
      if (style.category === "glasses" && !removing) {
        const previousWasSunglasses = !!getStyle(current.glasses)?.defaultLens;
        if (style.defaultLens) next.lens = style.defaultLens;
        else if (previousWasSunglasses && current.lens === getStyle(current.glasses)?.defaultLens) next.lens = "clear";
      }
      return next;
    });
    setShowOriginal(false);
    if (!scan && !scanning) void runScan(photo.src, photo.sample);
  }

  const setField = (field: keyof Look) => (value: string) => {
    setLook((current) => ({ ...current, [field]: value, lips: "none" }));
    setShowOriginal(false);
  };

  function applySmartLook() {
    setLook((current) => ({
      ...current,
      hair: recommended.hair ?? current.hair,
      glasses: "none",
      beard: "none",
      lips: "none",
    }));
    setShowOriginal(false);
    notify(t("Your suggested hairstyle is on. You can still change the cut or colour."));
    if (!scan && !scanning) void runScan(photo.src, photo.sample);
  }

  function resetLook() {
    setLook(EMPTY_LOOK);
    setAdjust(DEFAULT_ADJUST);
    setShowOriginal(false);
    notify(t("Preview reset. Your original photo is unchanged."));
  }

  const toggleOption = (key: keyof typeof options) => setOptions((current) => ({ ...current, [key]: !current[key] }));
  const movePlacement = (patch: Partial<Placement>) => { if (scan) setPlacement({ ...(placement ?? scan.placement), ...patch }); };

  async function getPreview() {
    if (!image) throw new Error(t("No photo"));
    const buffer = document.createElement("canvas");
    await renderLook(buffer, image, scan, { ...look, lips: "none" }, { ...options, showMesh: false, adjust });
    return exportPreview(buffer);
  }

  async function downloadLook() {
    try {
      const src = await getPreview();
      const link = document.createElement("a");
      link.href = src;
      link.download = "looksy-beauty-studio.jpg";
      link.click();
      notify(t("Your preview is ready to download."));
    } catch { notify(t("Couldn't download that preview. Please try again."), true); }
  }

  async function expandPreview() {
    try {
      setPreviewData(await getPreview());
      setModal("preview");
    } catch { notify(t("Couldn't open the preview. Please try again."), true); }
  }

  function changeShape(shape: string) {
    if (!isFaceShape(shape)) {
      notify(t("Choose a valid face shape."), true);
      return;
    }
    const skin = scan && !scan.manual ? scan.removal?.skinColor ?? null : null;
    setAnalysis(makeAnalysis(shape, "manual", skin));
    notify(t("Style suggestions updated for a {shape} face.", { shape: t(shape) }));
  }

  function openCamera() {
    setCameraReady(false);
    setCameraError("");
    setLivePose(null);
    setModal("camera");
  }

  function captureSelfie() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    setModal(null);
    void runScan(canvas.toDataURL("image/jpeg", 0.93), false);
    scrollToTool();
  }

  const sampleSwatch = (items: Swatch[], id: string) => items.find((item) => item.id === id);
  const facts = [
    { label: t("Face shape"), value: t(analysis.shape), detail: analysis.source === "landmarks" ? t("{percentage}% best match", { percentage: analysis.scores[analysis.shape] ?? 100 }) : t("Estimate") },
    { label: t("Scan confidence"), value: locked ? `${report!.confidence}%` : t("Manual"), detail: locked ? t("{passes} of 4 checks agreed", { passes: report!.passes }) : t("Use guide sliders") },
    { label: t("Head pose"), value: locked ? t(report!.pose) : t("Estimated"), detail: locked ? t("{degrees}° turn · {tilt}° tilt", { degrees: Math.abs(report!.yawDeg), tilt: Math.abs(report!.rollDeg) }) : t("Adjust below photo") },
    { label: t("Skin tone"), value: t(palette?.depth ?? "—"), detail: palette ? t("{undertone} undertone", { undertone: t(palette.undertone) }) : t("Needs a clear face") },
  ];

  return (
    <div className="beauty-page">
      <input className="visually-hidden" ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" aria-label={t("Upload your photo")} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void handleFile(file); }} />
      <section className="beauty-shell" aria-labelledby="beauty-title">
        <div className="beauty-intro">
          <div className="beauty-intro-copy">
            <p className="beauty-eyebrow">{t("AI HAIRSTYLE TRY-ON")}</p>
            <h2 id="beauty-title">{t("Explore a new look.")} <span>{t("Keep the decision yours.")}</span></h2>
            <p>{t("Try 43 hairstyles on your own photo. Upload a portrait or take a selfie, compare the result, then refine the colour and fit.")}</p>
            <div className="beauty-feature-shortcuts" aria-label={t("Hairstyle controls")}>
              {FEATURES.map((item) => (
                <button key={item.id} type="button" className={feature === item.id ? "active" : ""} onClick={() => chooseFeature(item.id)}>
                  <item.icon size={18} />
                  <span><strong>{t(item.label)}</strong><small>{t(item.blurb)}</small></span>
                  <ArrowRight size={15} />
                </button>
              ))}
            </div>
          </div>
          <aside className="beauty-intro-card" aria-label={t("How hairstyle try-on works")}>
            <span className="beauty-intro-icon"><ScanFace size={24} /></span>
            <h2>{t("43 hairstyles. One private preview.")}</h2>
            <div>
              <p><Check size={15} /> {t("Choose a clear photo")}</p>
              <p><Check size={15} /> {t("Compare, then adjust")}</p>
              <p><LockKeyhole size={15} /> {t("Processed in your browser")}</p>
            </div>
            <button type="button" onClick={upload}><Upload size={16} /> {t("Upload your portrait")}</button>
          </aside>
        </div>

        <div className="beauty-tool" id="beauty-tool">
          <section className="beauty-photo-panel" aria-label={t("Your photo preview")}>
            <div className="beauty-panel-heading">
              <span><ScanFace size={17} /> {t("Your photo")}</span>
              {photo.sample ? <span className="beauty-sample-label">{t("Demo model")}</span> : <button type="button" onClick={() => void runScan(SAMPLES[profile], true)}>{t("Use demo model")}</button>}
            </div>

            <div
              className={`beauty-preview ${dragging ? "dragging" : ""}`}
              data-state={scanning ? "scanning" : scan?.manual ? "manual" : scan ? "ready" : "idle"}
              data-rendering={String(rendering)}
              onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => { event.preventDefault(); setDragging(false); void handleFile(event.dataTransfer.files[0]); }}
            >
              <img className="beauty-photo-fallback" src={photo.src} alt="" />
              <canvas ref={canvasRef} className="beauty-preview-canvas" role="img" aria-label={t(showOriginal ? "Your original photo" : "Your hairstyle preview")} />
              <span className="beauty-preview-label">{scanning ? <LoaderCircle size={12} className="beauty-spin" /> : <Sparkles size={12} />} {scanning ? t("Scanning your photo") : showOriginal ? t("Original photo") : hasLook ? t("Your new look") : photo.sample ? t("Demo preview") : t("Your photo")}</span>
              <div className="beauty-preview-tools">
                <button type="button" className={options.showMesh ? "active" : ""} aria-pressed={options.showMesh} title={t("Show face mesh")} aria-label={t("Show face mesh")} onClick={() => { toggleOption("showMesh"); setShowOriginal(false); }}><ScanFace size={15} /></button>
                <button type="button" className={options.autoFrame ? "active" : ""} aria-pressed={options.autoFrame} title={t("Auto-frame face")} aria-label={t("Auto-frame face")} onClick={() => toggleOption("autoFrame")}><Focus size={15} /></button>
                <button type="button" title={t("Expand preview")} aria-label={t("Expand preview")} onClick={() => void expandPreview()} disabled={!image || rendering || scanning}><Expand size={15} /></button>
              </div>
              {scanning && <div className="beauty-scan-overlay"><div className="beauty-scan-frame"><span /><span /><span /><span /></div><div className="beauty-scan-line" /><p><LoaderCircle size={16} className="beauty-spin" /> {t("Finding and mapping your face…")}</p></div>}
              {dragging && <div className="beauty-drop-overlay"><ImagePlus size={34} /><strong>{t("Drop your photo here")}</strong></div>}
              <div className="beauty-compare" aria-label={t("Compare preview")}>
                <button type="button" className={showOriginal ? "active" : ""} onClick={() => setShowOriginal(true)}>{t("Original")}</button>
                <button type="button" className={!showOriginal ? "active" : ""} onClick={() => setShowOriginal(false)}><Sparkles size={12} /> {t("Your look")}</button>
              </div>
            </div>

            <div className="beauty-scan-chips" aria-live="polite">
              {scanning ? <span className="busy"><LoaderCircle size={11} className="beauty-spin" /> {t("Scanning at multiple zooms and angles…")}</span> : scan ? chips.map((chip) => <span key={chip.text} className={chip.warn ? "warn" : ""}>{chip.warn ? <Info size={11} /> : <Check size={11} strokeWidth={3} />}{chip.text}</span>) : photo.sample ? <span><Sparkles size={11} /> {t("Choose a hairstyle to start your private preview.")}</span> : null}
            </div>

            {scan?.manual && !scanning && (() => {
              const currentPlacement = placement ?? scan.placement;
              const base = Math.min(scan.w, scan.h);
              return (
                <div className="beauty-manual-panel">
                  <p>{t("Position the face guide until the hairstyle fits your head.")}</p>
                  <label><span>{t("Face size")}</span><input type="range" min="0.06" max="0.9" step="0.005" value={currentPlacement.width / base} aria-label={t("Face size")} onChange={(event) => movePlacement({ width: Number(event.target.value) * base })} /></label>
                  <label><span>{t("Left / right")}</span><input type="range" min="0" max="1" step="0.005" value={currentPlacement.cx / scan.w} aria-label={t("Face horizontal position")} onChange={(event) => movePlacement({ cx: Number(event.target.value) * scan.w })} /></label>
                  <label><span>{t("Up / down")}</span><input type="range" min="0" max="1" step="0.005" value={currentPlacement.cy / scan.h} aria-label={t("Face vertical position")} onChange={(event) => movePlacement({ cy: Number(event.target.value) * scan.h })} /></label>
                  <label><span>{t("Head turn")}</span><input type="range" min="-1.4" max="1.4" step="0.02" value={currentPlacement.yaw ?? 0} aria-label={t("Head turn")} onChange={(event) => movePlacement({ yaw: Number(event.target.value) })} /></label>
                  <label><span>{t("Head tilt")}</span><input type="range" min="-0.8" max="0.8" step="0.02" value={currentPlacement.roll ?? 0} aria-label={t("Head tilt")} onChange={(event) => movePlacement({ roll: Number(event.target.value) })} /></label>
                </div>
              );
            })()}

            <div className="beauty-photo-actions">
              <button className="beauty-upload-button" type="button" onClick={upload} disabled={scanning}><Upload size={16} /> {t("Upload photo")}</button>
              <button className="beauty-camera-button" type="button" onClick={openCamera}><Camera size={17} /> {t("Take a selfie")}</button>
            </div>
            <p className="beauty-upload-note">{t("JPG, PNG or WebP · Front, turned, close-up and full-body photos supported")}</p>
            <button className="beauty-privacy-link" type="button" onClick={() => setModal("privacy")}><LockKeyhole size={12} /> {t("Your photo is processed on this device.")}</button>
          </section>

          <section className="beauty-controls-panel" aria-label="Hairstyle controls">
            <div className="beauty-controls-top">
              <div className="beauty-library-switch" role="group" aria-label="Style library">
                <button type="button" className={profile === "women" ? "active" : ""} aria-pressed={profile === "women"} onClick={() => switchLibrary("women")}><Venus size={14} aria-hidden="true" /> {t("Women’s looks")}</button>
                <button type="button" className={profile === "men" ? "active" : ""} aria-pressed={profile === "men"} onClick={() => switchLibrary("men")}><Mars size={14} aria-hidden="true" /> {t("Men’s looks")}</button>
              </div>
              <label className="beauty-shape-select">
                <ScanFace size={14} />
                <select aria-label={t("Choose your face shape")} value={analysis.shape} disabled={scanning} onChange={(event) => void changeShape(event.target.value)}>
                  {SHAPES.map((shape) => <option key={shape} value={shape}>{t(`${shape.charAt(0).toUpperCase() + shape.slice(1)} face`)}</option>)}
                </select>
                <ChevronDown size={13} />
              </label>
            </div>

            <div className="beauty-feature-tabs" role="tablist" aria-label={t("Choose a feature")}>
              {FEATURES.map((item) => (
                <button key={item.id} type="button" role="tab" aria-selected={feature === item.id} className={feature === item.id ? "active" : ""} onClick={() => setFeature(item.id)}>
                  <item.icon size={18} />
                  <span><strong>{t(item.label)}</strong><small>{t("{count} styles", { count: countFor(item.id, profile) })}</small></span>
                  {look[item.id] !== "none" && <i aria-hidden="true" />}
                </button>
              ))}
            </div>

            <div className="beauty-options-heading">
              <div><p>{t("STYLE STUDIO")}</p><h2>{t(COPY[feature].title)}</h2><span>{t(COPY[feature].subtitle)}</span></div>
              <span className="beauty-count">{t("{count} shown", { count: list.length })}</span>
            </div>

            <div className="beauty-filters" role="group" aria-label={t("Filter hair styles")}>
              {FILTERS[feature].map((item) => <button key={item.id} type="button" aria-pressed={currentFilter === item.id} className={currentFilter === item.id ? "active" : ""} onClick={() => setFilters((current) => ({ ...current, [feature]: item.id }))}>{t(item.label)}</button>)}
            </div>

            {scanNote && <div className="beauty-alert"><Info size={16} /><p>{scanNote}</p><button type="button" aria-label={t("Dismiss message")} onClick={() => setScanNote("")}><X size={14} /></button></div>}

            <div className="beauty-style-scroller">
              <div className="beauty-style-grid">
                {list.map((style) => {
                  const selected = look[style.category] === style.id;
                  const match = style.bestFor.includes(analysis.shape);
                  return (
                    <button type="button" key={style.id} className={`beauty-style-card ${selected ? "selected" : ""}`} aria-pressed={selected} onClick={() => pick(style)}>
                      <StyleThumbnail style={style}>
                        {recommended[style.category] === style.id && <span className="beauty-ai-pick"><Sparkles size={9} /> {t("AI pick")}</span>}
                        {selected && <span className="beauty-selection-check"><Check size={12} strokeWidth={3} /></span>}
                      </StyleThumbnail>
                      <span className="beauty-card-copy">
                        <strong>{t(style.name)}</strong>
                        <span className={match ? "match" : ""}><i />{match ? t("Great match") : t("Worth a try")}</span>
                        <small>{style.category === "hair" ? style.group === "all" ? t("For everyone") : style.group === "men" ? t("Men’s style") : t("Women’s style") : t(style.note)}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {feature === "hair" && <>
              <Swatches label="Hair colour" items={HAIR_COLORS} value={look.hairColor} onPick={setField("hairColor")} suits={palette?.hairColors} auto={autoHair} t={t} />
              <div className="beauty-option-row"><span>{t("Smart removal")}</span><button type="button" className={`beauty-toggle ${options.removeHair ? "on" : ""}`} aria-pressed={options.removeHair} onClick={() => toggleOption("removeHair")}><i>{options.removeHair && <Check size={9} strokeWidth={4} />}</i><Eraser size={13} /> {t("Remove current hair first")}</button></div>
            </>}
            {feature === "glasses" && <>
              <Swatches label="Frame colour" items={FRAME_COLORS} value={look.frameColor} onPick={setField("frameColor")} suits={palette?.frameColors} auto={rgbCss(sampleSwatch(FRAME_COLORS, FRAMES[look.glasses]?.color ?? "black")?.rgb ?? [31, 28, 28])} t={t} />
              <Swatches label="Lens tint" items={LENS_TINTS} value={look.lens} onPick={setField("lens")} t={t} />
            </>}
            {feature === "beard" && <>
              <Swatches label="Beard colour" items={BEARD_COLORS} value={look.beardColor} onPick={setField("beardColor")} auto={autoHair} t={t} />
              <div className="beauty-option-row"><span>{t("Smart shave")}</span><button type="button" className={`beauty-toggle ${options.removeBeard ? "on" : ""}`} aria-pressed={options.removeBeard} onClick={() => toggleOption("removeBeard")}><i>{options.removeBeard && <Check size={9} strokeWidth={4} />}</i><Eraser size={13} /> {t("Clear current stubble first")}</button></div>
            </>}

            {focus && <div className="beauty-insight"><Sparkles size={17} /><div><strong>{look[feature] === focus.id ? t("{style} — why it works", { style: t(focus.name) }) : t("Try {style}", { style: t(focus.name) })}</strong><p>{t(focus.description)}</p><small>{t(focus.note)}</small></div></div>}

            <div className="beauty-primary-actions">
              <button className="beauty-ai-button" type="button" onClick={applySmartLook} disabled={scanning}><WandSparkles size={17} /> {t("Apply smart look")} {rendering ? <LoaderCircle size={15} className="beauty-spin" /> : <ArrowRight size={16} />}</button>
              <button className="beauty-download-button" type="button" onClick={() => void downloadLook()} disabled={!image || rendering || scanning}><Download size={16} /> {t("Download")}</button>
            </div>
          </section>
        </div>

        <div className="beauty-tool-footer">
          <p><Sparkles size={14} /><span><strong>{t("Find your next cut.")}</strong> {t("Choose a hairstyle, then fine-tune its fit and colour.")}</span></p>
          <div>
            <button type="button" className={adjusting ? "active" : ""} aria-expanded={adjusting} onClick={() => { if (!adjusting) setLayer(feature); setAdjusting(!adjusting); }}><SlidersHorizontal size={14} /> {t("Fine-tune fit")}</button>
            <button type="button" onClick={resetLook} disabled={!hasLook}><RotateCcw size={14} /> {t("Reset")}</button>
            <button type="button" onClick={() => void downloadLook()} disabled={!image || rendering || scanning}><Download size={14} /> {t("Download look")}</button>
          </div>
        </div>

        {adjusting && (
          <div className="beauty-adjust-panel">
            <div className="beauty-adjust-layers"><span>{t("Layer")}</span><div>{LAYERS.map((item) => <button key={item.id} type="button" className={layer === item.id ? "active" : ""} aria-pressed={layer === item.id} onClick={() => setLayer(item.id)}>{t(item.label)}</button>)}</div></div>
            {([["size", "Size", 0.6, 1.6, 0.01], ["x", "Left / right", -0.5, 0.5, 0.005], ["y", "Up / down", -0.5, 0.5, 0.005]] as const).map(([key, label, min, max, step]) => (
              <label key={key} className="beauty-slider">
                <span>{t(label)}<strong>{key === "size" ? `${Math.round(adjust[layer].size * 100)}%` : Math.round(adjust[layer][key] * 100)}</strong></span>
                <input type="range" min={min} max={max} step={step} value={adjust[layer][key]} aria-label={`${label} for ${layer}`} onChange={(event) => setAdjust((current) => ({ ...current, [layer]: { ...current[layer], [key]: Number(event.target.value) } }))} />
              </label>
            ))}
            <p>{t("Automatic fitting works for most photos. Use these controls only when a layer needs a small nudge.")}</p>
          </div>
        )}

        <div className="beauty-facts" aria-label={t("Face scan summary")}>
          {facts.map((fact) => <div key={fact.label}><span>{fact.label}</span><strong>{fact.value}</strong><small>{fact.detail}</small></div>)}
        </div>

        <p className="beauty-disclaimer"><ShieldCheck size={13} /> {t("Previews are visual starting points, not salon promises. Your original photo is never changed.")}</p>
      </section>

      {modal === "privacy" && (
        <Modal title="Your photo stays on your device." eyebrow="PRIVATE BY DESIGN" onClose={() => setModal(null)}>
          <div className="beauty-modal-copy">
            <ShieldCheck size={38} />
            <p>Face detection, hair segmentation, hair removal and style rendering run locally in your browser. Your original photo is not uploaded for analysis.</p>
            <p>Face-shape and colour suggestions are estimated on this device. Downloading a preview happens only when you choose it.</p>
          </div>
        </Modal>
      )}

      {modal === "camera" && (
        <Modal title="Take a selfie." eyebrow="LIVE CAMERA GUIDE" onClose={() => setModal(null)}>
          <p className="beauty-camera-intro">Face the light and keep your head inside the oval. The guide updates while you position yourself.</p>
          <div className="beauty-camera-view">
            <video ref={videoRef} autoPlay playsInline muted aria-label="Live selfie camera" />
            {!cameraReady && <div className="beauty-camera-placeholder">{cameraError ? <><Camera size={30} /><p>{cameraError}</p></> : <><LoaderCircle size={28} className="beauty-spin" /><p>Opening your camera…</p></>}</div>}
            {cameraReady && <><div className={`beauty-camera-guide-frame ${guide.good ? "good" : ""}`} /><div className={`beauty-camera-guide ${guide.good ? "good" : ""}`} role="status">{guide.good ? <Check size={13} strokeWidth={3} /> : <Info size={13} />}{guide.text}</div></>}
          </div>
          <div className="beauty-camera-actions">
            <button className="beauty-secondary-button" type="button" onClick={() => { setModal(null); upload(); }}><Upload size={15} /> Upload instead</button>
            <button className="beauty-primary-button" type="button" disabled={!cameraReady} onClick={captureSelfie}><Camera size={16} /> Take my selfie</button>
          </div>
          <p className="beauty-camera-note"><LockKeyhole size={12} /> Camera access stops when this window closes.</p>
        </Modal>
      )}

      {modal === "preview" && (
        <Modal title="Your hairstyle preview." eyebrow="HAIRSTYLE TRY-ON" onClose={() => setModal(null)}>
          <img className="beauty-expanded-preview" src={previewData} alt="Your hairstyle preview" />
          <div className="beauty-camera-actions">
            <button className="beauty-secondary-button" type="button" onClick={() => setModal(null)}>Keep exploring <ArrowRight size={15} /></button>
            <button className="beauty-primary-button" type="button" onClick={() => void downloadLook()}><Download size={15} /> Download look</button>
          </div>
          <p className="beauty-camera-note">An illustrative preview. Your natural features remain the best part.</p>
        </Modal>
      )}

      {toast && <div className={`beauty-toast ${toast.error ? "error" : ""}`} role="status" aria-live="polite">{toast.error ? <Info size={18} /> : <CheckCircle2 size={18} />}<p>{toast.message}</p><button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification"><X size={15} /></button></div>}
    </div>
  );
}
