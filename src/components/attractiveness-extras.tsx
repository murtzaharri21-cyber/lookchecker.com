"use client";

import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { HarmonyChart } from "@/components/harmony-chart";
import { SCORE_WEIGHTS, toTen, type FaceReport, type Landmark } from "@/lib/face-analysis";
import { AGE_BUCKETS, type AgeEstimate } from "@/lib/age-estimate";
import { translateAttractivenessText } from "@/lib/attractiveness-copy";
import { translateFeatureTerm } from "@/lib/tool-copy";
import { useLocale } from "@/lib/use-locale";

const REFERENCE_THIRDS = { upper: 0.3, middle: 0.36, lower: 0.34 };

export function tierFor(score: number) {
  if (score >= 90) return "Exceptionally balanced";
  if (score >= 80) return "Highly balanced";
  if (score >= 70) return "Well balanced";
  if (score >= 60) return "Moderately balanced";
  return "Distinctive proportions";
}

function dimensionsOf(report: FaceReport) {
  return [
    { label: "Symmetry", value: report.symmetry },
    { label: "Proportions", value: report.golden },
    { label: "Thirds", value: report.thirds },
    { label: "Fifths", value: report.fifths },
    { label: "Eyes", value: report.eyes },
    { label: "Jaw", value: report.jaw },
  ];
}

