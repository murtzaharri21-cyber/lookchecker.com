"use client";

import NextImage from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  FaceAnalysis,
  FeatureSuggestion,
  LookPreset,
  MakeupSettings,
  OccasionMode,
  Pt,
  SavedLook,
} from "../lib/types";
import {
  buildAiMatchSettings,
  mixHex,
  sanitizeSettings,
  ZERO_SETTINGS,
} from "../lib/looks";
import { analyzeFace } from "../lib/face";
import { renderFaceGuide, renderMakeup } from "../lib/render";
import { loadModels } from "@/beauty-studio/lib/vision";
import { ArrowRight, Sparkle } from "./icons";
import Stage from "./Stage";
import type { StudioStatus } from "./Stage";
import Controls from "./Controls";
import SuggestionArea from "./SuggestionArea";
import AnalysisReport from "./AnalysisReport";
import SavedLooks from "./SavedLooks";
import Tips from "./Tips";

const MAX_DIM = 1100;
const LOCAL_STORAGE_KEY = "lookchecker-makeup-suggestions";

const STEPS = [
  "Upload or snap selfie",
  "On-device model maps face, eyes & brows",
  "Review what suits you & why",
  "Apply tailored makeup",
];

const HERO_STATS = [
  "478 landmarks",
  "On-device scan",
  "Photo stays on your device",
  "Free · no account",
];

function hasMakeupOn(s: MakeupSettings): boolean {
  return (
    s.lip > 0.01 ||
    s.lipLiner > 0.01 ||
    s.gloss > 0.01 ||
    s.blush > 0.01 ||
    s.bronzer > 0.01 ||
    s.shadow > 0.01 ||
    s.shimmer > 0.01 ||
    s.liner > 0.01 ||
    s.mascara > 0.01 ||
    s.brow > 0.01 ||
    s.concealer > 0.01 ||
    s.smooth > 0.01 ||
    s.glow > 0.01 ||
    s.contour > 0.01 ||
    s.noseContour > 0.01 ||
    s.freckles > 0.01
  );
}

export interface MakeupSuggestionsProps {
  /** Show the editorial hero banner above the studio (default: true). */
  showHero?: boolean;
  /** Optional brand name shown in top-left lockup (default: "Look Checker"). */
  brandName?: string;
  /** Base URL prefix for local image assets (default: ""). */
  assetBasePath?: string;
  /** Reuse the already-scanned Beauty Studio photo and preview controls. */
  embedded?: {
    canvas: HTMLCanvasElement;
    points: Pt[];
    analysis: FaceAnalysis;
    settings: MakeupSettings;
    onSettingsChange: (settings: MakeupSettings) => void;
    initialControlTab?: "plan" | "looks" | "custom";
  };
}

