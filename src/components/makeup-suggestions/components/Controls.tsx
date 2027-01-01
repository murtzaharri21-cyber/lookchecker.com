"use client";

import { useState } from "react";
import type {
  FaceAnalysis,
  FeatureSuggestion,
  LookPreset,
  MakeupSettings,
  OccasionMode,
  Swatch,
} from "../lib/types";
import { getPalette, PRESETS } from "../lib/looks";
import { useBeautyStudioUi } from "@/components/beauty-studio-text";
import SuggestionArea from "./SuggestionArea";
import styles from "./makeup-suggestions.module.css";
import { ArrowRight, Check, Grid, Heart, Sliders, Sparkle, Wand, XIcon } from "./icons";

interface ControlsProps {
  settings: MakeupSettings;
  activeLook: string;
  isApplied: boolean;
  occasion: OccasionMode;
  studioMode?: boolean;
  initialTab?: "plan" | "looks" | "suggestions" | "custom";
  onChangeOccasion: (mode: OccasionMode) => void;
  aiMatch: LookPreset | null;
  analysis: FaceAnalysis | null;
  onApplyLook: (look: LookPreset) => void;
  onApplyAll: () => void;
  onApplyFeature: (suggestion: FeatureSuggestion) => void;
  onPickSwatch: (patch: Partial<MakeupSettings>, label: string) => void;
  onBareFace: () => void;
  onChange: (patch: Partial<MakeupSettings>) => void;
  onRemove: () => void;
  onSave: (name: string) => Promise<boolean>;
}

const OCCASIONS: Array<{ id: OccasionMode; label: string }> = [
  { id: "everyday", label: "Everyday" },
  { id: "date", label: "Date night" },
  { id: "glam", label: "Glam" },
];