function drawCard(canvas: HTMLCanvasElement, report: FaceReport, photo: HTMLImageElement | null, landmarks: Landmark[], locale: ReturnType<typeof useLocale>) {
  const t = (text: string) => translateAttractivenessText(locale, text);
  const context = canvas.getContext("2d");
  if (!context) return;
  context.direction = "ltr";
  const fillCopy = (text: string, x: number, y: number, maxWidth: number) => {
    const isRtl = locale === "ar-SA";
    context.textAlign = isRtl ? "right" : "left";
    context.fillText(text, isRtl ? x + maxWidth : x, y, maxWidth);
  };
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const gradient = context.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, "#0b3f3b");
  gradient.addColorStop(1, "#16877D");
  context.fillStyle = gradient;
  context.fillRect(0, 0, W, H);

  context.fillStyle = "rgba(255,255,255,.08)";
  context.beginPath();
  context.arc(W - 80, 120, 260, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#ffffff";
  context.font = "600 30px 'Inter Variable', Inter, Arial, sans-serif";
  context.textBaseline = "alphabetic";
  fillCopy(t("LOOK CARD"), 70, 100, 440);
  context.font = "400 24px 'Inter Variable', Inter, Arial, sans-serif";
  context.fillStyle = "rgba(255,255,255,.7)";
  context.textAlign = "right";
  context.fillText(t("Look Checker"), W - 70, 100);
  context.textAlign = "left";

  const photoSize = 440;
  const photoX = 70;
  const photoY = 150;
  context.save();
  context.beginPath();
  context.roundRect(photoX, photoY, photoSize, photoSize, 36);
  context.clip();
  context.fillStyle = "#0b2f2c";
  context.fillRect(photoX, photoY, photoSize, photoSize);
  if (photo && landmarks.length) {
    const xs = landmarks.map((p) => p.x * photo.naturalWidth);
    const ys = landmarks.map((p) => p.y * photo.naturalHeight);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const side = Math.min(Math.max(maxX - minX, maxY - minY) * 1.9, Math.min(photo.naturalWidth, photo.naturalHeight));
    const sx = Math.min(Math.max((minX + maxX) / 2 - side / 2, 0), photo.naturalWidth - side);
    const sy = Math.min(Math.max((minY + maxY) / 2 - side / 2, 0), photo.naturalHeight - side);
    context.drawImage(photo, sx, sy, side, side, photoX, photoY, photoSize, photoSize);
  }
  context.restore();

  const textX = photoX + photoSize + 60;
  context.fillStyle = "rgba(255,255,255,.7)";
  context.font = "500 22px 'Inter Variable', Inter, Arial, sans-serif";
  fillCopy(t("PHOTO PROPORTION READING"), textX, photoY + 40, 440);
  context.fillStyle = "#ffffff";
  context.font = "400 150px Georgia, 'Times New Roman', serif";
  context.textAlign = "left";
  context.fillText(toTen(report.score), textX, photoY + 190);
  const scoreWidth = context.measureText(toTen(report.score)).width;
  context.font = "400 44px Georgia, 'Times New Roman', serif";
  context.fillStyle = "rgba(255,255,255,.75)";
  context.fillText("/10", textX + scoreWidth + 8, photoY + 190);
  context.fillStyle = "#8DD1C8";
  context.font = "600 30px 'Inter Variable', Inter, Arial, sans-serif";
  fillCopy(t(tierFor(report.score)), textX, photoY + 250, 440);

  const facts: [string, string][] = [
    [t("Face shape"), translateFeatureTerm(locale, report.shape)],
    [t("Eye shape"), translateFeatureTerm(locale, report.eyeShape)],
    [t("Standout"), t(report.bestFeature)],
  ];
  context.font = "500 24px 'Inter Variable', Inter, Arial, sans-serif";
  facts.forEach(([label, value], index) => {
    const y = photoY + 320 + index * 50;
    context.fillStyle = "rgba(255,255,255,.65)";
    fillCopy(label, textX, y, 170);
    context.fillStyle = "#ffffff";
    fillCopy(value, textX + 180, y, 260);
  });

  context.fillStyle = "rgba(255,255,255,.1)";
  context.beginPath();
  context.roundRect(70, 640, W - 140, 520, 36);
  context.fill();
  context.fillStyle = "#ffffff";
  context.font = "600 24px 'Inter Variable', Inter, Arial, sans-serif";
  fillCopy(t("SIX MEASURED DIMENSIONS"), 110, 705, 720);
  dimensionsOf(report).forEach((dimension, index) => {
    const y = 765 + index * 62;
    context.font = "500 26px 'Inter Variable', Inter, Arial, sans-serif";
    context.fillStyle = "rgba(255,255,255,.85)";
    fillCopy(t(dimension.label), 110, y, 210);
    context.fillStyle = "rgba(255,255,255,.18)";
    context.beginPath();
    context.roundRect(330, y - 22, 520, 16, 8);
    context.fill();
    context.fillStyle = "#8DD1C8";
    context.beginPath();
    context.roundRect(330, y - 22, Math.max(16, 520 * dimension.value / 100), 16, 8);
    context.fill();
    context.fillStyle = "#ffffff";
    context.textAlign = "right";
    context.fillText(toTen(dimension.value), W - 110, y);
    context.textAlign = "left";
  });

  context.fillStyle = "rgba(255,255,255,.7)";
  context.font = "400 21px 'Inter Variable', Inter, Arial, sans-serif";
  fillCopy(t("A summary of selected photo measurements, not a rating of attractiveness or worth."), 70, 1230, 940);
  fillCopy(t("Computed privately on your device."), 70, 1264, 940);
}

export function FaceCard({ report, imageUrl, landmarks }: { report: FaceReport; imageUrl: string; landmarks: Landmark[] }) {
  const locale = useLocale();
  const t = (text: string, values?: Record<string, string>) => translateAttractivenessText(locale, text, values);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const image = new window.Image();
    image.onload = () => setPhoto(image);
    image.src = imageUrl;
  }, [imageUrl]);

  useEffect(() => {
    if (canvasRef.current) drawCard(canvasRef.current, report, photo, landmarks, locale);
  }, [report, photo, landmarks, locale]);

  function download() {
    canvasRef.current?.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "look-card.png";
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  return (
    <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><span className="section-kicker !text-[10px]">{t("Shareable")}</span><h3 className="mt-1 font-heading text-[27px] leading-tight">{t("Your look card")}</h3></div>
        <button type="button" onClick={download} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#0F766E] px-4 text-[12px] font-semibold text-white transition hover:bg-[#115E59]"><Download size={14} /> {t("Download card")}</button>
      </div>
      <canvas ref={canvasRef} role="img" aria-label={t("Look card: {score} out of 10, {tier}, {shape} face shape", {
        score: toTen(report.score),
        tier: t(tierFor(report.score)),
        shape: translateFeatureTerm(locale, report.shape),
      })} className="mx-auto mt-5 h-auto w-full max-w-[430px] rounded-2xl shadow-[0_18px_50px_rgba(15,118,110,.2)]" />
    </div>
  );
}

