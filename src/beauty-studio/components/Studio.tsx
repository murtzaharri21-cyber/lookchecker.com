import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Droplets, Glasses, ScanFace, Scissors, Sparkles, UserRound, type LucideIcon } from "lucide-react";
import { DEFAULT_ADJUST, renderLook } from "@/lib/hairstyle-engine/try-on";
import { faceMetrics, getMeta, loadImage, scanPortrait } from "@/lib/hairstyle-engine/face-analysis";
import {
  EMPTY_LOOK,
  classifyShape,
  makeAnalysis,
  getStyle,
  shapeScores,
  type FaceAnalysis as EngineFaceAnalysis,
  type FaceShape as EngineFaceShape,
  type Look,
  type Profile,
} from "@/lib/hairstyle-engine/styles";
import type { FaceScan } from "@/lib/hairstyle-engine/face-analysis";
import { compose, estimateHairColor, type Cache, type StudioState } from "../lib/compose";
import { analyzeFaceShape, makeFrame } from "../lib/geom";
import { makeCanvas } from "../lib/imageOps";
import { EMPTY_MAKEUP } from "../lib/makeup";
import { analyzeSkin, type SkinReport } from "../lib/skin";
import type { FaceData } from "../lib/vision";
import { cn } from "../utils/cn";
import { useBeautyStudioUi } from "@/components/beauty-studio-text";
import { GroomingPanel, type GroomingAdjust, type GroomingFeature } from "./GroomingPanel";
import { FacePanel } from "./PanelsA";
import { SkinPanel } from "./PanelsB";
import { StudioMakeupPanel } from "./StudioMakeupPanel";

type Tab = "hair" | "beard" | "glasses" | "makeup" | "skin" | "face";
const TABS: { k: Tab; label: string; icon: LucideIcon }[] = [
  { k: "hair", label: "Hair", icon: Scissors },
  { k: "beard", label: "Beard", icon: UserRound },
  { k: "glasses", label: "Glasses", icon: Glasses },
  { k: "makeup", label: "Makeup", icon: Sparkles },
  { k: "skin", label: "Skin", icon: Droplets },
  { k: "face", label: "Face", icon: ScanFace },
];
const DEFAULT_GROOMING_ANALYSIS = makeAnalysis("oval", "sample", null);

type GroomingEngineState = {
  source: string;
  image: HTMLImageElement | null;
  scan: FaceScan | null;
  analysis: EngineFaceAnalysis;
  error: string | null;
};

