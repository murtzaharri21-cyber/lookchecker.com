"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Mars, Scissors, Sparkles, Venus } from "lucide-react";
import {
  BEARD_COLORS,
  FRAME_COLORS,
  HAIR_COLORS,
  LENS_TINTS,
  type FaceAnalysis,
  type FaceShape,
  type Look,
  type Profile,
  type Style,
  styles,
} from "@/lib/hairstyle-engine/styles";
import { GlassesThumb } from "@/components/hairstyle-studio-ui";
import { useBeautyStudioUi } from "@/components/beauty-studio-text";
import { cn } from "../utils/cn";
import { Section, Slider, Toggle } from "./ui";

export type GroomingFeature = "hair" | "beard" | "glasses";
export type GroomingAdjust = { size: number; x: number; y: number };
type ColorChoice = { id: string; name: string; rgb: [number, number, number] | null };

type Props = {
  feature: GroomingFeature;
  profile: Profile;
  onProfileChange: (profile: Profile) => void;
  look: Look;
  analysis: FaceAnalysis;
  originalSrc: string;
  scanning: boolean;
  manualScan: boolean;
  error: string | null;
  removeHair: boolean;
  removeBeard: boolean;
  onRemovalChange: (layer: "hair" | "beard", enabled: boolean) => void;
  adjust: GroomingAdjust;
  onAdjustChange: (adjust: GroomingAdjust) => void;
  onLookChange: (field: keyof Look, value: string) => void;
  onPickStyle: (feature: GroomingFeature, id: string | null) => void;
};

function colorValue(color: ColorChoice) {
  if (color.rgb) return `rgb(${color.rgb.join(",")})`;
  return "linear-gradient(135deg,#4b5563 0%,#d1d5db 50%,#4b5563 100%)";
}

function PaletteSwatches({
  label,
  items,
  value,
  recommended,
  onPick,
}: {
  label: string;
  items: ColorChoice[];
  value: string;
  recommended?: string[];
  onPick: (id: string) => void;
}) {
  const t = useBeautyStudioUi();
  return (
    <Section title={t(label)}>
      <div className="flex flex-wrap gap-x-3 gap-y-2">
        {items.map((item) => {
          const isRecommended = recommended?.includes(item.id) ?? false;
          return (
            <button
              key={item.id}
              type="button"
              title={`${t(item.name)}${isRecommended ? ` · ${t("suggested for you")}` : ""}`}
              aria-label={`${t("Choose")} ${t(label).toLowerCase()}: ${t(item.name)}`}
              aria-pressed={value === item.id}
              onClick={() => onPick(item.id)}
              className="flex min-w-10 flex-col items-center gap-1 text-[9px] text-stone-400"
            >
              <span
                className={cn(
                  "relative grid h-8 w-8 place-items-center rounded-full border border-white/15 shadow-inner",
                  value === item.id && "ring-2 ring-[#f3c3a3] ring-offset-2 ring-offset-stone-900",
                  isRecommended && "after:absolute after:-right-0.5 after:-top-0.5 after:h-2 after:w-2 after:rounded-full after:bg-emerald-300",
                )}
                style={{ background: colorValue(item) }}
              >
                {!item.rgb && <span className="text-[9px] font-bold text-white">A</span>}
              </span>
              <span className="max-w-12 text-center leading-tight">{t(item.name)}</span>
            </button>
          );
        })}
      </div>
    </Section>
  );
}