export function Gauge({ label, display, value, min, max, band, note }: { label: string; display: string; value: number; min: number; max: number; band: [number, number]; note: string }) {
  const locale = useLocale();
  const translatedLabel = translateAttractivenessText(locale, label);
  const translatedNote = translateAttractivenessText(locale, note);
  const pos = (v: number) => Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100));
  return (
    <div className="border-t border-[#eeeae5] py-4 first:border-t-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-3"><span className="text-[12px] font-medium text-[#3e373d]">{translatedLabel}</span><span className="font-mono text-[12px] text-[#0F766E]">{display}</span></div>
      <div className="relative mt-3 h-2 rounded-full bg-[#f0ece9]" role="img" aria-label={`${translatedLabel}: ${display}`}>
        <div className="absolute inset-y-0 rounded-full bg-[#BFE3DE]" style={{ left: `${pos(band[0])}%`, width: `${pos(band[1]) - pos(band[0])}%` }} />
        <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#0F766E] shadow" style={{ left: `${pos(value)}%` }} />
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-[#514a50]">{translatedNote}</p>
    </div>
  );
}

function ThirdsBar({ label, parts }: { label: string; parts: { upper: number; middle: number; lower: number } }) {
  const locale = useLocale();
  const t = (text: string) => translateAttractivenessText(locale, text);
  const items: [string, number, string][] = [["Upper", parts.upper, "#0F766E"], ["Middle", parts.middle, "#3A8F86"], ["Lower", parts.lower, "#8DD1C8"]];
  return (
    <div>
      <p className="text-[11px] font-medium text-[#3e373d]">{t(label)}</p>
      <div className="mt-2 flex h-9 overflow-hidden rounded-md text-[11px] font-semibold text-white">
        {items.map(([name, value, color]) => <div key={name} className="flex items-center justify-center" style={{ width: `${value * 100}%`, background: color, color: name === "Lower" ? "#0b3f3b" : "#fff" }}>{Math.round(value * 100)}%</div>)}
      </div>
    </div>
  );
}