export default function Controls({
  settings,
  activeLook,
  isApplied,
  occasion,
  studioMode = false,
  initialTab = "plan",
  onChangeOccasion,
  aiMatch,
  analysis,
  onApplyLook,
  onApplyAll,
  onApplyFeature,
  onPickSwatch,
  onBareFace,
  onChange,
  onRemove,
  onSave,
}: ControlsProps) {
  const t = useBeautyStudioUi();
  const [tab, setTab] = useState<"plan" | "looks" | "suggestions" | "custom">(initialTab);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const palette = analysis?.palette ?? getPalette("neutral", 0.6);

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    const ok = await onSave(trimmed);
    setSaving(false);
    if (ok) setName("");
  };

  const TAB_BTN = (active: boolean) => {
    const size = studioMode
      ? "flex-col gap-0.5 px-0.5 text-[10px] leading-tight"
      : "items-center gap-1 text-xs";
    const state = studioMode
      ? active
        ? "studio-makeup-tab-active shadow-sm"
        : "studio-makeup-tab-inactive"
      : active
        ? "bg-white text-[#1b1b1e] shadow-sm"
        : "text-[#68666c] hover:text-[#1b1b1e]";
    return `inline-flex ${size} justify-center rounded-md py-2 font-semibold transition ${state}`;
  };

  return (
    <div className={`flex h-fit flex-col rounded-2xl border border-[#E2E9E6] bg-white p-5 ${studioMode ? "" : "lg:sticky lg:top-24"}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="section-kicker">{t("The tool")}</p>
        <button
          onClick={onRemove}
          title={t("Remove all makeup")}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#68666c] transition hover:bg-[#F8F7F5] hover:text-[#0F766E]"
        >
          <XIcon className="size-3.5" /> {t("Bare face")}
        </button>
      </div>

      <div className={`mt-3 grid ${studioMode ? "grid-cols-4 studio-makeup-tab-strip" : "grid-cols-3"} gap-1 rounded-lg bg-[#F8F7F5] p-1`}>
        <button onClick={() => setTab("plan")} className={TAB_BTN(tab === "plan")}>
          <Sparkle className={`${studioMode ? "size-3 studio-makeup-tab-icon" : "size-3.5 text-[#0F766E]"}`} />
          {t(studioMode ? "Profile" : "Your profile")}
        </button>
        <button onClick={() => setTab("looks")} className={TAB_BTN(tab === "looks")}>
          <Grid className={studioMode ? "size-3 studio-makeup-tab-icon" : "size-3.5"} /> {t("Looks")}
        </button>
        {studioMode && (
          <button onClick={() => setTab("suggestions")} className={TAB_BTN(tab === "suggestions")}>
            <Sparkle className="size-3 studio-makeup-tab-icon" /> {t("Suggestions")}
          </button>
        )}
        <button onClick={() => setTab("custom")} className={TAB_BTN(tab === "custom")}>
          <Sliders className={studioMode ? "size-3 studio-makeup-tab-icon" : "size-3.5"} /> {t("Custom")}
        </button>
      </div>
      {studioMode && (
        <p className="mt-3 text-[11px] leading-relaxed text-[#68666c]">
          {t("The Studio preview applies the matching makeup controls. Other effects remain suggestions.")}
        </p>
      )}

      {tab === "plan" ? (
        <div className="mt-4 space-y-3.5">
          {!analysis ? (
            <div className="rounded-xl border border-dashed border-[#E2E9E6] bg-[#F8F7F5]/60 p-5 text-center">
              <span className="mx-auto grid h-[52px] w-[52px] place-items-center rounded-xl border border-[#E2E9E6] bg-[#EAF5F3] text-[#0F766E]">
                <Sparkle className="size-5" />
              </span>
              <p className="mt-3 font-heading text-xl text-[#1b1b1e]">
                {t("Analyze first, apply second")}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#68666c]">
                Upload a photo, snap a selfie, or click a sample model on the
                left. On-device facial landmarks and image-color sampling
                estimate your visible features and complexion, then guide a
                tailored makeup plan.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-[#E2E9E6] bg-[#F8F7F5]/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.13em] text-[#0F766E]">
                    <Check className="size-3.5" /> {t("Face analyzed")}
                  </p>
                  <span className="text-[11px] font-medium text-[#68666c]">
                    {Math.round(analysis.confidence * 100)}% {t("color consistency")}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#1b1b1e]">{analysis.summary}</p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Trait label="Face" value={capitalize(analysis.faceShape)} />
                  <Trait label="Eyes" value={analysis.eyeShapeLabel.replace(" eyes", "")} />
                  <Trait
                    label="Brows"
                    value={analysis.browShapeLabel.replace(" brow", "")}
                    dot={analysis.browHex}
                  />
                  <Trait label="Nose" value={analysis.noseShapeLabel.replace(" bridge", "")} />
                  <Trait label="Spacing" value={analysis.eyeSpacingLabel.replace(" spacing", "")} />
                  <Trait
                    label="Tone"
                    value={`${analysis.tone.category} · ${analysis.undertone}`}
                    dot={analysis.tone.hex}
                  />
                </div>
              </div>

              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#68666c]">
                  {t("Choose finish level")}
                </p>
                <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg bg-[#F8F7F5] p-1">
                  {OCCASIONS.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => onChangeOccasion(o.id)}
                      className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                        occasion === o.id
                          ? "bg-white text-[#0F766E] shadow-sm"
                          : "text-[#68666c] hover:text-[#1b1b1e]"
                      }`}
                    >
                      {t(o.label)}
                    </button>
                  ))}
                </div>
              </div>

              {aiMatch && (
                <button
                  onClick={() => onApplyLook(aiMatch)}
                  className="group flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#0F766E] text-sm font-semibold text-white transition hover:bg-[#115E59]"
                >
                  <Wand className="size-4" />
                  {isApplied && activeLook === "ai-match"
                    ? t("Wearing recommended look ✓")
                    : t("Apply recommended makeup")}
                  {!(isApplied && activeLook === "ai-match") && (
                    <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                  )}
                </button>
              )}

              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#68666c]">
                  {t("Or apply one feature at a time")}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {analysis.suggestions.filter((s) => !studioMode || ["eyes", "liner", "brows", "cheeks", "contour", "lips", "skin"].includes(s.id)).map((s) => (
                    <button
                      key={s.id}
                      onClick={() => onApplyFeature(s)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E9E6] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1b1b1e] transition hover:border-[#cce4e0] hover:text-[#0F766E]"
                    >
                      {s.swatches[0] && (
                        <span
                          className="size-2 rounded-full"
                          style={{ background: s.swatches[0].hex }}
                        />
                      )}
                      {s.area.split(" & ")[0]}
                    </button>
                  ))}
                </div>
              </div>

              {!studioMode && (
                <a
                  href="#suggestions"
                  className="flex items-center justify-between rounded-xl border border-[#E2E9E6] bg-white px-4 py-3 text-xs font-semibold text-[#1b1b1e] transition hover:border-[#cce4e0] hover:text-[#0F766E]"
                >
                  <span>{t("See all 10 suggestions & tips")}</span>
                  <ArrowRight className="size-3.5 text-[#0F766E]" />
                </a>
              )}
            </>
          )}
        </div>
      ) : tab === "suggestions" && studioMode ? (
        <div className="mt-4">
          <SuggestionArea
            analysis={analysis}
            isApplied={isApplied}
            activeLook={activeLook}
            occasion={occasion}
            studioMode
            onChangeOccasion={onChangeOccasion}
            onApplyAll={onApplyAll}
            onApplyFeature={onApplyFeature}
            onPickSwatch={onPickSwatch}
            onBareFace={onBareFace}
          />
        </div>
      ) : tab === "looks" ? (
        <div className="mt-4 space-y-3">
          {aiMatch && (
            <button
              onClick={() => onApplyLook(aiMatch)}
              className={`w-full rounded-xl bg-gradient-to-r from-[#0F766E]/70 via-[#E2E9E6] to-[#0F766E]/70 p-[1.5px] text-left transition hover:shadow-sm ${
                activeLook === "ai-match" ? "shadow-sm" : ""
              }`}
            >
              <span className="flex items-center justify-between gap-3 rounded-[10px] bg-white px-4 py-3.5">
                <span>
                  <span className="flex items-center gap-1.5 font-heading text-lg text-[#1b1b1e]">
                    <Sparkle className="size-4 text-[#0F766E]" /> {t("Recommended look")}
                  </span>
                  <span className="mt-0.5 block text-xs text-[#68666c]">{aiMatch.tagline}</span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    activeLook === "ai-match" ? "bg-[#EAF5F3] text-[#0F766E]" : "bg-[#0F766E] text-white"
                  }`}
                >
                  {t(activeLook === "ai-match" ? "Wearing ✓" : "Wear it")}
                </span>
              </span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-3">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => onApplyLook(p)}
                className={`rounded-xl border bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#cce4e0] ${
                  activeLook === p.id ? "border-transparent ring-2 ring-[#0F766E]" : "border-[#E2E9E6]"
                }`}
              >
                <span className="flex gap-1.5">
                  {[p.settings.lipColor, p.settings.blushColor, p.settings.shadowColor].map(
                    (hex, i) => (
                      <span
                        key={i}
                        className="size-4 rounded-full border border-white shadow-sm"
                        style={{ background: hex }}
                      />
                    ),
                  )}
                </span>
                <span className="mt-2 block font-heading text-base leading-tight text-[#1b1b1e]">
                  {p.name}
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug text-[#68666c]">
                  {p.tagline}
                </span>
              </button>
            ))}
          </div>
          {!aiMatch && (
            <p className="rounded-lg bg-[#F8F7F5] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#68666c]">
              ✦ {t("              Add a photo first so the tool can estimate your features and adapt each look to your face shape and complexion.")}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-4 max-h-[58vh] space-y-5 overflow-y-auto pr-1">
          <Group title="Eyes & eyeshadow">
            <SwatchRow
              swatches={palette.shadows}
              value={settings.shadowColor}
              onPick={(hex) =>
                onChange({ shadowColor: hex, shadow: Math.max(settings.shadow, 0.35) })
              }
            />
            <Slider label="Eyeshadow" value={settings.shadow} onChange={(v) => onChange({ shadow: v })} />
            {!studioMode && <Slider label="Lid & inner shimmer" value={settings.shimmer} onChange={(v) => onChange({ shimmer: v })} />}
          </Group>

          <Group title="Eyeliner & lashes">
            <SwatchRow
              swatches={palette.liners}
              value={settings.linerColor}
              onPick={(hex) =>
                onChange({ linerColor: hex, liner: Math.max(settings.liner, 0.35) })
              }
            />
            <Slider label="Eyeliner + lifted wing" value={settings.liner} onChange={(v) => onChange({ liner: v })} />
            <Slider label="Lashes / mascara" value={settings.mascara} onChange={(v) => onChange({ mascara: v })} />
          </Group>

          <Group title="Eyebrows">
            <SwatchRow
              swatches={palette.brows}
              value={settings.browColor}
              onPick={(hex) =>
                onChange({ browColor: hex, brow: Math.max(settings.brow, 0.32) })
              }
            />
            <Slider label="Feathered brow fill" value={settings.brow} onChange={(v) => onChange({ brow: v })} />
          </Group>

          <Group title="Lips & lip liner">
            <SwatchRow
              swatches={palette.lips}
              value={settings.lipColor}
              onPick={(hex) =>
                onChange({ lipColor: hex, lip: Math.max(settings.lip, 0.45) })
              }
            />
            <Slider label="Lip color" value={settings.lip} onChange={(v) => onChange({ lip: v })} />
            {!studioMode && (
              <>
                <SwatchRow
                  swatches={palette.lipLiners}
                  value={settings.lipLinerColor}
                  onPick={(hex) =>
                    onChange({ lipLinerColor: hex, lipLiner: Math.max(settings.lipLiner, 0.35) })
                  }
                />
                <Slider label="Lip liner border" value={settings.lipLiner} onChange={(v) => onChange({ lipLiner: v })} />
              </>
            )}
            <Slider label="Gloss" value={settings.gloss} onChange={(v) => onChange({ gloss: v })} />
          </Group>

          <Group title="Cheeks & bronzer">
            <SwatchRow
              swatches={palette.blushes}
              value={settings.blushColor}
              onPick={(hex) =>
                onChange({ blushColor: hex, blush: Math.max(settings.blush, 0.35) })
              }
            />
            <Slider label="Blush" value={settings.blush} onChange={(v) => onChange({ blush: v })} />
            {!studioMode && (
              <>
                <SwatchRow
                  swatches={palette.bronzers}
                  value={settings.bronzerColor}
                  onPick={(hex) =>
                    onChange({ bronzerColor: hex, bronzer: Math.max(settings.bronzer, 0.3) })
                  }
                />
                <Slider label="Sun-kissed bronzer" value={settings.bronzer} onChange={(v) => onChange({ bronzer: v })} />
              </>
            )}
            <Slider label="Cheek & jaw contour" value={settings.contour} onChange={(v) => onChange({ contour: v })} />
            <Slider label="Nose bridge sculpt" value={settings.noseContour} onChange={(v) => onChange({ noseContour: v })} />
          </Group>

          <Group title="Complexion, concealer & freckles">
            {!studioMode && <Slider label="Under-eye brightener" value={settings.concealer} onChange={(v) => onChange({ concealer: v })} />}
            <Slider label="Soft-focus base" value={settings.smooth} onChange={(v) => onChange({ smooth: v })} />
            <Slider label="Highlight glow" value={settings.glow} onChange={(v) => onChange({ glow: v })} />
            {!studioMode && <Slider label="Natural sun freckles" value={settings.freckles} onChange={(v) => onChange({ freckles: v })} />}
          </Group>
        </div>
      )}

      <div className="mt-5 border-t border-[#E2E9E6] pt-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1b1b1e]">
          <Wand className="size-3.5 text-[#0F766E]" /> {t("Keep this combination")}
        </p>
        <div className="mt-2 flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save()}
            maxLength={60}
            placeholder={t("e.g. Friday date night")}
            className="min-w-0 flex-1 rounded-full border border-[#E2E9E6] bg-white px-4 py-2.5 text-sm text-[#1b1b1e] outline-none transition placeholder:text-[#68666c]/70 focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/20"
          />
          <button
            onClick={save}
            disabled={saving || !name.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#1b1b1e] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F766E] disabled:opacity-40"
          >
            <Heart className="size-4" /> {t(saving ? "Saving…" : "Save")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- pieces ---------------- */

function Trait({ label, value, dot }: { label: string; value: string; dot?: string }) {
  const t = useBeautyStudioUi();
  return (
    <div className="rounded-lg bg-white px-2.5 py-2">
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#68666c]/80">{t(label)}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#1b1b1e]">
        {dot && (
          <span
            className="size-2.5 shrink-0 rounded-full border border-white shadow-sm"
            style={{ background: dot }}
          />
        )}
        <span className="truncate">{t(value)}</span>
      </p>
    </div>
  );
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useBeautyStudioUi();
  return (
    <div>
      <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#0F766E]">{t(title)}</p>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function Slider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const t = useBeautyStudioUi();
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs font-medium text-[#68666c]">
        <span>{t(label)}</span>
        <span className="tabular-nums">{Math.round(value * 100)}%</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className={`${styles.slider} mt-1 w-full`}
        aria-label={t(label)}
      />
    </label>
  );
}

function SwatchRow({
  swatches,
  value,
  onPick,
}: {
  swatches: Swatch[];
  value: string;
  onPick: (hex: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {swatches.map((s) => (
        <button
          key={s.hex + s.name}
          title={s.name}
          onClick={() => onPick(s.hex)}
          className={`size-8 rounded-full border-2 border-white shadow-sm transition hover:scale-110 ${
            value.toLowerCase() === s.hex.toLowerCase()
              ? "ring-2 ring-[#0F766E] ring-offset-2 ring-offset-white"
              : ""
          }`}
          style={{ background: s.hex }}
          aria-label={s.name}
        />
      ))}
      <label
        title="Pick any custom shade"
        className="relative size-8 cursor-pointer overflow-hidden rounded-full border-2 border-white shadow-sm transition hover:scale-110"
        style={{
          background:
            "conic-gradient(#E0705A, #C99A5B, #9A8455, #7E7A8C, #C2427C, #B01E4B, #E0705A)",
        }}
      >
        <input
          type="color"
          value={value}
          onChange={(e) => onPick(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label="Custom shade"
        />
      </label>
    </div>
  );
}