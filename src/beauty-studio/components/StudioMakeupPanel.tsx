"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import MakeupSuggestions from "@/components/makeup-suggestions/components/MakeupSuggestions";
import { analyzeFace } from "@/components/makeup-suggestions/lib/face";
import { useBeautyStudioUi } from "@/components/beauty-studio-text";
import { ZERO_SETTINGS } from "@/components/makeup-suggestions/lib/looks";
import type { FaceAnalysis, MakeupSettings } from "@/components/makeup-suggestions/lib/types";
import type { StudioState } from "../lib/compose";
import type { MakeupState } from "../lib/makeup";
import type { FaceData } from "../lib/vision";

type Upd = (p: Partial<StudioState>) => void;

function toSuggestionSettings(makeup: MakeupState): MakeupSettings {
  return {
    ...ZERO_SETTINGS,
    lipColor: makeup.lipColor,
    lip: makeup.lip,
    gloss: makeup.lipFinish === "gloss" ? 0.75 : makeup.lipFinish === "satin" ? 0.35 : 0,
    blushColor: makeup.blushColor,
    blush: makeup.blush,
    shadowColor: makeup.shadowColor,
    shadow: makeup.shadow,
    linerColor: makeup.linerColor,
    liner: makeup.liner,
    mascara: makeup.lashes,
    browColor: makeup.browColor,
    brow: makeup.brow,
    smooth: makeup.foundation,
    glow: makeup.highlight,
    contour: makeup.contour,
  };
}

function toStudioMakeup(settings: MakeupSettings, current: MakeupState, analysis: FaceAnalysis): MakeupState {
  return {
    ...current,
    foundation: settings.smooth,
    foundationTint:
      current.foundation === 0 && settings.smooth > 0
        ? analysis.tone.hex
        : current.foundationTint,
    lipColor: settings.lipColor,
    lip: settings.lip,
    lipFinish:
      settings.gloss > 0.6
        ? "gloss"
        : settings.gloss > 0.12
          ? "satin"
          : "matte",
    blushColor: settings.blushColor,
    blush: settings.blush,
    shadowColor: settings.shadowColor,
    shadow: settings.shadow,
    linerColor: settings.linerColor,
    liner: settings.liner,
    lashes: settings.mascara,
    browColor: settings.browColor,
    brow: settings.brow,
    highlight: settings.glow,
    contour: settings.contour,
  };
}

export function StudioMakeupPanel({
  st,
  upd,
  src,
  face,
  initialControlTab,
}: {
  st: StudioState;
  upd: Upd;
  src: HTMLCanvasElement;
  face: FaceData;
  initialControlTab: "plan" | "looks" | "custom";
}) {
  const t = useBeautyStudioUi();
  const [result, setResult] = useState<{
    src: HTMLCanvasElement;
    face: FaceData;
    analysis?: FaceAnalysis;
    error?: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      try {
        const analysis = analyzeFace(src, face.lm);
        if (!cancelled) setResult({ src, face, analysis });
      } catch (error) {
        console.error("makeup suggestions analysis failed", error);
        if (!cancelled) {
          setResult({
            src,
            face,
            error: "Face-based makeup suggestions could not be calculated. Try a clear, evenly lit photo.",
          });
        }
      }
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [src, face]);

  const currentResult = result?.src === src && result.face === face ? result : null;
  const analysis = currentResult?.analysis;
  const settings = useMemo(() => toSuggestionSettings(st.makeup), [st.makeup]);
  const onSettingsChange = useCallback(
    (next: MakeupSettings) => {
      if (!analysis) return;
      upd({ makeup: toStudioMakeup(next, st.makeup, analysis) });
    },
    [analysis, st.makeup, upd],
  );
  const embedded = useMemo(
    () =>
      analysis
        ? {
            canvas: src,
            points: face.lm.map(({ x, y }) => ({ x, y })),
            analysis,
            settings,
            onSettingsChange,
            initialControlTab,
          }
        : undefined,
    [analysis, face.lm, initialControlTab, onSettingsChange, settings, src],
  );

  if (currentResult?.error) {
    return (
      <div role="alert" className="rounded-2xl border border-rose-300/20 bg-rose-500/10 p-4 text-[12px] leading-relaxed text-rose-200">
        {t(currentResult.error)}
      </div>
    );
  }

  if (!embedded) {
    return (
      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-5 text-center text-[12px] text-stone-400">
        {t("Preparing your face-based makeup suggestions…")}
      </div>
    );
  }

  return <MakeupSuggestions showHero={false} embedded={embedded} />;
}