function StyleCard({
  style,
  active,
  recommended,
  look,
  onClick,
}: {
  style: Style;
  active: boolean;
  recommended: boolean;
  look: Look;
  onClick: () => void;
}) {
  const t = useBeautyStudioUi();
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${t("Apply")} ${t(style.name)}`}
      onClick={onClick}
      className={cn(
        "group relative min-w-0 overflow-hidden rounded-2xl border text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3c3a3]",
        active ? "border-[#f3c3a3] ring-2 ring-[#f3c3a3]/40" : "border-white/10 hover:border-white/30",
      )}
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-stone-800">
        {style.category === "glasses" ? (
          <div className="flex h-full items-center justify-center bg-stone-100 px-3">
            <GlassesThumb id={style.id} colorId={look.frameColor} lensId={look.lens} className="h-auto w-full max-w-[150px]" />
          </div>
        ) : style.thumb ? (
          <Image
            src={`/images/thumbs/${style.thumb}.jpg`}
            alt={`${style.name} reference`}
            fill
            unoptimized
            sizes="(min-width: 1024px) 190px, 45vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-[#f3c3a3]">
            {style.category === "hair" ? <Scissors size={30} /> : <Sparkles size={30} />}
            <span className="text-[9px] font-semibold uppercase tracking-wide">{t("Natural look")}</span>
          </div>
        )}
      </div>
      <div className="grooming-card-caption absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3 pb-3 pt-10">
        <div className="grooming-card-title break-words text-[13px] font-semibold leading-tight">{t(style.name)}</div>
        <div className={cn("grooming-card-description mt-1 text-[10px]", style.bestFor.length ? "text-stone-300" : "text-stone-400")}>
          {style.bestFor.length ? `${t("For")} ${style.bestFor.map(t).join(", ")} ${t("faces")}` : t(style.note)}
        </div>
      </div>
      {recommended && (
        <span className="absolute left-2 top-2 rounded-full bg-gradient-to-r from-[#f8d6bd] to-[#e48b9b] px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-stone-900">
          {t("Best match")}
        </span>
      )}
      {active && <span className="absolute right-2 top-2 rounded-full bg-stone-950/85 px-2 py-1 text-[9px] font-semibold text-white">{t("Selected")}</span>}
    </button>
  );
}

export function GroomingPanel({
  feature,
  profile,
  onProfileChange,
  look,
  analysis,
  originalSrc,
  scanning,
  manualScan,
  error,
  removeHair,
  removeBeard,
  onRemovalChange,
  adjust,
  onAdjustChange,
  onLookChange,
  onPickStyle,
}: Props) {
  const t = useBeautyStudioUi();
  const [recommendedOnly, setRecommendedOnly] = useState(false);
  const recommendationProfile = feature === "beard" ? "men" : profile;
  const recommendedId = analysis.recommended[recommendationProfile][feature];
  const list = useMemo(() => {
    const available = styles.filter((style) => {
      if (style.category !== feature) return false;
      if (feature === "beard") return style.group === "men" || style.group === "all";
      return style.group === "all" || style.group === profile;
    });
    const matches = available.filter((style) => !recommendedOnly || style.bestFor.includes(analysis.shape));
    return matches.sort((a, b) => {
      const score = (style: Style) => (style.id === recommendedId ? 2 : 0) + (style.bestFor.includes(analysis.shape) ? 1 : 0);
      return score(b) - score(a);
    });
  }, [analysis.shape, feature, profile, recommendedId, recommendedOnly]);

  const title = t(feature === "hair" ? "Hairstyles" : feature === "beard" ? "Beard & moustache" : "Glasses");
  const selectedStyle = look[feature];
  const originalLabel = t(feature === "hair" ? "My original hair" : feature === "beard" ? "No beard" : "No glasses");
  const originalRecommendation = analysis.recommended[recommendationProfile][feature] === "none";

  return (
    <div className="space-y-4">
      {feature !== "beard" && (
        <Section title={t("Style collection")}>
          <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.03] p-1" role="group" aria-label={t("Style collection")}>
            {(["women", "men"] as const).map((category) => {
              const isSelected = profile === category;
              const Icon = category === "women" ? Venus : Mars;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onProfileChange(category)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-semibold transition",
                    isSelected ? "bg-gradient-to-r from-[#f3c3a3] to-[#e48b9b] text-stone-950 shadow-sm" : "text-stone-400 hover:text-white",
                  )}
                >
                  <Icon size={15} aria-hidden="true" />
                  {t(category === "women" ? "Women" : "Men")}
                </button>
              );
            })}
          </div>
        </Section>
      )}

      <Section title={title} right={<span className="text-[11px] text-stone-500">{list.length} {t("styles")}</span>}>
        {scanning && <p className="mb-3 text-xs text-stone-400" role="status">{t("Mapping your face and hair locally…")}</p>}
        {manualScan && <p className="mb-3 rounded-lg border border-amber-300/20 bg-amber-300/5 p-2 text-xs text-amber-100" role="status">{t("Face landmarks were limited, so the preview uses an estimated placement.")}</p>}
        {error && <p className="mb-3 rounded-lg border border-rose-300/20 bg-rose-300/5 p-2 text-xs text-rose-100" role="alert">{error}</p>}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="text-[11px] font-medium uppercase tracking-wide text-stone-500">{t("Face shape")} · {t(analysis.shape)}</div>
          <button
            type="button"
            aria-pressed={recommendedOnly}
            onClick={() => setRecommendedOnly((current) => !current)}
            className={cn(
              "rounded-full border px-2.5 py-1.5 text-[10px] font-medium transition",
              recommendedOnly ? "border-[#f3c3a3]/60 bg-[#f3c3a3]/10 text-[#f3c3a3]" : "border-white/10 text-stone-400 hover:border-white/25 hover:text-white",
            )}
          >
            {t(recommendedOnly ? "Best matches" : "Best for my face")}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            aria-pressed={selectedStyle === "none"}
            aria-label={`${t("Apply")} ${originalLabel.toLowerCase()}`}
            onClick={() => onPickStyle(feature, null)}
            className={cn(
              "group relative min-w-0 overflow-hidden rounded-2xl border text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3c3a3]",
              selectedStyle === "none" ? "border-[#f3c3a3] ring-2 ring-[#f3c3a3]/40" : "border-white/10 hover:border-white/30",
            )}
          >
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-stone-800">
              <Image src={originalSrc} alt={t("Your original photo")} fill unoptimized sizes="(min-width: 1024px) 190px, 45vw" className="object-cover" />
            </div>
            <div className="grooming-card-caption absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3 pb-3 pt-10">
              <div className="grooming-card-title break-words text-[13px] font-semibold leading-tight">{originalLabel}</div>
              <div className="grooming-card-description mt-1 text-[10px] text-stone-300">{t("Keep your current look")}</div>
            </div>
            {originalRecommendation && <span className="absolute left-2 top-2 rounded-full bg-gradient-to-r from-[#f8d6bd] to-[#e48b9b] px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-stone-900">{t("Best match")}</span>}
          </button>
          {list.map((style) => (
            <StyleCard
              key={style.id}
              style={style}
              look={look}
              active={selectedStyle === style.id}
              recommended={recommendedId === style.id}
              onClick={() => onPickStyle(feature, style.id)}
            />
          ))}
        </div>
        {list.length === 0 && <p className="mt-3 text-center text-xs text-stone-500">{t("No styles match this face-shape filter. Turn it off to see the full collection.")}</p>}
      </Section>

      {feature === "hair" && (
        <>
          <PaletteSwatches label="Hair colour" items={HAIR_COLORS} value={look.hairColor} recommended={analysis.palette?.hairColors} onPick={(value) => onLookChange("hairColor", value)} />
          <Section title={t("Hair fit")}>
            <Toggle checked={removeHair} onChange={(value) => onRemovalChange("hair", value)} label={t("Remove current hair before applying")} />
            <div className="mt-4 space-y-4">
              <Slider label={t("Size")} min={0.6} max={1.6} value={adjust.size} onChange={(value) => onAdjustChange({ ...adjust, size: value })} format={(value) => `${Math.round(value * 100)}%`} />
              <Slider label={t("Left / right")} min={-0.5} max={0.5} value={adjust.x} onChange={(value) => onAdjustChange({ ...adjust, x: value })} format={(value) => `${Math.round(value * 100)}%`} />
              <Slider label={t("Up / down")} min={-0.5} max={0.5} value={adjust.y} onChange={(value) => onAdjustChange({ ...adjust, y: value })} format={(value) => `${Math.round(value * 100)}%`} />
            </div>
          </Section>
        </>
      )}

      {feature === "beard" && (
        <>
          <PaletteSwatches label="Beard colour" items={BEARD_COLORS} value={look.beardColor} recommended={analysis.palette?.hairColors} onPick={(value) => onLookChange("beardColor", value)} />
          <Section title={t("Beard fit")}>
            <Toggle checked={removeBeard} onChange={(value) => onRemovalChange("beard", value)} label={t("Clear current stubble first")} />
            <div className="mt-4 space-y-4">
              <Slider label="Size" min={0.6} max={1.6} value={adjust.size} onChange={(value) => onAdjustChange({ ...adjust, size: value })} format={(value) => `${Math.round(value * 100)}%`} />
              <Slider label="Left / right" min={-0.5} max={0.5} value={adjust.x} onChange={(value) => onAdjustChange({ ...adjust, x: value })} format={(value) => `${Math.round(value * 100)}%`} />
              <Slider label="Up / down" min={-0.5} max={0.5} value={adjust.y} onChange={(value) => onAdjustChange({ ...adjust, y: value })} format={(value) => `${Math.round(value * 100)}%`} />
            </div>
          </Section>
        </>
      )}

      {feature === "glasses" && (
        <>
          <PaletteSwatches label="Frame colour" items={FRAME_COLORS} value={look.frameColor} recommended={analysis.palette?.frameColors} onPick={(value) => onLookChange("frameColor", value)} />
          <PaletteSwatches label="Lens tint" items={LENS_TINTS} value={look.lens} onPick={(value) => onLookChange("lens", value)} />
          <Section title={t("Frame fit")}>
            <div className="space-y-4">
              <Slider label="Size" min={0.6} max={1.6} value={adjust.size} onChange={(value) => onAdjustChange({ ...adjust, size: value })} format={(value) => `${Math.round(value * 100)}%`} />
              <Slider label="Left / right" min={-0.5} max={0.5} value={adjust.x} onChange={(value) => onAdjustChange({ ...adjust, x: value })} format={(value) => `${Math.round(value * 100)}%`} />
              <Slider label="Up / down" min={-0.5} max={0.5} value={adjust.y} onChange={(value) => onAdjustChange({ ...adjust, y: value })} format={(value) => `${Math.round(value * 100)}%`} />
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
