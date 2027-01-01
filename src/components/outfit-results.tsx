"use client";

import { Check, Lightbulb, Shirt, Sparkles } from "lucide-react";
import type { OutfitAnalysis } from "@/lib/outfit-analysis";
import { COLOUR_PAIRS, FIT_CHECKS, OCCASION_GUIDES, type Occasion, type OutfitEvaluation, type Suggestion } from "@/lib/outfit-style";
import { useLocale } from "@/lib/use-locale";
import { translateOutfitCopy } from "@/lib/outfit-copy";

const TONE = { good: "bg-[#E4F3EE] text-[#1d6b4c]", fair: "bg-[#FFF3DC] text-[#8a5a10]", watch: "bg-[#FBE7E4] text-[#9a3a2c]" } as const;
const KIND: Record<Suggestion["kind"], string> = { Fix: "bg-[#FBE7E4] text-[#9a3a2c]", Add: "bg-[#E4F3EE] text-[#1d6b4c]", Swap: "bg-[#FFF3DC] text-[#8a5a10]", Layer: "bg-[#E6EEF8] text-[#2d4f7c]" };

function barColor(score: number) {
  return score >= 8 ? "#16877D" : score >= 6.5 ? "#d9a441" : "#d9695a";
}

function FormalityMeter({ evaluation }: { evaluation: OutfitEvaluation }) {
  const locale = useLocale();
  const t = (text: string, values?: Record<string, string | number>) => translateOutfitCopy(locale, text, values);
  const { outfit, target, outfitLabel, targetLabel } = evaluation.formality;
  const pos = (value: number) => `${Math.max(3, Math.min(97, ((value - 0.1) / 0.85) * 100))}%`;
  return (
    <div className="mt-5 border-t border-[#edf0ee] pt-4">
      <div className="flex items-center justify-between text-[11px]"><h3 className="font-medium text-[#373d3a]">{t("Dress level")}</h3><span className="text-[#596360]">{t(outfitLabel)} · {t("target")} {t(targetLabel)}</span></div>
      <div className="relative mt-5 h-2.5 rounded-full" style={{ background: "linear-gradient(90deg,#dcebe7 0%,#bfe3de 35%,#8dd1c8 60%,#3a8f86 100%)" }} role="img" aria-label={t("Your outfit reads as {outfit}; this occasion calls for {target}", { outfit: t(outfitLabel).toLowerCase(), target: t(targetLabel).toLowerCase() })}>
        <span className="absolute top-1/2 h-5 w-1 -translate-y-1/2 rounded bg-[#1b1b1e]" style={{ left: pos(target) }} title={t("Target")} />
        <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#0F766E] shadow" style={{ left: pos(outfit) }} title={t("Your outfit")} />
      </div>
      <div className="mt-2 flex justify-between text-[9px] text-[#66716d]"><span>{t("Casual")}</span><span>{t("Smart casual")}</span><span>{t("Polished")}</span><span>{t("Formal")}</span></div>
      <p className="mt-2 text-[10px] leading-relaxed text-[#66716d]"><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-[#0F766E] align-middle" />{t("Your outfit")} <span className="mx-1 inline-block h-3 w-1 rounded bg-[#1b1b1e] align-middle" />{t("target for the occasion")}{evaluation.formality.reasons.length ? `. ${evaluation.formality.reasons.slice(0, 2).map((reason) => t(reason)).join("; ")}.` : "."}</p>
    </div>
  );
}

export function OutfitEmptyState() {
  const locale = useLocale();
  const t = (text: string) => translateOutfitCopy(locale, text);
  const steps = [
    { icon: Shirt, title: "1 · Add your outfit", text: "Upload a photo or use your camera. Include head to shoes if you can." },
    { icon: Sparkles, title: "2 · Tell us the plan", text: "Pick the occasion, what matters most and the weather." },
    { icon: Lightbulb, title: "3 · Get your result", text: "A score across six areas, your palette and a ranked list of fixes." },
  ];
  return (
    <section aria-label={t("How the outfit check works")} className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
      <h3 className="font-heading text-[24px] leading-tight">{t("What you'll get")}</h3>
      <ol className="mt-4 grid gap-3 md:grid-cols-3">
        {steps.map(({ icon: Icon, title, text }) => (
          <li key={title} className="rounded-lg border border-[#e0e9e6] bg-[#fbfcfb] p-4">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#EAF5F3] text-[#0F766E]"><Icon size={16} /></span>
            <p className="mt-3 text-[13px] font-semibold text-[#273330]">{t(title)}</p>
            <p className="mt-1 text-[11px] leading-[1.7] text-[#596360]">{t(text)}</p>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[11px] leading-relaxed text-[#66716d]">{t("No photo yet? The dress guide below works without one.")}</p>
    </section>
  );
}

export function OutfitScorePanel({ evaluation, analysis, occasionLabel, priorityLabel }: { evaluation: OutfitEvaluation; analysis: OutfitAnalysis; occasionLabel: string; priorityLabel: string }) {
  const locale = useLocale();
  const t = (text: string, values?: Record<string, string | number>) => translateOutfitCopy(locale, text, values);
  return (
    <section aria-label={t("Your outfit check")} className="space-y-5">
      <div className="grid items-start gap-5 lg:grid-cols-[.8fr_1.2fr]">
        <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7 lg:sticky lg:top-20">
          <span className="section-kicker !text-[10px]">{t("Your outfit check")}</span>
          <div className="mt-4 flex flex-col items-center text-center">
            <div role="img" aria-label={t("Overall look: {score} out of 10", { score: evaluation.overall.toFixed(1) })} className="grid h-36 w-36 place-items-center rounded-full p-2" style={{ background: `conic-gradient(#42bc7b ${evaluation.overall * 10}%, #e5eee9 ${evaluation.overall * 10}% 100%)` }}>
              <div className="grid h-full w-full place-items-center rounded-full bg-white"><span className="font-sans text-[40px] font-bold leading-none tracking-tight text-[#1b2530]">{evaluation.overall.toFixed(1)}<span className="ml-0.5 text-[13px] font-medium text-[#596360]">/10</span></span></div>
            </div>
            <span className={`mt-4 inline-block rounded-full px-3 py-1 text-[12px] font-semibold ${TONE[evaluation.verdict.tone]}`}>{t(evaluation.verdict.label)}</span>
            <p className="mt-3 text-[12px] leading-[1.7] text-[#596360]">{t("Reviewed for {occasion} with {priority} as your focus. An automatic estimate from your photo, not an expert judgement.", { occasion: occasionLabel, priority: priorityLabel })}</p>
          </div>
          <FormalityMeter evaluation={evaluation} />
          {analysis.swatches.length > 0 && (
            <div className="mt-5 border-t border-[#edf0ee] pt-4">
              <h3 className="text-[11px] font-medium text-[#373d3a]">{t("Your palette")}</h3>
              <div className="mt-2 flex h-8 overflow-hidden rounded-md" role="img" aria-label={t("Outfit colours: {colours}", { colours: analysis.swatches.map((swatch) => `${t(swatch.name)} ${Math.round(swatch.share * 100)}%`).join(", ") })}>
                {analysis.swatches.map((swatch) => <div key={swatch.name} style={{ width: `${swatch.share * 100}%`, background: swatch.hex }} title={`${t(swatch.name)} · ${swatch.hex}`} />)}
              </div>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[#596360]">{analysis.swatches.map((swatch) => <li key={swatch.name} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ background: swatch.hex }} />{t(swatch.name)} {Math.round(swatch.share * 100)}%</li>)}</ul>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {evaluation.dimensions.map((dimension) => (
            <div key={dimension.key} className="rounded-xl border border-[#E2E9E6] bg-white p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-3"><h4 className="text-[12px] font-semibold text-[#273330]">{t(dimension.label)}</h4><span className="font-heading text-[26px] leading-none text-[#0F766E]">{dimension.score === null ? t("n/a") : dimension.score.toFixed(1)}<span className="text-[11px] text-[#6b7773]">{dimension.score === null ? "" : "/10"}</span></span></div>
              <div role="progressbar" aria-label={t("{label} score", { label: dimension.label })} aria-valuemin={0} aria-valuemax={10} aria-valuenow={dimension.score ?? 0} className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#e8eeeb]"><div className="h-full rounded-full transition-[width]" style={{ width: `${(dimension.score ?? 0) * 10}%`, background: dimension.score === null ? "#cfd8d5" : barColor(dimension.score) }} /></div>
              <p className="mt-2.5 text-[11px] leading-[1.7] text-[#596360]">{t(dimension.note)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
        <h3 className="flex items-center gap-2 font-heading text-[26px] leading-tight"><Lightbulb size={18} className="text-[#0F766E]" /> {t("What to change first")}</h3>
        {evaluation.suggestions.length === 0 ? <p className="mt-3 text-[12px] text-[#596360]">{t("Nothing needs fixing. This outfit is working for your occasion.")}</p> : (
          <ol className={`mt-4 grid gap-3 ${evaluation.suggestions.length > 1 ? "md:grid-cols-2" : ""}`}>
            {evaluation.suggestions.map((suggestion, index) => (
              <li key={suggestion.title} className="flex gap-3 rounded-lg border border-[#e0e9e6] bg-[#fbfcfb] p-4">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#EAF5F3] font-mono text-[10px] text-[#0F766E]">{index + 1}</span>
                <div><p className="text-[12px] font-semibold text-[#273330]"><span className={`mr-2 rounded-full px-2 py-0.5 text-[9px] font-semibold ${KIND[suggestion.kind]}`}>{t(suggestion.kind)}</span>{t(suggestion.title)}</p><p className="mt-1.5 text-[11px] leading-[1.7] text-[#596360]">{t(suggestion.detail)}</p></div>
              </li>
            ))}
          </ol>
        )}
        {evaluation.keeps.length > 0 && <div className="mt-4 rounded-md bg-[#EAF5F3] px-4 py-3 text-[12px] leading-[1.75] text-[#245e58]"><strong className="font-semibold">{t("Keep:")}</strong> {evaluation.keeps.map((item) => t(item)).join(" ")}</div>}
        <ul className="mt-4 list-disc space-y-1 pl-4 text-[10px] leading-relaxed text-[#66716d]">{evaluation.photoNotes.map((note) => <li key={note}>{t(note)}</li>)}</ul>
      </div>
    </section>
  );
}

export function GarmentList({ analysis }: { analysis: OutfitAnalysis }) {
  const locale = useLocale();
  const t = (text: string, values?: Record<string, string | number>) => translateOutfitCopy(locale, text, values);
  if (!analysis.items.length) return null;
  return (
    <section className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7" aria-label={t("Detected garments")}>
      <h3 className="flex items-center gap-2 font-heading text-[26px] leading-tight"><Shirt size={18} className="text-[#0F766E]" /> {t("What we saw")}</h3>
      <p className="mt-1 text-[11px] leading-relaxed text-[#66716d]">{t("The on-device model labels broad clothing regions. Colours are averaged from the pixels of each piece.")}</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {analysis.items.map((item) => (
          <li key={item.label} className="flex items-center gap-3 rounded-lg border border-[#e0e9e6] bg-[#fbfcfb] p-3">
            <span className="h-10 w-10 shrink-0 rounded-full border border-black/10" style={{ background: item.hex }} aria-hidden="true" />
            <div className="min-w-0 text-[11px]"><p className="font-semibold text-[#273330]">{t(item.label)} <span className="font-normal text-[#66716d]">· {t("~{coverage}% of photo", { coverage: item.photoCoverage })}</span></p><p className="text-[#596360]">{item.colors.length ? item.colors.map((color) => t(color)).join(", ") : t("colour unclear")} · {t(item.solidShare >= 0.7 ? "looks solid" : item.solidShare >= 0.5 ? "slightly textured" : "looks patterned")}</p></div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DressGuide({ occasion }: { occasion: Occasion }) {
  const locale = useLocale();
  const t = (text: string) => translateOutfitCopy(locale, text);
  const guide = OCCASION_GUIDES[occasion];
  const row = (label: string, value: string) => <div><dt className="text-[10px] font-semibold uppercase tracking-[.1em] text-[#0F766E]">{t(label)}</dt><dd className="mt-1 text-[12px] leading-[1.7] text-[#4f5b58]">{t(value)}</dd></div>;
  return (
    <section className="space-y-5" aria-label={t("Dress guide")}>
      <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
        <span className="section-kicker !text-[10px]">{t("Dress guide")} · {t(guide.code)}</span>
        <h3 className="mt-1 font-heading text-[28px] leading-tight">{t("How to dress for this")}</h3>
        <p className="mt-2 max-w-[700px] text-[12px] leading-[1.8] text-[#58635f]">{t(guide.summary)}</p>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div><h4 className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1d6b4c]"><Check size={14} /> {t("Do")}</h4><ul className="mt-2 space-y-1.5 text-[12px] leading-[1.7] text-[#4f5b58]">{guide.dos.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#16877D]" />{t(item)}</li>)}</ul></div>
          <div><h4 className="flex items-center gap-1.5 text-[12px] font-semibold text-[#9a3a2c]">{t("Skip")}</h4><ul className="mt-2 space-y-1.5 text-[12px] leading-[1.7] text-[#4f5b58]">{guide.avoids.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#d9695a]" />{t(item)}</li>)}</ul></div>
        </div>
        <dl className="mt-5 grid gap-4 border-t border-[#eef2f0] pt-5 sm:grid-cols-2 lg:grid-cols-4">{row("Shoes", guide.shoes)}{row("Colours", guide.colours)}{row("Fabrics", guide.fabrics)}{row("Finishing touch", guide.finishing)}</dl>
      </div>

      <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
        <h3 className="flex items-center gap-2 font-heading text-[26px] leading-tight"><Sparkles size={18} className="text-[#0F766E]" /> {t("Outfit formulas to try")}</h3>
        <div className="mt-4 grid gap-3 md:grid-cols-3">{guide.ideas.map((idea, index) => <div key={idea.title} className="rounded-lg border border-[#e0e9e6] bg-[#fbfcfb] p-4"><p className="font-mono text-[10px] text-[#0F766E]">0{index + 1}</p><p className="mt-1 text-[13px] font-semibold text-[#273330]">{t(idea.title)}</p><p className="mt-1.5 text-[11px] leading-[1.7] text-[#596360]">{t(idea.pieces)}</p></div>)}</div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
          <h3 className="font-heading text-[24px] leading-tight">{t("Colour pairs that work")}</h3>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">{COLOUR_PAIRS.map((pair) => <li key={pair.name} className="flex items-center gap-3"><span className="flex shrink-0 overflow-hidden rounded-full border border-black/10" aria-hidden="true"><span className="h-9 w-5" style={{ background: pair.a }} /><span className="h-9 w-5" style={{ background: pair.b }} /></span><span className="text-[11px]"><span className="block font-semibold text-[#273330]">{t(pair.name)}</span><span className="text-[#66716d]">{t(pair.note)}</span></span></li>)}</ul>
        </div>
        <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
          <h3 className="font-heading text-[24px] leading-tight">{t("Fit check before you leave")}</h3>
          <dl className="mt-4 space-y-3">{FIT_CHECKS.map(([label, text]) => <div key={label}><dt className="text-[11px] font-semibold text-[#273330]">{t(label)}</dt><dd className="text-[11px] leading-[1.7] text-[#596360]">{t(text)}</dd></div>)}</dl>
        </div>
      </div>
    </section>
  );
}
