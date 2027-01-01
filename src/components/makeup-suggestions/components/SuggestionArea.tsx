"use client";

import type { FaceAnalysis, FeatureSuggestion, MakeupSettings, OccasionMode } from "../lib/types";
import { useBeautyStudioUi } from "@/components/beauty-studio-text";
import { ArrowRight, Check, Sparkle, Wand } from "./icons";

interface Props {
  analysis: FaceAnalysis | null;
  isApplied: boolean;
  activeLook: string;
  occasion: OccasionMode;
  studioMode?: boolean;
  onChangeOccasion: (mode: OccasionMode) => void;
  onApplyAll: () => void;
  onApplyFeature: (suggestion: FeatureSuggestion) => void;
  onPickSwatch: (patch: Partial<MakeupSettings>, label: string) => void;
  onBareFace: () => void;
}

const OCCASIONS: Array<{ id: OccasionMode; label: string }> = [
  { id: "everyday", label: "Everyday natural" },
  { id: "date", label: "Date night" },
  { id: "glam", label: "Evening glam" },
];

export default function SuggestionArea({
  analysis,
  isApplied,
  activeLook,
  occasion,
  studioMode = false,
  onChangeOccasion,
  onApplyAll,
  onApplyFeature,
  onPickSwatch,
  onBareFace,
}: Props) {
  const t = useBeautyStudioUi();
  if (!analysis) {
    return (
      <section id="suggestions" className="mx-auto max-w-[1200px] scroll-mt-24 px-4 pb-12 sm:px-8">
        <div className="rounded-2xl border border-[#E2E9E6] bg-white p-6 text-center md:p-10">
          <p className="section-kicker inline-flex items-center gap-1.5">
            <Sparkle className="size-3.5" /> {t("Personalized makeup suggestions")}
          </p>
          <p className="mt-3 font-heading text-[26px] text-[#1b1b1e] md:text-3xl">
            {t("Step 1: Analyze your face — Step 2: See what suits you & why")}
          </p>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#68666c]">
            {t("Upload a selfie or pick a sample model above. On-device landmark and color estimates describe your visible features, then provide 10 feature-specific makeup ideas, shade swatches, and a local preview to explore.")}
          </p>
        </div>
      </section>
    );
  }

  const featureTraits = [
    { label: "Face shape", value: capitalize(analysis.faceShape) },
    { label: "Eye shape", value: analysis.eyeShapeLabel },
    { label: "Eye spacing", value: analysis.eyeSpacingLabel.replace(" spacing", "") },
    { label: "Eyebrows", value: analysis.browShapeLabel, dot: analysis.browHex },
    { label: "Nose bridge", value: analysis.noseShapeLabel },
    { label: "Under-eyes", value: analysis.underEyeLabel },
    { label: "Lips", value: analysis.lipShapeLabel },
    {
      label: "Complexion",
      value: `${analysis.tone.category} · ${analysis.undertoneLabel}`,
      dot: analysis.tone.hex,
    },
  ];

  const swatchPatch = (s: FeatureSuggestion, hex: string): Partial<MakeupSettings> => {
    if (s.id === "eyes") return { shadowColor: hex, shadow: Math.max(s.patch.shadow ?? 0.45, 0.45), shimmer: s.patch.shimmer ?? 0.4 };
    if (s.id === "liner") return { linerColor: hex, liner: Math.max(s.patch.liner ?? 0.44, 0.4), mascara: s.patch.mascara ?? 0.55 };
    if (s.id === "brows") return { browColor: hex, brow: Math.max(s.patch.brow ?? 0.4, 0.38) };
    if (s.id === "cheeks") return { blushColor: hex, blush: Math.max(s.patch.blush ?? 0.42, 0.42) };
    if (s.id === "bronzer") return { bronzerColor: hex, bronzer: Math.max(s.patch.bronzer ?? 0.34, 0.32) };
    if (s.id === "lips") return { lipColor: hex, lip: Math.max(s.patch.lip ?? 0.6, 0.58), lipLinerColor: s.patch.lipLinerColor, lipLiner: s.patch.lipLiner ?? 0.4, gloss: s.patch.gloss ?? 0.4 };
    return s.patch;
  };
  const isStudioSupported = (id: FeatureSuggestion["id"]) =>
    ["eyes", "liner", "brows", "cheeks", "contour", "lips", "skin"].includes(id);

  return (
    <section
      id="suggestions"
      className={studioMode ? "space-y-4" : "mx-auto max-w-[1200px] scroll-mt-24 px-4 pb-16 pt-4 sm:px-8"}
    >
      {/* Master Summary & Action Banner */}
      <div className={`rounded-2xl border border-[#E2E9E6] bg-[#F0F8F7] ${studioMode ? "p-4" : "p-6 md:p-8"}`}>
        <div className={`flex min-w-0 flex-col gap-6 ${studioMode ? "" : "justify-between lg:flex-row lg:items-center"}`}>
          <div className={studioMode ? "min-w-0" : "max-w-2xl"}>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E9E6] bg-white px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-[#0F766E]">
              <Sparkle className="size-3" /> {t("Step 2 · Personalized makeup plan")}
            </p>
            <h3 className={`mt-4 font-heading tracking-[-0.01em] text-[#1b1b1e] ${studioMode ? "text-2xl" : "text-[28px] md:text-4xl"}`}>
              {t("What makeup you should do &")}{" "}
              <em className="italic text-[#0F766E]">{t("why")}</em>
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#68666c]">
              {t(analysis.summary)} {t("Every suggestion below is calculated from your real facial proportions — try one zone at a time or apply the full tailored look for your occasion.")}
            </p>
            {studioMode && (
              <p className="mt-2 text-xs leading-relaxed text-[#68666c]">
                {t("Apply actions use the makeup controls available in Beauty Studio; unsupported effects remain advice only.")}
              </p>
            )}
          </div>

          <div className={studioMode ? "flex w-full min-w-0 flex-col items-stretch gap-3" : "flex shrink-0 flex-col items-start gap-3 lg:items-end"}>
            <div className={`flex max-w-full flex-wrap rounded-full border border-[#E2E9E6] bg-white p-1 ${studioMode ? "w-full" : "inline-flex"}`}>
              {OCCASIONS.map((o) => (
                <button
                  key={o.id}
                  onClick={() => onChangeOccasion(o.id)}
                  className={`rounded-full py-1.5 text-xs font-semibold transition ${
                    studioMode ? "min-w-0 flex-1 whitespace-normal break-words px-2 text-center leading-tight" : "px-3.5"
                  } ${
                    occasion === o.id
                      ? "bg-[#0F766E] text-white"
                      : "text-[#68666c] hover:text-[#1b1b1e]"
                  }`}
                >
                  {t(o.label)}
                </button>
              ))}
            </div>
            <div className={`flex min-w-0 flex-wrap items-center gap-3 ${studioMode ? "w-full flex-col" : ""}`}>
              <button
                onClick={onApplyAll}
                className={`group inline-flex min-w-0 items-center justify-center gap-2 rounded-full bg-[#0F766E] text-sm font-semibold text-white transition hover:bg-[#115E59] ${
                  studioMode ? "min-h-11 w-full whitespace-normal px-3 py-2 text-center leading-tight" : "h-11 px-6"
                }`}
              >
                <Wand className="size-4 shrink-0" />
                {isApplied && activeLook === "ai-match"
                  ? t("Re-apply recommended makeup")
                  : t("Apply recommended makeup")}
                <ArrowRight className="size-4 shrink-0 transition group-hover:translate-x-0.5" />
              </button>
              {isApplied && (
                <button
                  onClick={onBareFace}
                  className={`inline-flex items-center justify-center rounded-full border border-[#E2E9E6] bg-white text-sm font-semibold text-[#1b1b1e] transition hover:border-[#cce4e0] hover:text-[#0F766E] ${
                    studioMode ? "min-h-11 w-full px-3 py-2 text-center" : "h-11 px-5"
                  }`}
                >
                  {t("See bare face")}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Detected Feature Chips */}
        <div className={`mt-6 grid gap-2.5 ${studioMode ? "grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
          {featureTraits.map((trait) => (
            <div key={trait.label} className="rounded-xl border border-[#E2E9E6] bg-white px-3.5 py-2.5">
              <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#68666c]/80">
                {t(trait.label)}
              </p>
              <p className="mt-1 flex items-center gap-2 text-xs font-semibold text-[#1b1b1e]">
                {trait.dot && (
                  <span
                    className="size-3 shrink-0 rounded-full border border-white shadow-sm"
                    style={{ background: trait.dot }}
                  />
                )}
                <span className="truncate">{t(trait.value)}</span>
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 10 Feature-by-Feature Suggestion Cards */}
      <div className={`mt-5 grid gap-4 ${studioMode ? "grid-cols-1" : "md:grid-cols-2"}`}>
        {analysis.suggestions.map((item) => (
          <article
            key={item.id}
            className={`flex flex-col rounded-xl border border-[#E2E9E6] bg-white transition-colors hover:border-[#cce4e0] ${studioMode ? "p-4" : "p-5"}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-heading text-xl text-[#1b1b1e]">{t(item.area)}</p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#0F766E]">
                  {t(item.detected)}
                </p>
              </div>
              {item.swatches.length > 0 && (
                <div className="flex shrink-0 items-center gap-1.5">
                  {item.swatches.map((sw) => isStudioSupported(item.id) || !studioMode ? (
                    <button
                      key={sw.name + sw.hex}
                      title={`${t("Try")} ${t(sw.name)}`}
                      onClick={() =>
                        onPickSwatch(swatchPatch(item, sw.hex), `${item.area}: ${sw.name}`)
                      }
                      className="size-6 rounded-full border-2 border-white shadow-sm transition hover:scale-110"
                      style={{ background: sw.hex }}
                      aria-label={`${t("Try")} ${t(sw.name)}`}
                    />
                  ) : (
                    <span
                      key={sw.name + sw.hex}
                      title={`${t(sw.name)} · ${t("advice only")}`}
                      className="size-6 rounded-full border-2 border-white/60 opacity-70"
                      style={{ background: sw.hex }}
                      aria-label={`${t(sw.name)}, ${t("advice only")}`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className={`mt-4 ${studioMode ? "space-y-2" : "space-y-3"} text-xs leading-relaxed`}>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#1b1b1e]">
                  {t("What to do")}
                </p>
                <p className="mt-1 text-[#68666c]">{t(item.whatToDo)}</p>
              </div>

              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#1b1b1e]">
                  {t("Why it suits your face")}
                </p>
                <p className="mt-1 text-[#68666c]">{t(item.why)}</p>
              </div>

              <div className="rounded-lg bg-[#F8F7F5] px-3.5 py-2.5">
                <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#0F766E]">
                  <Check className="size-3" /> {t("Good tip")}
                </p>
                <p className="mt-1 text-[#1b1b1e]/90">{t(item.tip)}</p>
              </div>
            </div>

            <div className="mt-auto pt-4">
              {studioMode && !isStudioSupported(item.id) ? (
                <p className="rounded-lg bg-[#F8F7F5] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#68666c]">
                  {t("Advice only — this effect has no matching Beauty Studio control yet.")}
                </p>
              ) : (
                <button
                  onClick={() => onApplyFeature(item)}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-[#0F766E]/30 bg-[#0F766E]/5 px-4 text-xs font-semibold text-[#0F766E] transition hover:border-[#0F766E] hover:bg-[#0F766E] hover:text-white"
                >
                  <Wand className="size-3.5" /> {t("Apply")} {t(item.area)}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}