import { useState } from "react";
import type { OverlayKind, StudioState } from "../lib/compose";
import type { SkinReport } from "../lib/skin";
import { cn } from "../utils/cn";
import { useBeautyStudioUi } from "@/components/beauty-studio-text";
import { Chip, ScoreRing, Section } from "./ui";

type Upd = (p: Partial<StudioState>) => void;

const MAP_BTNS: { k: Exclude<OverlayKind, null>; label: string; color: string }[] = [
  { k: "redness", label: "Redness", color: "#ff2a46" },
  { k: "shine", label: "Oil / shine", color: "#50c8ff" },
  { k: "texture", label: "Texture", color: "#ffbe28" },
  { k: "spots", label: "Spots", color: "#be50ff" },
];
const METRIC_MAP: Record<string, OverlayKind> = { redness: "redness", oil: "shine", texture: "texture", spots: "spots" };

export function SkinPanel({ report, error, st, upd, goMakeup }: { report: SkinReport | null; error?: string | null; st: StudioState; upd: Upd; goMakeup: () => void }) {
  const t = useBeautyStudioUi();
  const [routineMode, setRoutineMode] = useState<"daily" | "evening" | "focus">("daily");
  if (!report && error)
    return (
      <div role="alert" className="rounded-xl border border-rose-300/30 bg-rose-500/10 p-4 text-[13px] leading-relaxed text-rose-200">
        {t(error)}
      </div>
    );
  if (!report)
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-stone-400">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#f3c3a3] border-t-transparent" />
        {t("Analyzing skin…")}
      </div>
    );
  const sug = report.suggestions;
  const localizeShade = (name: string) => {
    const match = /^(Fair|Light-Medium|Medium-Tan|Medium|Deep) ([WCN])( \+1 shade lighter)?$/.exec(name);
    if (!match) return t(name);
    return `${t(match[1])} ${match[2]}${match[3] ? ` ${t("+1 shade lighter")}` : ""}`;
  };
  const cleanser = report.routine.find((r) => r.step === "Cleanse");
  const moisturizer = report.routine.find((r) => r.step === "Moisturize");
  const protect = report.routine.find((r) => r.step === "Protect");
  const treatment = report.routine.find((r) => !["Cleanse", "Moisturize", "Protect"].includes(r.step));
  const routineSteps =
    routineMode === "daily"
      ? report.routine
      : routineMode === "evening"
        ? [
            cleanser,
            treatment ?? { step: "Support", product: "A fragrance-free hydrating serum", why: "Keep the routine simple and comfortable." },
            moisturizer,
          ].filter((step): step is NonNullable<typeof step> => Boolean(step))
        : [
            {
              step: "Main focus",
              product: report.concerns[0] ?? "Maintain your current routine",
              why: report.concerns.length ? "This was the lowest-scoring area in this photo estimate." : "Your measured skin indicators are relatively balanced.",
            },
            {
              step: "Keep it gentle",
              product: "Introduce one new product at a time and patch test first",
              why: "A single photo cannot identify skin conditions or predict product tolerance.",
            },
          ];
  return (
    <div className="space-y-4">
      <Section title={t("Skin health overview")}>
        <div className="flex items-center gap-5">
          <ScoreRing value={report.overall} label={t("score")} />
          <div className="flex-1 space-y-1.5 text-[13px]">
            <div className="flex justify-between">
              <span className="text-stone-400">{t("Skin type")}</span>
              <span className="font-medium text-white">{t(report.skinType)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">{t("Fitzpatrick")}</span>
              <span className="font-medium text-white">{t("Type")} {report.fitzpatrick}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">{t("Undertone")}</span>
              <span className="font-medium text-white">{t(report.undertone)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">{t("Depth")}</span>
              <span className="font-medium text-white">{t(report.depth)}</span>
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
          <span className="h-11 w-11 shrink-0 rounded-full border border-white/20" style={{ background: report.toneHex }} />
          <div className="text-[11px] leading-relaxed text-stone-400">
            <div className="font-mono text-stone-200">
              {report.toneHex.toUpperCase()} · L* {report.lab[0].toFixed(1)} a* {report.lab[1].toFixed(1)} b* {report.lab[2].toFixed(1)}
            </div>
            ITA° {report.ita.toFixed(1)} · hue {report.hue.toFixed(1)}° · white-balanced from eye sclera
          </div>
        </div>
      </Section>

      <Section title={t("Heat-map overlay")}>
        <div className="flex flex-wrap gap-2">
          <Chip active={!st.overlay} onClick={() => upd({ overlay: null })}>
            {t("Off")}
          </Chip>
          {MAP_BTNS.map((b) => (
            <button
              key={b.k}
              onClick={() => upd({ overlay: st.overlay === b.k ? null : b.k })}
              className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px]", st.overlay === b.k ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-stone-300 hover:bg-white/5")}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: b.color }} />
              {t(b.label)}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t("Detailed metrics")}>
        <div className="space-y-3.5">
          {report.metrics.map((m) => {
            const col = m.score >= 80 ? "#7ee2b8" : m.score >= 65 ? "#f3c3a3" : m.score >= 50 ? "#f1a35f" : "#ef6f7f";
            const ov = METRIC_MAP[m.key];
            return (
              <div key={m.key} className={cn("group rounded-lg", ov && "cursor-pointer")} onClick={() => ov && upd({ overlay: st.overlay === ov ? null : ov })}>
                <div className="mb-1 flex items-center justify-between text-[13px]">
                  <span className="text-stone-200">
                    {t(m.label)} {ov && <span className="text-[10px] text-stone-500 group-hover:text-[#f3c3a3]">· {t("map")}</span>}
                  </span>
                  <span className="font-mono text-[12px]" style={{ color: col }}>
                    {m.score}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${m.score}%`, background: col }} />
                </div>
                <div className="mt-1 flex justify-between text-[11px] text-stone-500">
                  <span>{t(m.desc)}</span>
                </div>
                <div className="text-[10px] font-mono text-stone-600">{m.value}</div>
              </div>
            );
          })}
        </div>
      </Section>

      {report.concerns.length > 0 && (
        <Section title={t("Focus areas")}>
          <div className="flex flex-wrap gap-2">
            {report.concerns.map((c) => (
              <span key={c} className="rounded-full border border-rose-300/20 bg-rose-300/5 px-3 py-1 text-[12px] text-rose-200">
                {t(c)}
              </span>
            ))}
          </div>
        </Section>
      )}

      <Section title={t("Your skincare routine")}>
        <div className="mb-3 flex flex-wrap gap-2">
          {(
            [
              ["daily", "Daily basics"],
              ["evening", "Evening care"],
              ["focus", "Focus area"],
            ] as const
          ).map(([mode, label]) => (
            <Chip key={mode} active={routineMode === mode} onClick={() => setRoutineMode(mode)}>
              {t(label)}
            </Chip>
          ))}
        </div>
        <ol className="space-y-3">
          {routineSteps.map((r, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f8d6bd] to-[#e48b9b] text-[11px] font-bold text-stone-900">{i + 1}</span>
              <div>
                <div className="text-[13px] font-medium text-white">
                  {t(r.step)} <span className="font-normal text-stone-300">— {t(r.product)}</span>
                </div>
                <div className="text-[11px] text-stone-500">{t(r.why)}</div>
              </div>
            </li>
          ))}
        </ol>
        {routineMode !== "focus" && <p className="mt-3 text-[10px] leading-relaxed text-stone-500">{t("Daily")}: {cleanser?.product && t(cleanser.product)} · {moisturizer?.product && t(moisturizer.product)} · {protect?.product && t(protect.product)}</p>}
      </Section>

      <Section title={t("Makeup color match")}>
        <div className="space-y-3 text-[12px]">
          <div className="flex items-center gap-3">
            <span className="h-8 w-8 rounded-full border border-white/20" style={{ background: sug.foundation.hex }} />
            <div>
              <div className="text-stone-200">{t("Foundation")}: {localizeShade(sug.foundation.name)}</div>
              <div className="text-stone-500">{t("Concealer")}: {localizeShade(sug.concealer.name)}</div>
            </div>
          </div>
          {(
            [
              [t("Lipsticks"), sug.lips],
              [t("Blush"), sug.blush],
              [t("Eyeshadow"), sug.eyes],
            ] as const
          ).map(([title, arr]) => (
            <div key={title}>
              <div className="mb-1.5 text-stone-400">{title}</div>
              <div className="flex flex-wrap gap-2">
                {arr.map((c) => (
                  <span key={c.name} className="flex items-center gap-1.5 rounded-full bg-white/[0.04] py-1 pl-1 pr-2.5 text-stone-300">
                    <span className="h-4 w-4 rounded-full" style={{ background: c.hex }} />
                    {t(c.name)}
                  </span>
                ))}
              </div>
            </div>
          ))}
          <p className="text-stone-400">{t("Jewelry tones")}: {t(sug.metals)}</p>
          <ul className="list-disc space-y-1 pl-4 text-stone-400">
            {sug.tips.map((tip) => (
              <li key={tip}>{t(tip)}</li>
            ))}
          </ul>
          <button onClick={goMakeup} className="btn-gold mt-1 w-full rounded-full py-2.5 text-[13px] font-semibold">
            {t("Try my matched makeup →")}
          </button>
        </div>
      </Section>
      <p className="px-2 text-center text-[10px] leading-relaxed text-stone-600">
        {t("Computer-vision estimate from a single photo. Lighting, camera processing and makeup affect results. Not a medical diagnosis.")}
      </p>
    </div>
  );
}