export default function MakeupSuggestions({
  showHero = true,
  brandName = "Look Checker",
  assetBasePath = "",
  embedded,
}: MakeupSuggestionsProps) {
  const prefix = assetBasePath.replace(/\/$/, "");
  const [baseCanvas, setBaseCanvas] = useState<HTMLCanvasElement | null>(embedded?.canvas ?? null);
  const [pts, setPts] = useState<Pt[] | null>(embedded?.points ?? null);
  const [analysis, setAnalysis] = useState<FaceAnalysis | null>(embedded?.analysis ?? null);
  const [localSettings, setLocalSettings] = useState<MakeupSettings>(embedded?.settings ?? ZERO_SETTINGS);
  const settings = embedded?.settings ?? localSettings;
  const updateSettings = useCallback((next: MakeupSettings) => {
    if (embedded) embedded.onSettingsChange(next);
    else setLocalSettings(next);
  }, [embedded]);
  const [activeLook, setActiveLook] = useState<string>(() =>
    embedded && hasMakeupOn(embedded.settings) ? "custom" : "none",
  );
  const [occasion, setOccasion] = useState<OccasionMode>("everyday");
  const [status, setStatus] = useState<StudioStatus>(() =>
    embedded ? (hasMakeupOn(embedded.settings) ? "applied" : "analyzed") : "idle",
  );
  const [showGuide, setShowGuide] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [looks, setLooks] = useState<SavedLook[]>([]);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const jobRef = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          throw new Error("Saved looks have an invalid format.");
        }
        // This effect hydrates browser-only storage after the initial render.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLooks(
          parsed.flatMap((entry): SavedLook[] => {
            if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
              return [];
            }
            const item = entry as Record<string, unknown>;
            const settings = sanitizeSettings(item.settings);
            if (
              typeof item.id !== "number" ||
              !Number.isFinite(item.id) ||
              typeof item.name !== "string" ||
              (item.presetId !== null && typeof item.presetId !== "string") ||
              (item.tone !== null && typeof item.tone !== "string") ||
              (item.undertone !== null && typeof item.undertone !== "string") ||
              typeof item.createdAt !== "string" ||
              !settings
            ) {
              return [];
            }
            return [{
              id: item.id,
              name: item.name,
              presetId: item.presetId,
              settings,
              tone: item.tone,
              undertone: item.undertone,
              createdAt: item.createdAt,
            }];
          }),
        );
      }
    } catch (error) {
      console.error("Could not load saved makeup looks:", error);
      showToast("Saved looks couldn't be loaded in this browser.");
    }
  }, [showToast]);

  const processCanvas = useCallback(
    async (canvas: HTMLCanvasElement) => {
      const job = ++jobRef.current;
      setBaseCanvas(canvas);
      setPts(null);
      setAnalysis(null);
      setStatus("analyzing");
      setShowGuide(false);
      setErrorMsg(null);
      setActiveLook("none");
      updateSettings(ZERO_SETTINGS);
      try {
        const { face } = await loadModels();
        const landmarks = face.detect(canvas).faceLandmarks?.[0];
        const p = landmarks && landmarks.length >= 468
          ? landmarks.map((point) => ({
              x: point.x * canvas.width,
              y: point.y * canvas.height,
            }))
          : null;
        if (job !== jobRef.current) return;
        if (!p) {
          setStatus("no-face");
          return;
        }
        const a = analyzeFace(canvas, p);
        if (job !== jobRef.current) return;
        setPts(p);
        setAnalysis(a);
        updateSettings({
          ...ZERO_SETTINGS,
          lipColor: a.palette.lips[0].hex,
          lipLinerColor: a.palette.lipLiners[0].hex,
          blushColor: a.palette.blushes[0].hex,
          bronzerColor: a.palette.bronzers[0].hex,
          shadowColor: a.palette.shadows[0].hex,
          linerColor: a.palette.liners[0].hex,
          browColor: a.browHex,
        });
        setShowGuide(true);
        setStatus("analyzed");
        showToast(
          "✦ Face analyzed — review your 10 suggestions, then click Apply Recommended Makeup",
        );

      } catch (caught) {
        if (job !== jobRef.current) return;
        setStatus("error");
        setErrorMsg(
          caught instanceof Error
            ? caught.message
            : "Face analysis failed. Please try another photo.",
        );
      }
    },
    [showToast, updateSettings],
  );

  const loadFromSrc = useCallback(
    (src: string) => {
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(
          1,
          MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight),
        );
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * scale));
        c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const g = c.getContext("2d");
        if (!g) {
          showToast("Couldn't prepare that image — try another.");
          return;
        }
        g.drawImage(img, 0, 0, c.width, c.height);
        void processCanvas(c);
      };
      img.onerror = () => showToast("Couldn't load that image — try another.");
      img.src = src;
    },
    [processCanvas, showToast],
  );

  const onFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) {
        showToast("Please choose an image file.");
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        showToast("That photo is too large (max 15 MB).");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          loadFromSrc(reader.result);
        } else {
          showToast("Couldn't read that image — try another.");
        }
      };
      reader.onerror = () => showToast("Couldn't read that file.");
      reader.readAsDataURL(file);
    },
    [loadFromSrc, showToast],
  );

  const onRetry = useCallback(() => {
    if (baseCanvas) void processCanvas(baseCanvas);
  }, [baseCanvas, processCanvas]);

  const rendered = useMemo(
    () =>
      !embedded && baseCanvas
        ? renderMakeup(
            baseCanvas,
            pts,
            settings,
            analysis?.tone.hex ?? "#D9A98C",
            analysis?.faceShape ?? "oval",
            analysis?.eyeShape ?? "almond",
            analysis?.noseShape ?? "balanced",
          )
        : null,
    [baseCanvas, pts, settings, analysis, embedded],
  );

  const guideCanvas = useMemo(
    () =>
      !embedded && baseCanvas && pts && analysis
        ? renderFaceGuide(baseCanvas, pts, analysis)
        : null,
    [baseCanvas, pts, analysis, embedded],
  );

  const aiMatch = useMemo<LookPreset | null>(
    () =>
      analysis
        ? {
            id: "ai-match",
            name: "Recommended look",
            tagline: `${analysis.faceShape} face · ${analysis.eyeShapeLabel.toLowerCase()} · ${analysis.undertone} undertone`,
            settings: buildAiMatchSettings(analysis, occasion),
          }
        : null,
    [analysis, occasion],
  );

  const scrollToStudio = useCallback(() => {
    if (!embedded) document.getElementById("studio")?.scrollIntoView({ behavior: "smooth" });
  }, [embedded]);

  const applySettings = useCallback(
    (next: MakeupSettings, lookId: string) => {
      updateSettings(next);
      setActiveLook(lookId);
      setShowGuide(false);
      if (analysis) {
        setStatus(hasMakeupOn(next) ? "applied" : "analyzed");
      }
    },
    [analysis, updateSettings],
  );

  const applyLook = useCallback(
    (look: LookPreset) => {
      const adapted: MakeupSettings =
        analysis && look.id !== "ai-match"
          ? {
              ...look.settings,
              browColor: mixHex(analysis.browHex, look.settings.browColor, 0.25),
            }
          : { ...look.settings };
      applySettings(adapted, look.id);
      if (look.id === "ai-match") {
        showToast("✦ Tailored makeup preview applied");
      }
    },
    [analysis, applySettings, showToast],
  );

  const changeOccasion = useCallback(
    (mode: OccasionMode) => {
      setOccasion(mode);
      if (analysis && activeLook === "ai-match") {
        const next = buildAiMatchSettings(analysis, mode);
        applySettings(next, "ai-match");
        showToast(
          `✦ Switched recommended look to ${mode === "date" ? "Date night" : mode === "glam" ? "Evening glam" : "Everyday natural"}`,
        );
      }
    },
    [analysis, activeLook, applySettings, showToast],
  );

  const change = useCallback(
    (patch: Partial<MakeupSettings>) => {
      const next = { ...settings, ...patch };
      updateSettings(next);
      if (analysis) setStatus(hasMakeupOn(next) ? "applied" : "analyzed");
      setActiveLook("custom");
      setShowGuide(false);
    },
    [analysis, settings, updateSettings],
  );

  const applyFeature = useCallback(
    (suggestion: FeatureSuggestion) => {
      change(suggestion.patch);
      scrollToStudio();
      showToast(`✦ Applied ${suggestion.area.toLowerCase()} for your face`);
    },
    [change, scrollToStudio, showToast],
  );

  const applySuggestionSwatch = useCallback(
    (patch: Partial<MakeupSettings>, label: string) => {
      change(patch);
      scrollToStudio();
      showToast(`Trying ${label}`);
    },
    [change, scrollToStudio, showToast],
  );

  const removeMakeup = useCallback(() => {
    updateSettings({
      ...ZERO_SETTINGS,
      lipColor: settings.lipColor,
      lipLinerColor: settings.lipLinerColor,
      blushColor: settings.blushColor,
      bronzerColor: settings.bronzerColor,
      shadowColor: settings.shadowColor,
      linerColor: settings.linerColor,
      browColor: settings.browColor,
    });
    setActiveLook("none");
    if (analysis) setStatus("analyzed");
  }, [analysis, settings, updateSettings]);

  const onSwatch = useCallback(
    (
      kind: "lip" | "lipLiner" | "blush" | "bronzer" | "shadow" | "brow" | "liner",
      hex: string,
    ) => {
      const patch: Partial<MakeupSettings> =
        kind === "lip"
          ? { lipColor: hex, lip: Math.max(settings.lip, 0.56) }
          : kind === "lipLiner"
            ? { lipLinerColor: hex, lipLiner: Math.max(settings.lipLiner, 0.44) }
            : kind === "blush"
              ? { blushColor: hex, blush: Math.max(settings.blush, 0.42) }
              : kind === "bronzer"
                ? { bronzerColor: hex, bronzer: Math.max(settings.bronzer, 0.34) }
                : kind === "shadow"
                  ? { shadowColor: hex, shadow: Math.max(settings.shadow, 0.44) }
                  : kind === "brow"
                    ? { browColor: hex, brow: Math.max(settings.brow, 0.36) }
                    : { linerColor: hex, liner: Math.max(settings.liner, 0.42) };
      change(patch);
      scrollToStudio();
    },
    [settings, change, scrollToStudio],
  );

  const applyMatch = useCallback(() => {
    if (!aiMatch) return;
    applyLook(aiMatch);
    scrollToStudio();
  }, [aiMatch, applyLook, scrollToStudio]);

  const saveLook = useCallback(
    async (name: string) => {
      const created: SavedLook = {
        id: Date.now(),
        name,
        presetId: activeLook === "custom" || activeLook === "none" ? null : activeLook,
        settings,
        tone: analysis?.tone.category ?? null,
        undertone: analysis?.undertone ?? null,
        createdAt: new Date().toISOString(),
      };
      try {
        const next = [created, ...looks];
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        setLooks(next);
        showToast(`“${created.name}” saved to your collection ♥`);
        return true;
      } catch (error) {
        console.error("Could not save makeup look:", error);
        showToast("Couldn't save the look — please try again.");
        return false;
      }
    },
    [activeLook, settings, analysis, looks, showToast],
  );

  const loadLook = useCallback(
    (look: SavedLook) => {
      applySettings({ ...look.settings }, look.presetId ?? "custom");
      scrollToStudio();
      showToast(
        baseCanvas
          ? `Wearing “${look.name}”`
          : "Add a photo in the studio to see it on your face",
      );
    },
    [applySettings, baseCanvas, scrollToStudio, showToast],
  );

  const deleteLook = useCallback(
    async (id: number) => {
      setDeletingId(id);
      try {
        const next = looks.filter((look) => look.id !== id);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        setLooks(next);
        showToast("Look removed from your collection");
      } catch (error) {
        console.error("Could not delete saved makeup look:", error);
        showToast("Couldn't delete the look — please try again.");
      } finally {
        setDeletingId(null);
      }
    },
    [looks, showToast],
  );

  const isApplied = embedded ? hasMakeupOn(settings) : status === "applied";
  const currentLook = embedded && !isApplied ? "none" : activeLook;

  return (
    <div className={`makeup-suggestions-root font-sans text-[#1b1b1e] antialiased ${embedded ? "space-y-4" : "min-h-screen bg-[#FBFAF8]"}`}>
      {showHero && !embedded && (
        <section id="top" className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#0F766E]/10 blur-[90px]" />
          <div className="pointer-events-none absolute -left-32 top-72 h-72 w-72 rounded-full bg-[#0F766E]/[0.07] blur-[90px]" />

          <div className="relative mx-auto max-w-[1200px] px-4 sm:px-8">
            <div className="flex items-center justify-between pt-8">
              <a href="#top" className="flex items-baseline" aria-label={`${brandName} home`}>
                <span className="font-heading text-[22px] italic text-[#0F766E]">{brandName}</span>
                <span className="ml-[1px] text-[#0F766E]">.</span>
                <span className="ml-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#68666c]">
                  Makeup suggestions
                </span>
              </a>
            </div>

            <div className="grid items-center gap-12 pb-16 pt-12 lg:grid-cols-2 lg:pb-20">
              <div className="">
                <p className="section-kicker">Photo-based makeup guide</p>
                <h1 className="mt-4 font-heading text-[clamp(42px,6vw,72px)] font-medium leading-[1.05] tracking-[-0.02em] text-[#1b1b1e]">
                  Makeup ideas,{" "}
                  <em className="italic text-[#0F766E]">measured</em> from your own face.
                </h1>
                <p className="mt-5 max-w-md text-[16px] leading-[1.8] text-[#68666c]">
                  Upload a photo for on-device face, eye, brow, lip, and color
                  estimates. Explore tailored shade ideas and preview a look
                  locally, with practical tips for every feature.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="#studio"
                    className="group inline-flex h-11 items-center gap-2 rounded-full bg-[#0F766E] px-5 text-sm font-semibold text-white transition hover:bg-[#115E59] hover:shadow-sm"
                  >
                    Analyze my photo
                    <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                  </a>
                  <a
                    href="#suggestions"
                    className="inline-flex h-11 items-center rounded-full border border-[#E2E9E6] bg-white px-5 text-sm font-semibold text-[#1b1b1e] transition hover:border-[#cce4e0] hover:text-[#0F766E]"
                  >
                    See the suggestions
                  </a>
                </div>
                <div className="mt-8 flex flex-wrap gap-2">
                  {HERO_STATS.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E9E6] bg-white px-3 py-1.5 text-[11px] font-medium text-[#68666c]"
                    >
                      <Sparkle className="size-3 text-[#0F766E]" />
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="relative mx-auto w-full max-w-md ">
                <div className="relative rounded-2xl border border-[#E2E9E6] bg-[#EAF5F3] p-3 sm:p-4">
                  <div className="relative aspect-[3/4] overflow-hidden rounded-xl">
                    <NextImage
                      src={`${prefix}/images/makeup-suggestions/hero.jpeg`}
                      alt="Example editorial portrait with a soft makeup look"
                      width={600}
                      height={800}
                      sizes="(min-width: 1024px) 40vw, 90vw"
                      className="size-full object-cover"
                    />
                    <span className="absolute left-3 top-3 rounded-md bg-[#19181b]/75 px-2.5 py-1.5 text-[11px] font-medium text-white">
                      Example look
                    </span>
                  </div>
                </div>
                <div className="absolute -left-4 top-16 hidden  rounded-lg border border-[#E2E9E6] bg-white px-4 py-3 shadow-sm sm:block">
                  <p className="font-mono text-[10px] uppercase tracking-[0.13em] text-[#68666c]">Example undertone</p>
                  <p className="mt-1 flex items-center gap-2 text-[13px] font-semibold text-[#1b1b1e]">
                    <span className="size-3 rounded-full bg-gradient-to-br from-[#E9CDB4] to-[#C4623F]" />
                    Warm · illustrative
                  </p>
                </div>
                <div className="absolute -right-3 bottom-12 hidden  rounded-lg border border-[#E2E9E6] bg-white px-4 py-3 shadow-sm sm:block">
                  <p className="font-mono text-[10px] uppercase tracking-[0.13em] text-[#68666c]">Example lip shade</p>
                  <p className="mt-1 flex items-center gap-2 text-[13px] font-semibold text-[#1b1b1e]">
                    <span className="size-3 rounded-full" style={{ background: "#C4623F" }} />
                    Terracotta
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {embedded ? (
        <div className="space-y-4">
          <Controls
            key={embedded.initialControlTab ?? "plan"}
            settings={settings}
            activeLook={currentLook}
            isApplied={isApplied}
            occasion={occasion}
            studioMode
            initialTab={embedded.initialControlTab}
            onChangeOccasion={changeOccasion}
            aiMatch={aiMatch}
            analysis={analysis}
            onApplyLook={applyLook}
            onApplyAll={applyMatch}
            onApplyFeature={applyFeature}
            onPickSwatch={applySuggestionSwatch}
            onBareFace={removeMakeup}
            onChange={change}
            onRemove={removeMakeup}
            onSave={saveLook}
          />
          <SavedLooks
            looks={looks}
            onLoad={loadLook}
            onDelete={(id) => void deleteLook(id)}
            deletingId={deletingId}
          />
        </div>
      ) : (
      <>
      <section id="studio" className="mx-auto max-w-[1200px] scroll-mt-24 px-4 pb-14 pt-16 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-kicker">The tool</p>
            <h2 className="section-title mt-3">
              Analyze your face, then apply with{" "}
              <em className="italic text-[#0F766E]">precision</em>
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E9E6] bg-white px-3 py-1.5 text-[11px] font-medium text-[#68666c]">
              Photo stays in your browser
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E9E6] bg-white px-3 py-1.5 text-[11px] font-medium text-[#68666c]">
              No signup or payment
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E9E6] bg-white px-3 py-1.5 text-[11px] font-medium text-[#68666c]">
              10 suggestions explained below
            </span>
          </div>
        </div>
        <ol className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
          {STEPS.map((s, i) => {
            const active =
              (i === 0 && !baseCanvas) ||
              (i === 1 && status === "analyzing") ||
              (i === 2 && status === "analyzed") ||
              (i === 3 && status === "applied");
            return (
              <li
                key={s}
                className={`flex items-center gap-2.5 text-sm font-medium transition ${
                  active ? "text-[#1b1b1e]" : "text-[#68666c]"
                }`}
              >
                <span
                  className={`grid size-7 place-items-center rounded-md font-mono text-[11px] transition ${
                    active ? "bg-[#0F766E] text-white" : "bg-[#EAF5F3] text-[#0F766E]"
                  }`}
                >
                  {i + 1}
                </span>
                {s}
              </li>
            );
          })}
        </ol>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <Stage
            baseCanvas={baseCanvas}
            renderedCanvas={rendered}
            guideCanvas={guideCanvas}
            showGuide={showGuide}
            onToggleGuide={() => setShowGuide((v) => !v)}
            status={status}
            errorMsg={errorMsg}
            assetBasePath={prefix}
            onFile={onFile}
            onSample={loadFromSrc}
            onCamera={(c) => void processCanvas(c)}
            onRetry={onRetry}
          />
          <Controls
            key={analysis ? "analyzed" : "idle"}
            settings={settings}
            activeLook={activeLook}
            isApplied={isApplied}
            occasion={occasion}
            onChangeOccasion={changeOccasion}
            aiMatch={aiMatch}
            analysis={analysis}
            onApplyLook={applyLook}
            onApplyAll={applyMatch}
            onApplyFeature={applyFeature}
            onPickSwatch={applySuggestionSwatch}
            onBareFace={removeMakeup}
            onChange={change}
            onRemove={removeMakeup}
            onSave={saveLook}
          />
        </div>
      </section>

      <SuggestionArea
        analysis={analysis}
        isApplied={isApplied}
        activeLook={activeLook}
        occasion={occasion}
        onChangeOccasion={changeOccasion}
        onApplyAll={applyMatch}
        onApplyFeature={applyFeature}
        onPickSwatch={applySuggestionSwatch}
        onBareFace={removeMakeup}
      />

      <AnalysisReport
        analysis={analysis}
        onSwatch={onSwatch}
        onApplyMatch={applyMatch}
      />

      <SavedLooks
        looks={looks}
        onLoad={loadLook}
        onDelete={(id) => void deleteLook(id)}
        deletingId={deletingId}
      />

      <Tips analysis={analysis} />
      </>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2  whitespace-nowrap rounded-full bg-[#1b1b1e] px-5 py-2.5 text-sm font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}