export function AgeRangeCard({ imageUrl, landmarks }: { imageUrl: string; landmarks: Landmark[] }) {
  const locale = useLocale();
  const t = (text: string, values?: Record<string, string>) => translateAttractivenessText(locale, text, values);
  const [state, setState] = useState<{ status: "idle" | "loading" | "done" | "error"; estimate?: AgeEstimate; message?: string }>({ status: "idle" });

  async function run() {
    setState({ status: "loading" });
    try {
      const image = new window.Image();
      image.src = imageUrl;
      await image.decode();
      const { estimateAgeRange } = await import("@/lib/age-estimate");
      setState({ status: "done", estimate: await estimateAgeRange(image, landmarks) });
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "The age estimate could not run.";
      const modelStatus = /^Could not load the age model \((\d+)\)\.$/.exec(message)?.[1];
      setState({
        status: "error",
        message: modelStatus ? t("Could not load the age model ({status}).", { status: modelStatus }) : t(message),
      });
    }
  }

  const estimate = state.estimate;
  const strongest = estimate ? Math.max(...estimate.probabilities) : 1;
  return (
    <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
      <span className="section-kicker !text-[10px]">{t("Optional · on-device")}</span>
      <h3 className="mt-1 font-heading text-[27px] leading-tight">{t("Apparent age range")}</h3>
      {state.status !== "done" && (
        <>
          <p className="mt-2 text-[12px] leading-[1.8] text-[#58635f]">{t("Estimate the age bracket this photo appears to show. It runs privately in your browser and downloads a 24 MB model the first time.")}</p>
          <button type="button" onClick={() => void run()} disabled={state.status === "loading"} className="mt-4 inline-flex min-h-10 items-center rounded-md bg-[#0F766E] px-4 text-[12px] font-semibold text-white transition hover:bg-[#115E59] disabled:opacity-60">{state.status === "loading" ? t("Estimating…") : t("Estimate age range")}</button>
          {state.status === "error" && <p role="alert" className="mt-2 text-[11px] text-rose-700">{state.message}</p>}
        </>
      )}
      {estimate && (
        <>
          <div className="mt-4 flex flex-wrap items-end gap-3"><span className="font-heading text-[clamp(40px,6vw,60px)] leading-none tracking-[-.04em] text-[#0F766E]">{estimate.range}</span><span className="mb-1 text-[12px] text-[#514a50]">{t("years · {confidence} confidence", { confidence: t(`${estimate.confidence} confidence`) })}</span></div>
          <div className="mt-5 space-y-2" role="img" aria-label={t("Age bracket likelihoods: {brackets}", { brackets: AGE_BUCKETS.map((bucket, index) => `${bucket.label} ${Math.round(estimate.probabilities[index] * 100)}%`).join(", ") })}>
            {AGE_BUCKETS.map((bucket, index) => (
              <div key={bucket.label} className="grid grid-cols-[48px_1fr_36px] items-center gap-3 text-[11px]">
                <span className="font-mono text-[#514a50]">{bucket.label}</span>
                <div className="h-2 overflow-hidden rounded-full bg-[#f0ece9]"><div className="h-full rounded-full bg-[#16877D]" style={{ width: `${(estimate.probabilities[index] / strongest) * 100}%` }} /></div>
                <span className="text-right font-mono text-[#0F766E]">{Math.round(estimate.probabilities[index] * 100)}%</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[10px] leading-relaxed text-[#514a50]">{t("This is a rough statistical guess of how old a face looks, not your real age. It is often off by a bracket and is affected by lighting, makeup, filters, expression, and camera angle. Model: Levi & Hassner (2015), trained on the Adience dataset.")}</p>
        </>
      )}
    </div>
  );
}

const TIER_BANDS = [
  { label: "Distinctive", from: 0, to: 6, color: "#D9E7E4" },
  { label: "Moderate", from: 6, to: 7, color: "#BFE3DE" },
  { label: "Well balanced", from: 7, to: 8, color: "#8DD1C8" },
  { label: "Highly balanced", from: 8, to: 9, color: "#3A8F86" },
  { label: "Exceptional", from: 9, to: 10, color: "#0F766E" },
];

export function PrettyScaleExplainer({ report }: { report: FaceReport }) {
  const locale = useLocale();
  const t = (text: string, values?: Record<string, string>) => translateAttractivenessText(locale, text, values);
  const value = report.score / 10;
  const markerLabelTransform = value >= 9 ? "translateX(-50%)" : value <= 1 ? "translateX(50%)" : "translateX(0)";
  const parts = [
    { label: "Symmetry", value: report.symmetry, weight: SCORE_WEIGHTS.symmetry },
    { label: "Proportions", value: report.golden, weight: SCORE_WEIGHTS.golden },
    { label: "Thirds", value: report.thirds, weight: SCORE_WEIGHTS.thirds },
    { label: "Fifths", value: report.fifths, weight: SCORE_WEIGHTS.fifths },
    { label: "Eyes", value: report.eyes, weight: SCORE_WEIGHTS.eyes },
    { label: "Jaw", value: report.jaw, weight: SCORE_WEIGHTS.jaw },
  ].map((part) => ({ ...part, points: (part.value * part.weight) / 10 }));
  const maxPoints = Math.max(...parts.map((part) => part.weight * 10));
  return (
    <section className="space-y-5" aria-label={t("How the scale works")}>
      <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
        <span className="section-kicker !text-[10px]">{t("The scale")}</span>
        <h3 className="mt-1 font-heading text-[27px] leading-tight">{t("Where {score}/10 sits", { score: toTen(report.score) })}</h3>
        <div className="relative mt-7 pb-6" role="img" aria-label={t("Score {score} out of 10, in the {tier} band", { score: toTen(report.score), tier: t(tierFor(report.score)) })}>
          <div className="flex h-5 overflow-hidden rounded-full">
            {TIER_BANDS.map((band) => <div key={band.label} style={{ width: `${(band.to - band.from) * 10}%`, background: band.color }} />)}
          </div>
          <div className="absolute top-[-6px] -translate-x-1/2" style={{ left: `${value * 10}%` }}>
            <div className="mx-auto h-8 w-[3px] rounded bg-[#1b1b1e]" />
            <div style={{ transform: markerLabelTransform }} className="mt-0.5 w-max whitespace-nowrap rounded bg-[#1b1b1e] px-2 py-0.5 text-[11px] font-semibold text-white">{t("You · {score}", { score: toTen(report.score) })}</div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-3 text-[10px] text-[#514a50] sm:grid-cols-5 sm:gap-x-2">
          {TIER_BANDS.map((band) => (
            <div key={band.label} className="flex min-w-0 items-start gap-2">
              <span className="mt-0.5 h-3 w-1 shrink-0 rounded-full" style={{ background: band.color }} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block leading-[1.35]">{t(band.label === "Moderate" ? "Moderate band" : band.label)}</span>
                <span className="block font-mono text-[#0F766E]">{band.from}–{band.to}</span>
              </span>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[11px] leading-[1.8] text-[#514a50]">{t("The bands are labels for this tool's own calculation, not categories of people.")}</p>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
          <span className="section-kicker !text-[10px]">{t("How the number is built")}</span>
          <h3 className="mt-1 mb-5 font-heading text-[27px] leading-tight">{t("Points contributed")}</h3>
          <div className="space-y-3" role="img" aria-label={t("Points contributed: {dimensions}", { dimensions: parts.map((part) => `${t(part.label)} ${part.points.toFixed(2)}`).join(", ") })}>
            {parts.map((part) => (
              <div key={part.label} className="grid grid-cols-[84px_1fr_44px] items-center gap-3 text-[11px]">
                <span className="font-medium text-[#3e373d]">{t(part.label)}</span>
                <div className="relative h-3 overflow-hidden rounded-full bg-[#f0ece9]">
                  <div className="absolute inset-y-0 left-0 rounded-full bg-[#CFE6E2]" style={{ width: `${(part.weight * 10 / maxPoints) * 100}%` }} />
                  <div className="absolute inset-y-0 left-0 rounded-full bg-[#16877D]" style={{ width: `${(part.points / maxPoints) * 100}%` }} />
                </div>
                <span className="text-right font-mono text-[#0F766E]">{part.points.toFixed(2)}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[10px] leading-relaxed text-[#514a50]">{t("Light bar = the most a measurement can add (its weight: {weights}). Dark bar = what your photo earned. The points add up to {score}.", {
            weights: parts.map((part) => `${t(part.label)} ${Math.round(part.weight * 100)}%`).join(", "),
            score: toTen(report.score),
          })}</p>
        </div>

        <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
          <span className="section-kicker !text-[10px]">{t("Read this first")}</span>
          <h3 className="mt-1 font-heading text-[27px] leading-tight">{t("Why there's no true pretty scale")}</h3>
          <ul className="mt-4 space-y-3 text-[12px] leading-[1.8] text-[#58635f]">
            {[
              "Beauty standards differ between people, cultures and eras, so no single ruler exists.",
              "The reference values here (like a 1.48 length-to-width ratio) are an internal choice, not a scientific ideal.",
              "One photo captures one angle, lens, light and expression. Retake it and the number can move.",
              "Expression, charm, voice, style and kindness shape how people really see you, and none of that is in a photo.",
            ].map((text) => <li key={text} className="flex gap-2.5"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />{t(text)}</li>)}
          </ul>
          <p className="mt-4 rounded-md bg-[#EAF5F3] px-4 py-3 text-[11px] leading-[1.8] text-[#245e58]">{t("Use the score as a playful, repeatable measurement of selected proportions, and the graphs below to see which ones it comes from.")}</p>
        </div>
      </div>
    </section>
  );
}

export function AttractivenessExtras({ report, imageUrl, landmarks }: { report: FaceReport; imageUrl: string | null; landmarks: Landmark[] }) {
  const locale = useLocale();
  const t = (text: string, values?: Record<string, string>) => translateAttractivenessText(locale, text, values);
  const sorted = [...dimensionsOf(report)].sort((a, b) => b.value - a.value);
  return (
    <section className="space-y-5" aria-label={t("More about your photo reading")}>
      <div className="grid items-start gap-5 lg:grid-cols-[.9fr_1.1fr]">
        {imageUrl && <FaceCard report={report} imageUrl={imageUrl} landmarks={landmarks} />}
        <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
          <span className="section-kicker !text-[10px]">{t("Balance tier")}</span>
          <h3 className="mt-1 font-heading text-[27px] leading-tight">{t(tierFor(report.score))}</h3>
          <p className="mt-2 text-[12px] leading-[1.8] text-[#58635f]">{t("Your photo reading is {score}/10 across six measurements. This describes how closely selected proportions in this one photo sit to common reference values. It is not a verdict on how attractive you are.", { score: toTen(report.score) })}</p>
          <div className="mt-5 space-y-3">
            {sorted.map((dimension) => (
              <div key={dimension.label}>
                <div className="flex justify-between text-[11px]"><span className="font-medium text-[#3e373d]">{t(dimension.label)}</span><span className="font-mono text-[#0F766E]">{toTen(dimension.value)}</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#f0ece9]"><div className="h-full rounded-full bg-[#16877D]" style={{ width: `${dimension.value}%` }} /></div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[10px] leading-relaxed text-[#514a50]">{t("Strongest here: {best}. Most room to experiment: {lowest}.", { best: t(sorted[0].label), lowest: t(sorted[sorted.length - 1].label) })}</p>
        </div>
      </div>

      {imageUrl && <AgeRangeCard key={imageUrl} imageUrl={imageUrl} landmarks={landmarks} />}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
          <span className="section-kicker !text-[10px]">{t("Radar")}</span>
          <h3 className="mt-1 font-heading text-[27px] leading-tight">{t("Harmony profile")}</h3>
          <div className="mt-3"><HarmonyChart report={report} compact /></div>
        </div>
        <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
          <span className="section-kicker !text-[10px]">{t("Your ratios vs. reference")}</span>
          <h3 className="mt-1 mb-5 font-heading text-[27px] leading-tight">{t("Where you sit")}</h3>
          <Gauge label="Face length-to-width" display={report.faceRatio.toFixed(2)} value={report.faceRatio} min={1.1} max={1.8} band={[1.4, 1.56]} note="Shaded band is a common reference range; it is not a beauty target." />
          <Gauge label="Jaw-to-cheekbone" display={report.jawRatio.toFixed(2)} value={report.jawRatio} min={0.6} max={0.95} band={[0.72, 0.82]} note="Front-view jaw width compared with cheekbone width." />
          <Gauge label="Eye spacing" display={report.eyeSpacing.toFixed(2)} value={report.eyeSpacing} min={0.38} max={0.54} band={[0.43, 0.49]} note="Pupil distance as a fraction of face width." />
          {report.eyeGapToEyeWidth !== undefined && <Gauge label="Eye gap vs. eye width" display={report.eyeGapToEyeWidth.toFixed(2)} value={report.eyeGapToEyeWidth} min={0.7} max={1.4} band={[0.95, 1.15]} note="About 1.0 means the gap between the eyes equals one eye width." />}
          <Gauge label="Canthal tilt" display={`${report.tilt > 0 ? "+" : ""}${report.tilt.toFixed(1)}°`} value={report.tilt} min={-6} max={12} band={[0, 6]} note="Positive means the outer eye corners sit higher than the inner corners." />
        </div>
      </div>

      {report.facialThirds && (
        <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7">
          <span className="section-kicker !text-[10px]">{t("Facial thirds")}</span>
          <h3 className="mt-1 mb-5 font-heading text-[27px] leading-tight">{t("Upper, middle, lower")}</h3>
          <div className="space-y-4">
            <ThirdsBar label="Your photo" parts={report.facialThirds} />
            <ThirdsBar label="Common reference" parts={REFERENCE_THIRDS} />
          </div>
          <p className="mt-4 text-[10px] leading-relaxed text-[#514a50]">{t("Forehead landmark to brow line, brow line to nose base, and nose base to chin, normalized to this photo.")}</p>
        </div>
      )}
    </section>
  );
}