export default function Studio({
  src,
  face,
  onNew,
  mode = "beauty",
}: {
  src: HTMLCanvasElement;
  face: FaceData;
  onNew: () => void;
  mode?: "beauty" | "hairstyle";
}) {
  const t = useBeautyStudioUi();
  const fr = useMemo(() => makeFrame(face.lm), [face]);
  const shape = useMemo(() => analyzeFaceShape(face.lm), [face]);
  const yawDegrees = Math.round((Math.abs(fr.pose.yaw) * 180) / Math.PI);
  const pitchDegrees = Math.round((fr.pose.pitch * 180) / Math.PI);
  const rollDegrees = Math.round((fr.pose.roll * 180) / Math.PI);
  const poseLabel = yawDegrees < 18 ? "Front" : yawDegrees < 55 ? "Angled" : "Profile";
  const natural = useMemo(() => estimateHairColor(src, face), [src, face]);
  const initial = useMemo<StudioState>(
    () => ({
      hairId: null,
      hairColor: natural,
      recolor: 0,
      hideOriginal: true,
      fit: { size: 1, width: 1, offsetY: 0 },
      beardId: null,
      beardColor: "#33241a",
      beardIntensity: 0.9,
      glassesId: null,
      frameColor: "auto",
      lensTint: "clear",
      makeup: EMPTY_MAKEUP,
      overlay: null,
      showMesh: false,
    }),
    [natural],
  );
  const [st, setSt] = useState<StudioState>(initial);
  const upd = useCallback((p: Partial<StudioState>) => setSt((s) => ({ ...s, ...p })), []);
  const [groomingLook, setGroomingLook] = useState<Look>(EMPTY_LOOK);
  const [profile, setProfile] = useState<Profile>("women");
  const [groomingAdjust, setGroomingAdjust] = useState(DEFAULT_ADJUST);
  const [removalOptions, setRemovalOptions] = useState({ removeHair: true, removeBeard: true });
  const [groomingEngine, setGroomingEngine] = useState<GroomingEngineState | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("hair");
  const [report, setReport] = useState<SkinReport | null>(null);
  const [skinError, setSkinError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [compare, setCompare] = useState(false);
  const [pos, setPos] = useState(50);
  const [hold, setHold] = useState(false);
  const cache = useRef<Cache>({});
  const outRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const [previewSize, setPreviewSize] = useState<{
    sourceWidth: number;
    sourceHeight: number;
    width: number;
    height: number;
  } | null>(null);
  const origUrl = useMemo(() => src.toDataURL("image/jpeg", 0.92), [src]);
  const activeGroomingEngine = groomingEngine?.source === origUrl ? groomingEngine : null;
  const groomingImage = activeGroomingEngine?.image ?? null;
  const groomingScan = activeGroomingEngine?.scan ?? null;
  const groomingAnalysis = activeGroomingEngine?.analysis ?? DEFAULT_GROOMING_ANALYSIS;
  const groomingScanning = !activeGroomingEngine;
  const groomingError = activeGroomingEngine?.error ?? null;

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    const fitPreview = () => {
      const style = getComputedStyle(viewer);
      const availableWidth =
        viewer.clientWidth -
        Number.parseFloat(style.paddingLeft) -
        Number.parseFloat(style.paddingRight);
      const availableHeight =
        viewer.clientHeight -
        Number.parseFloat(style.paddingTop) -
        Number.parseFloat(style.paddingBottom);
      if (availableWidth <= 0 || availableHeight <= 0) return;

      const scale = Math.min(availableWidth / src.width, availableHeight / src.height);
      const next = {
        sourceWidth: src.width,
        sourceHeight: src.height,
        width: src.width * scale,
        height: src.height * scale,
      };
      setPreviewSize((current) =>
        current &&
        current.sourceWidth === next.sourceWidth &&
        current.sourceHeight === next.sourceHeight &&
        Math.abs(current.width - next.width) < 0.5 &&
        Math.abs(current.height - next.height) < 0.5
          ? current
          : next,
      );
    };

    const observer = new ResizeObserver(fitPreview);
    observer.observe(viewer);
    fitPreview();
    return () => observer.disconnect();
  }, [src.width, src.height]);

  useEffect(() => {
    let active = true;
    void (async () => {
      let image: HTMLImageElement | null = null;
      try {
        image = await loadImage(origUrl);
        if (!active) return;
        const meta = await getMeta();
        const scan = await scanPortrait(image, meta);
        if (!active) return;
        const metrics = faceMetrics(scan);
        const faceShape: EngineFaceShape = classifyShape(metrics);
        setGroomingEngine({
          source: origUrl,
          image,
          scan,
          analysis: makeAnalysis(faceShape, scan.manual ? "manual" : "landmarks", scan.removal?.skinColor, shapeScores(metrics)),
          error: null,
        });
      } catch (error) {
        console.error("New hairstyle, beard and glasses analysis failed:", error);
        if (active) {
          setGroomingEngine({
            source: origUrl,
            image,
            scan: null,
            analysis: DEFAULT_GROOMING_ANALYSIS,
            error: error instanceof Error ? error.message : "The style scanner could not load.",
          });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [origUrl]);

  // ---- skin analysis (once) ----
  useEffect(() => {
    if (mode !== "beauty") return;
    const id = setTimeout(() => {
      try {
        setReport(analyzeSkin(src, face));
      } catch (e) {
        console.error("skin analysis failed", e);
        setSkinError("Skin analysis could not be completed. Try a clear, evenly lit photo again.");
      }
    }, 250);
    return () => clearTimeout(id);
  }, [src, face, mode]);

  // ---- render scheduler (coalesces rapid slider changes) ----
  const stRef = useRef(st);
  const reportRef = useRef(report);
  const groomingRef = useRef({
    image: groomingImage,
    scan: groomingScan,
    look: groomingLook,
    adjust: groomingAdjust,
    removal: removalOptions,
  });
  useEffect(() => {
    stRef.current = st;
    reportRef.current = report;
  }, [st, report]);
  useEffect(() => {
    groomingRef.current = {
      image: groomingImage,
      scan: groomingScan,
      look: groomingLook,
      adjust: groomingAdjust,
      removal: removalOptions,
    };
  }, [groomingImage, groomingScan, groomingLook, groomingAdjust, removalOptions]);
  const dirty = useRef(false);
  const running = useRef(false);
  const kick = useCallback(() => {
    dirty.current = true;
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const loop = async () => {
      if (!dirty.current) {
        running.current = false;
        setBusy(false);
        return;
      }
      dirty.current = false;
      try {
        const current = groomingRef.current;
        let base: HTMLCanvasElement | undefined;
        if (current.image) {
          base = makeCanvas(src.width, src.height);
          await renderLook(base, current.image, current.scan, current.look, {
            ...current.removal,
            autoFrame: false,
            maxSize: 2000,
            showMesh: stRef.current.showMesh,
            adjust: current.adjust,
          });
        }
        const state = { ...stRef.current, hairId: null, beardId: null, glassesId: null, recolor: 0 };
        if (outRef.current) compose(outRef.current, src, face, fr, state, cache.current, reportRef.current, base);
        setRenderError(null);
      } catch (error) {
        console.error("Beauty Studio preview rendering failed:", error);
        setRenderError(error instanceof Error ? error.message : "The look preview could not be rendered.");
      }
      if (dirty.current) requestAnimationFrame(() => { void loop(); });
      else {
        running.current = false;
        setBusy(false);
      }
    };
    void loop();
  }, [src, face, fr]);
  useEffect(() => {
    kick();
  }, [st, report, groomingLook, groomingAdjust, removalOptions, groomingImage, groomingScan, kick]);

  // ---- compare slider drag ----
  const dragging = useRef(false);
  const onPointer = (e: React.PointerEvent) => {
    if (!compare || !viewRef.current) return;
    if (e.type === "pointerdown") {
      dragging.current = true;
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    }
    if (e.type === "pointerup" || e.type === "pointercancel") dragging.current = false;
    if (!dragging.current) return;
    const r = viewRef.current.getBoundingClientRect();
    setPos(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
  };

  const download = (side: boolean) => {
    const out = outRef.current;
    if (!out) return;
    let c = out;
    if (side) {
      c = makeCanvas(out.width * 2 + 24, out.height);
      const x = c.getContext("2d")!;
      x.fillStyle = "#0c0a09";
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(src, 0, 0);
      x.drawImage(out, out.width + 24, 0);
      x.font = `${Math.round(out.width * 0.035)}px Georgia`;
      x.fillStyle = "rgba(255,255,255,.85)";
      x.fillText("Before", out.width * 0.04, out.height * 0.06);
      x.fillText(mode === "hairstyle" ? "After · Hairstyle Try-On" : "After · AI Beauty Studio", out.width * 1.04 + 24, out.height * 0.06);
    }
    c.toBlob(
      (b) => {
        if (!b) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(b);
        a.download = mode === "hairstyle"
          ? side ? "hairstyle-try-on-before-after.jpg" : "hairstyle-try-on-look.jpg"
          : side ? "ai-beauty-studio-before-after.jpg" : "ai-beauty-studio-look.jpg";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      },
      "image/jpeg",
      0.93,
    );
  };

  const pickGroomingStyle = useCallback((feature: GroomingFeature, id: string | null) => {
    setGroomingLook((current) => {
      if (!id) return { ...current, [feature]: "none" };
      const removing = current[feature] === id;
      const next = { ...current, [feature]: removing ? "none" : id };
      if (feature === "glasses" && !removing) {
        const previousLens = getStyle(current.glasses)?.defaultLens;
        const nextLens = getStyle(id)?.defaultLens;
        if (nextLens) next.lens = nextLens;
        else if (previousLens && current.lens === previousLens) next.lens = "clear";
      }
      return next;
    });
  }, []);
  const changeGroomingField = useCallback((field: keyof Look, value: string) => {
    setGroomingLook((current) => ({ ...current, [field]: value }));
  }, []);
  const changeGroomingAdjust = useCallback((feature: GroomingFeature, adjust: GroomingAdjust) => {
    setGroomingAdjust((current) => ({ ...current, [feature]: adjust }));
  }, []);
  const changeRemoval = useCallback((layer: "hair" | "beard", enabled: boolean) => {
    setRemovalOptions((current) => ({ ...current, [layer === "hair" ? "removeHair" : "removeBeard"]: enabled }));
  }, []);
  const resetStudio = () => {
    setSt({ ...initial });
    setGroomingLook(EMPTY_LOOK);
    setProfile("women");
    setGroomingAdjust({
      hair: { ...DEFAULT_ADJUST.hair },
      beard: { ...DEFAULT_ADJUST.beard },
      glasses: { ...DEFAULT_ADJUST.glasses },
    });
    setRemovalOptions({ removeHair: true, removeBeard: true });
    setRenderError(null);
  };
  const changed = mode === "hairstyle"
    ? Boolean(groomingLook.hair !== "none" || groomingLook.hairColor !== "auto")
    : Boolean(
        groomingLook.hair !== "none" ||
          groomingLook.beard !== "none" ||
          groomingLook.glasses !== "none" ||
          groomingLook.hairColor !== "auto" ||
          groomingLook.beardColor !== "auto" ||
          groomingLook.frameColor !== "auto" ||
          groomingLook.lens !== "clear" ||
          Object.entries(st.makeup).some(([k, v]) => typeof v === "number" && v > 0 && k !== "wing"),
      );
  const visibleTabs = mode === "hairstyle"
    ? TABS.filter((tab) => tab.k === "hair")
    : TABS;
  const fittedPreview =
    previewSize?.sourceWidth === src.width && previewSize.sourceHeight === src.height
      ? previewSize
      : null;

  return (
    <div className="flex min-h-[calc(100dvh-62px)] flex-col overflow-visible lg:h-[calc(100dvh-62px)] lg:min-h-[420px] lg:overflow-hidden">
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/5 px-4 lg:px-6">
        <div className="flex items-center gap-2.5">
          <span className="hidden font-display text-xl text-white sm:inline">{t(mode === "hairstyle" ? "Hairstyle Try-On" : "AI Beauty Studio")}</span>
          <span className="ml-2 hidden rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300 md:inline">● {t("on-device")}</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button onClick={onNew} className="rounded-full border border-white/10 px-3 py-1.5 text-[12px] text-stone-300 hover:bg-white/5 sm:px-4">
            {t("New photo")}
          </button>
          <button onClick={() => setCompare((c) => !c)} className={cn("rounded-full border px-3 py-1.5 text-[12px] sm:px-4", compare ? "border-[#f3c3a3] bg-[#f3c3a3]/10 text-[#f3c3a3]" : "border-white/10 text-stone-300 hover:bg-white/5")}>
            {t("Before / After")}
          </button>
          <button onClick={resetStudio} disabled={!changed} className="hidden rounded-full border border-white/10 px-4 py-1.5 text-[12px] text-stone-300 hover:bg-white/5 disabled:opacity-40 sm:block">
            {t("Reset")}
          </button>
          <div className="group relative">
            <button onClick={() => download(false)} className="btn-gold rounded-full px-4 py-1.5 text-[12px] font-semibold">
              {t("Download")}
            </button>
            <div className="invisible absolute right-0 top-full z-30 pt-2 opacity-0 transition group-hover:visible group-hover:opacity-100">
              <div className="w-44 rounded-xl border border-white/10 bg-stone-900 p-1.5 shadow-xl">
                <button onClick={() => download(false)} className="w-full rounded-lg px-3 py-2 text-left text-[12px] text-stone-300 hover:bg-white/5">
                  {t("Result only")}
                </button>
                <button onClick={() => download(true)} className="w-full rounded-lg px-3 py-2 text-left text-[12px] text-stone-300 hover:bg-white/5">
                  {t("Before & after")}
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        {/* viewer */}
        <div ref={viewerRef} className="relative flex h-[52vh] min-w-0 shrink-0 items-center justify-center bg-[radial-gradient(ellipse_at_center,#1c1917_0%,#0c0a09_70%)] p-3 lg:h-auto lg:flex-1 lg:p-6">
          <div
            data-clarity-mask="True"
            ref={viewRef}
            className="relative max-h-full max-w-full overflow-hidden rounded-2xl shadow-[0_30px_80px_-20px_rgba(0,0,0,.8)] ring-1 ring-white/10"
            style={{
              aspectRatio: `${src.width}/${src.height}`,
              width: fittedPreview?.width,
              height: fittedPreview?.height ?? "100%",
            }}
            onPointerDown={onPointer}
            onPointerMove={onPointer}
            onPointerUp={onPointer}
            onPointerCancel={onPointer}
          >
            <Image src={origUrl} alt={t("Original")} fill unoptimized sizes="(min-width: 1024px) 60vw, 100vw" className="select-none object-contain" draggable={false} />
            <canvas
              ref={outRef}
              className="absolute inset-0 h-full w-full object-contain"
              style={{ clipPath: compare ? `inset(0 0 0 ${pos}%)` : undefined, opacity: hold ? 0 : 1, transition: "opacity .15s" }}
            />
            <span
              title={`Detected head pose: yaw ${yawDegrees}°, pitch ${pitchDegrees}°, roll ${rollDegrees}°`}
              className="glass absolute left-1/2 top-3 -translate-x-1/2 rounded-full px-2.5 py-1 text-[10px] text-white"
            >
              {t(poseLabel)} · yaw {yawDegrees}° · pitch {pitchDegrees}° · roll {rollDegrees}° · width fit {fr.hairWidthScale.toFixed(2)}×
            </span>
            {compare && (
              <>
                <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,.6)]" style={{ left: `${pos}%` }}>
                  <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-stone-900 shadow-lg">⇆</div>
                </div>
                <span className="glass absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] text-white">{t("Before")}</span>
                <span className="glass absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] text-white">{t("After")}</span>
              </>
            )}
            {busy && (
              <div className="glass absolute bottom-3 right-3 flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] text-stone-200">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#f3c3a3] border-t-transparent" /> {t("Rendering")}
              </div>
            )}
          </div>
          {!compare && (
            <button
              onPointerDown={() => setHold(true)}
              onPointerUp={() => setHold(false)}
              onPointerLeave={() => setHold(false)}
              className="glass absolute bottom-5 left-1/2 -translate-x-1/2 select-none rounded-full border border-white/10 px-4 py-2 text-[12px] text-stone-200 lg:bottom-8"
            >
              {t("Hold to see original")}
            </button>
          )}
        </div>

        {/* panel */}
        <aside className="flex min-w-0 flex-col border-white/5 bg-stone-950/80 lg:min-h-0 lg:flex-1 lg:border-l lg:flex-none lg:w-[430px]">
          <nav className="flex shrink-0 gap-1 border-b border-white/5 p-2">
            {visibleTabs.map((item) => (
              <button
                key={item.k}
                onClick={() => setTab(item.k)}
                aria-label={t(item.label)}
                aria-pressed={tab === item.k}
                title={t(item.label)}
                className={cn("flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl py-2 text-[11px] font-medium transition", tab === item.k ? "bg-white/[0.07] text-white" : "text-stone-500 hover:text-stone-300")}
              >
                <item.icon size={18} strokeWidth={1.7} aria-hidden="true" />
                <span className="max-w-full text-center leading-tight">{t(item.label)}</span>
                {tab === item.k && <span className="mt-0.5 h-0.5 w-5 rounded-full bg-gradient-to-r from-[#f3c3a3] to-[#e48b9b]" />}
              </button>
            ))}
          </nav>
          <div className="scroll-thin min-w-0 w-full max-w-full overflow-x-hidden p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {(tab === "hair" || tab === "beard" || tab === "glasses") && (
              <GroomingPanel
                feature={tab}
                profile={profile}
                onProfileChange={setProfile}
                look={groomingLook}
                analysis={groomingAnalysis}
                originalSrc={origUrl}
                scanning={groomingScanning}
                manualScan={groomingScan?.manual ?? false}
                error={groomingError || renderError}
                removeHair={removalOptions.removeHair}
                removeBeard={removalOptions.removeBeard}
                onRemovalChange={changeRemoval}
                adjust={groomingAdjust[tab]}
                onAdjustChange={(adjust) => changeGroomingAdjust(tab, adjust)}
                onLookChange={changeGroomingField}
                onPickStyle={pickGroomingStyle}
              />
            )}
            {tab === "makeup" && <StudioMakeupPanel st={st} upd={upd} src={src} face={face} initialControlTab="plan" />}
            {tab === "skin" && <SkinPanel report={report} error={skinError} st={st} upd={upd} goMakeup={() => setTab("makeup")} />}
            {tab === "face" && <FacePanel res={shape} upd={upd} st={st} look={groomingLook} profile={profile} onPickGrooming={pickGroomingStyle} />}
          </div>
        </aside>
      </div>
    </div>
  );
}
