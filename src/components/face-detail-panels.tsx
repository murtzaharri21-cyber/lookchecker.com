"use client";

import { useEffect, useRef } from "react";
import { AlertTriangle, Check, Scissors } from "lucide-react";
import { Gauge } from "@/components/attractiveness-extras";
import { toTen, type FaceReport, type Landmark, type SymmetryPair } from "@/lib/face-analysis";
import { translateAttractivenessText } from "@/lib/attractiveness-copy";
import { translateSymmetryText } from "@/lib/symmetry-copy";
import { useLocale } from "@/lib/use-locale";

const card = "rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-7";
const kicker = "section-kicker !text-[10px]";

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-lg border border-[#e0e9e6] bg-[#fbfcfb] p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[.1em] text-[#64716c]">{label}</p>
      <p className="mt-2 font-heading text-[26px] leading-tight text-[#1b1b1e]">{value}</p>
      <p className="mt-1.5 text-[11px] leading-[1.7] text-[#514a50]">{note}</p>
    </div>
  );
}

const barColor = (score: number) => (score >= 80 ? "#16877D" : score >= 65 ? "#d9a441" : "#d9695a");
const side = (value: number, left: string, right: string, level = 0.8) => (Math.abs(value) < level ? "level" : value > 0 ? right : left);

/** Draws the levelled face, plus left+left and right+right mirror composites, so you can see your own two halves. */
function MirrorTest({ imageUrl, landmarks }: { imageUrl: string; landmarks: Landmark[] }) {
  const original = useRef<HTMLCanvasElement>(null);
  const leftMirror = useRef<HTMLCanvasElement>(null);
  const rightMirror = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const image = new window.Image();
    image.onload = () => {
      if (cancelled || !original.current || !leftMirror.current || !rightMirror.current) return;
      const W = 360;
      const H = 440;
      const pts = landmarks.map((p) => ({ x: p.x * image.naturalWidth, y: p.y * image.naturalHeight }));
      const mid = (a: number, b: number) => ({ x: (pts[a].x + pts[b].x) / 2, y: (pts[a].y + pts[b].y) / 2 });
      const le = mid(33, 133);
      const re = mid(362, 263);
      const angle = Math.atan2(re.y - le.y, re.x - le.x);
      const origin = { x: (le.x + re.x) / 2, y: (le.y + re.y) / 2 };
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const aligned = (i: number) => {
        const dx = pts[i].x - origin.x;
        const dy = pts[i].y - origin.y;
        return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
      };
      const midlineX = [1, 4, 152, 168].reduce((total, i) => total + aligned(i).x, 0) / 4;
      const faceW = Math.max(Math.abs(aligned(454).x - aligned(234).x), 1);
      const s = (W * 0.6) / faceW;
      const Y0 = H * 0.38;

      const level = document.createElement("canvas");
      level.width = W;
      level.height = H;
      const lc = level.getContext("2d");
      if (!lc) return;
      lc.fillStyle = "#e6eae8";
      lc.fillRect(0, 0, W, H);
      lc.imageSmoothingQuality = "high";
      lc.setTransform(s * cos, -s * sin, s * sin, s * cos, W / 2 - s * midlineX - s * (cos * origin.x + sin * origin.y), Y0 + s * (sin * origin.x - cos * origin.y));
      lc.drawImage(image, 0, 0);
      lc.setTransform(1, 0, 0, 1, 0, 0);

      const show = (target: HTMLCanvasElement, paint: (ctx: CanvasRenderingContext2D) => void) => {
        target.width = W;
        target.height = H;
        const ctx = target.getContext("2d");
        if (ctx) paint(ctx);
      };
      show(original.current, (ctx) => {
        ctx.drawImage(level, 0, 0);
        ctx.strokeStyle = "rgba(141,209,200,.9)";
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(W / 2, 0);
        ctx.lineTo(W / 2, H);
        ctx.stroke();
      });
      show(leftMirror.current, (ctx) => {
        ctx.drawImage(level, 0, 0, W / 2, H, 0, 0, W / 2, H);
        ctx.save();
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(level, 0, 0, W / 2, H, 0, 0, W / 2, H);
        ctx.restore();
      });
      show(rightMirror.current, (ctx) => {
        ctx.drawImage(level, W / 2, 0, W / 2, H, W / 2, 0, W / 2, H);
        ctx.save();
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(level, W / 2, 0, W / 2, H, W / 2, 0, W / 2, H);
        ctx.restore();
      });
    };
    image.src = imageUrl;
    return () => { cancelled = true; };
  }, [imageUrl, landmarks]);

  const items: [React.RefObject<HTMLCanvasElement | null>, string, string][] = [
    [original, "Your photo, levelled", "Eye line made level, with the centre line shown."],
    [leftMirror, "Left side, mirrored", "The left half of the photo, doubled."],
    [rightMirror, "Right side, mirrored", "The right half of the photo, doubled."],
  ];
  return (
    <div className={card}>
      <span className={kicker}>Mirror test</span>
      <h3 className="mt-1 font-heading text-[27px] leading-tight">Your two halves, side by side</h3>
      <div className="mt-5 grid gap-4 sm:grid-cols-3" data-clarity-mask="True">
        {items.map(([ref, title, note]) => (
          <figure key={title}>
            <canvas ref={ref} role="img" aria-label={title} className="h-auto w-full rounded-lg border border-[#e0e9e6]" />
            <figcaption className="mt-2 text-[11px] font-semibold text-[#273330]">{title}<span className="block font-normal text-[#66716d]">{note}</span></figcaption>
          </figure>
        ))}
      </div>
      <p className="mt-4 text-[11px] leading-[1.8] text-[#514a50]">Every face looks a little different from side to side, so the two composites are never identical. Lighting from one side, a turned head and a tilted smile all change this picture. It is a visual aid, not a verdict.</p>
    </div>
  );
}

function Diverging({ value, range, label }: { value: number; range: number; label: string }) {
  const pos = Math.max(-1, Math.min(1, value / range));
  return (
    <div className="relative h-2 rounded-full bg-[#f0ece9]" role="img" aria-label={label}>
      <span className="absolute inset-y-[-2px] left-1/2 w-px bg-[#c9d6d2]" />
      <span className={`absolute inset-y-0 rounded-full ${Math.abs(value) < 0.8 ? "bg-[#16877D]" : "bg-[#d9a441]"}`} style={pos >= 0 ? { left: "50%", width: `${pos * 50}%` } : { right: "50%", width: `${-pos * 50}%` }} />
    </div>
  );
}

export function SymmetryDetail({ report, imageUrl, landmarks }: { report: FaceReport; imageUrl: string | null; landmarks: Landmark[] }) {
  const locale = useLocale();
  const t = (text: string, values?: Record<string, string | number>) => translateSymmetryText(locale, text, values);
  const detail = report.detail;
  if (!detail) return null;
  const sorted = [...detail.pairs].sort((a, b) => b.score - a.score);
  const best = sorted.slice(0, 2);
  const worst = sorted.slice(-2).reverse();
  const regionsSorted = [...detail.regions].sort((a, b) => b.score - a.score);
  const halfGap = detail.halfWidths.left - detail.halfWidths.right;
  const noseSide = side(detail.midlineShiftPercent.nose, "left", "right", 1);
  const notable = detail.pairs.filter((pair) => Math.abs(pair.heightPercent) >= 1.2 || Math.abs(pair.shiftPercent) >= 1.5).sort((a, b) => a.score - b.score).slice(0, 4);
  const conjunction = locale === "ja" || locale === "zh-CN" ? t("and") : locale === "ar-SA" ? ` ${t("and")}` : ` ${t("and")} `;
  const sentenceEnd = locale === "ja" || locale === "zh-CN" ? "。" : locale === "hi" ? "।" : ".";
  const sentenceSpace = locale === "ja" || locale === "zh-CN" ? "" : " ";
  const pairNames = (pairs: SymmetryPair[]) => pairs.map((pair) => t(pair.name)).join(conjunction);
  const describe = (pair: SymmetryPair) => {
    const parts: string[] = [];
    if (Math.abs(pair.heightPercent) >= 1.2) parts.push(t(pair.heightPercent > 0 ? "the left side sits slightly lower" : "the right side sits slightly lower"));
    if (Math.abs(pair.shiftPercent) >= 1.5) parts.push(t(pair.shiftPercent > 0 ? "the pair is shifted toward the right of centre" : "the pair is shifted toward the left of centre"));
    return t("{pair}: {details}.", { pair: t(pair.name), details: parts.join(conjunction) });
  };
  return (
    <section className="space-y-5" aria-label={t("Symmetry breakdown")}>
      <div className={card}>
        <span className={kicker}>{t("Alignment at a glance")}</span>
        <h3 className="mt-1 font-heading text-[27px] leading-tight">{t("What your symmetry reading is made of")}</h3>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label={t("Overall alignment")} value={`${toTen(report.symmetry)}/10`} note={t("Average of twelve left-right landmark pairs after levelling your eye line.")} />
          <Tile label={t("Nose tip vs. centre")} value={Math.abs(detail.midlineShiftPercent.nose) < 1 ? t("On centre") : `${Math.abs(detail.midlineShiftPercent.nose).toFixed(1)}% ${t(noseSide)}`} note={t("How far the nose tip sits from the midpoint of the face edges, as a share of face width.")} />
          <Tile label={t("Left vs. right half")} value={Math.abs(halfGap) < 2 ? t("Even") : t(halfGap > 0 ? "{value}% wider on the left" : "{value}% wider on the right", { value: Math.abs(halfGap).toFixed(1) })} note={t("Left half {left}% · right half {right}% of face width.", { left: detail.halfWidths.left.toFixed(0), right: detail.halfWidths.right.toFixed(0) })} />
          <Tile label={t("Head tilt")} value={`${Math.abs(detail.rollDegrees).toFixed(1)}°`} note={Math.abs(detail.rollDegrees) < 2 ? t("Your eye line was almost level.") : t(detail.rollDegrees > 0 ? "Corrected before measuring. Tilt toward the right." : "Corrected before measuring. Tilt toward the left.")} />
        </div>
      </div>

      {imageUrl && <MirrorTest imageUrl={imageUrl} landmarks={landmarks} />}

      <div className="grid items-start gap-5 lg:grid-cols-[.85fr_1.15fr]">
        <div className={card}>
          <span className={kicker}>{t("By feature")}</span>
          <h3 className="mt-1 mb-5 font-heading text-[27px] leading-tight">{t("Which areas line up best")}</h3>
          <div className="space-y-3.5" role="img" aria-label={t("Symmetry by feature: {features}", { features: detail.regions.map((region) => `${t(region.name)} ${toTen(region.score)}`).join(", ") })}>
            {regionsSorted.map((region) => (
              <div key={region.name}>
                <div className="flex justify-between text-[12px]"><span className="font-medium text-[#3e373d]">{t(region.name)}</span><span className="font-mono text-[#0F766E]">{toTen(region.score)}</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#f0ece9]"><div className="h-full rounded-full" style={{ width: `${region.score}%`, background: barColor(region.score) }} /></div>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-md bg-[#EAF5F3] px-4 py-3 text-[11px] leading-[1.8] text-[#245e58]">
            <p><strong className="font-semibold">{t("Most aligned:")}</strong> {pairNames(best)}{sentenceEnd}</p>
            <p className="mt-1"><strong className="font-semibold">{t("Largest difference:")}</strong> {pairNames(worst)}{sentenceEnd}{sentenceSpace}{t("Small differences like this are normal.")}</p>
          </div>
        </div>

        <div className={card}>
          <span className={kicker}>{t("Pair by pair")}</span>
          <h3 className="mt-1 font-heading text-[27px] leading-tight">{t("Where each pair sits")}</h3>
          <p className="mt-1 mb-4 text-[11px] text-[#66716d]">{t("Bars show the shift from the centre line (left column) and the height difference between sides (right column). Short bars near the middle mean well aligned.")}</p>
          <div className="grid grid-cols-[1fr_1fr_1fr_30px] items-center gap-x-3 text-[9px] font-semibold uppercase tracking-[.08em] text-[#64716c]"><span>{t("Pair")}</span><span>{t("Left ↔ right shift")}</span><span>{t("Higher ↔ lower")}</span><span className="text-right">{t("Score")}</span></div>
          <div className="mt-2 divide-y divide-[#eeeae5]">
            {detail.pairs.map((pair) => (
              <div key={pair.name} className="grid grid-cols-[1fr_1fr_1fr_30px] items-center gap-x-3 py-2.5 text-[11px]">
                <span className="font-medium text-[#3e373d]">{t(pair.name)}</span>
                <Diverging value={pair.shiftPercent} range={5} label={t("Horizontal shift ({pair}): {value} percent", { pair: t(pair.name), value: pair.shiftPercent })} />
                <Diverging value={pair.heightPercent} range={4} label={t("Height difference ({pair}): {value} percent", { pair: t(pair.name), value: pair.heightPercent })} />
                <span className="text-right font-mono text-[#0F766E]">{toTen(pair.score)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className={card}>
          <h3 className="font-heading text-[24px] leading-tight">{t("What your differences look like")}</h3>
          {notable.length ? <ul className="mt-3 space-y-2 text-[12px] leading-[1.8] text-[#4f5b58]">{notable.map((pair) => <li key={pair.name} className="flex gap-2.5"><span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#d9a441]" />{describe(pair)}</li>)}</ul> : <p className="mt-3 flex gap-2 text-[12px] leading-[1.8] text-[#4f5b58]"><Check size={15} className="mt-1 shrink-0 text-[#16877D]" />{t("No pair stood out. Your landmarks are closely aligned across the centre line in this photo.")}</p>}
          <p className="mt-4 text-[10px] leading-relaxed text-[#66716d]">{t("Left and right here mean the left and right of the photo, not of your body.")}</p>
        </div>
        <div className={card}>
          <h3 className="font-heading text-[24px] leading-tight">{t("Get a steadier reading")}</h3>
          <ul className="mt-3 space-y-2 text-[12px] leading-[1.8] text-[#4f5b58]">
            {["Look straight into the lens at eye height. A turned head shifts the nose and one cheek.", "Use soft light from the front. Side light makes one half look different.", "Relax your mouth. A half-smile pulls one mouth corner up.", "Scan two or three photos and compare. The same face varies a little each time."].map((tip) => <li key={tip} className="flex gap-2.5"><span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />{t(tip)}</li>)}
          </ul>
          <p className="mt-4 rounded-md bg-[#faf7f5] px-4 py-3 text-[11px] leading-relaxed text-[#514a50]">{t("Perfect symmetry does not exist in real faces, and slight asymmetry is normal. This reading says nothing about how you look to other people.")}</p>
        </div>
      </div>
    </section>
  );
}

const JAW_NOTES: Record<"Tapered" | "Balanced" | "Broad", string> = {
  Tapered: "Your jaw narrows noticeably toward the chin in this view, a V or heart-leaning outline.",
  Balanced: "Your jaw tapers moderately, sitting between narrow and wide in this front view.",
  Broad: "Your jaw stays wide toward the chin in this view, a squarer outline.",
};
const CHIN_NOTES: Record<"Pointed" | "Rounded" | "Broad", string> = {
  Pointed: "A narrower chin base.",
  Rounded: "A medium chin base.",
  Broad: "A wide, flat-leaning chin base.",
};const JAW_STYLE: Record<"Tapered" | "Balanced" | "Broad", { hair: string; beard: string; neck: string; glasses: string }> = {
  Tapered: { hair: "Layers or volume around the jaw and cheeks add width at the lower face.", beard: "If you like facial hair, a fuller line along the jaw adds width. Clean-shaven also suits.", neck: "Scoop, boat or wider necklines echo a softer jaw; V necks lengthen it.", glasses: "Slightly wider frames balance a narrower chin." },
  Balanced: { hair: "Most lengths work. Choose by texture and upkeep, not by jaw shape.", beard: "Short, medium or clean-shaven all keep your balanced outline.", neck: "Any neckline works; choose for comfort and occasion.", glasses: "Most frame shapes work. Choose what feels like you." },
  Broad: { hair: "Longer layers, side parts or soft fringes soften the lower outline if you want that effect.", beard: "A shorter, tapered beard narrows the look of the jaw; a defined edge keeps it angular.", neck: "V necks and open collars lengthen the lines of the face.", glasses: "Rounder or lighter frames soften angles; angular frames echo them." },
};

function JawSilhouette({ report }: { report: FaceReport }) {
  const detail = report.detail;
  if (!detail) return null;
  const { contour, levels, slope } = detail.jaw;
  const W = 320;
  const scale = 250;
  const ratio = report.faceRatio || 1.3;
  const ox = W / 2;
  const oy = 16;
  const px = (x: number) => ox + x * scale;
  const py = (y: number) => oy + y * ratio * scale;
  const lefts = contour.left.map((p) => `${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`);
  const rights = [...contour.right].reverse().map((p) => `${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`);
  const outline = [...lefts, `${px(contour.chin.x).toFixed(1)},${py(contour.chin.y).toFixed(1)}`, ...rights].join(" ");
  const height = py(contour.chin.y) + 30;
  const corner = 4;
  const labelLevels = [0, 4, 9];
  return (
    <svg viewBox={`0 0 ${W} ${height.toFixed(0)}`} className="mx-auto h-auto w-full max-w-[340px]" role="img" aria-label={`Front-view jaw outline. Jaw width at the corners is ${Math.round(levels[corner].width * 100)} percent of cheekbone width.`}>
      <polygon points={outline} fill="#EAF5F3" stroke="#0F766E" strokeWidth="2" strokeLinejoin="round" />
      {labelLevels.map((i) => {
        const l = contour.left[i];
        const r = contour.right[i];
        return (
          <g key={levels[i].label}>
            <line x1={px(l.x)} x2={px(r.x)} y1={py(l.y)} y2={py(r.y)} stroke="#8DD1C8" strokeDasharray="4 4" />
            <text x={px(r.x) + 6} y={py(r.y) + 3} fontSize="9" fill="#0F766E" fontFamily="IBM Plex Mono, monospace">{Math.round(levels[i].width * 100)}%</text>
            <text x={4} y={py(l.y) - 4} fontSize="9" fill="#716a71">{levels[i].label}</text>
          </g>
        );
      })}
      {[contour.left[corner], contour.right[corner]].map((p, index) => (
        <g key={index}>
          <line x1={px(p.x)} y1={py(p.y)} x2={px(contour.chin.x)} y2={py(contour.chin.y)} stroke="#d18a37" strokeWidth="2" />
          <circle cx={px(p.x)} cy={py(p.y)} r="3.5" fill="#d18a37" stroke="#fff" strokeWidth="1.5" />
        </g>
      ))}
      <text x={px(contour.left[corner].x) - 6} y={py(contour.left[corner].y) + 16} fontSize="9" fill="#a8671f" textAnchor="end" fontFamily="IBM Plex Mono, monospace">{slope.left}°</text>
      <text x={px(contour.right[corner].x) + 6} y={py(contour.right[corner].y) + 16} fontSize="9" fill="#a8671f" fontFamily="IBM Plex Mono, monospace">{slope.right}°</text>
    </svg>
  );
}

export function JawDetail({ report }: { report: FaceReport }) {
  const detail = report.detail;
  if (!detail) return null;
  const jaw = detail.jaw;
  const style = JAW_STYLE[jaw.tendency];
  const W = 300;
  const H = 120;
  const widths = jaw.levels.map((level) => level.width);
  const minW = Math.min(0.2, ...widths) - 0.02;
  const gx = (i: number) => 16 + (i / (widths.length - 1)) * (W - 32);
  const gy = (v: number) => 14 + (1 - (v - minW) / (1.04 - minW)) * (H - 36);
  const line = widths.map((v, i) => `${i ? "L" : "M"}${gx(i).toFixed(1)},${gy(v).toFixed(1)}`).join(" ");
  const slopeGap = Math.abs(jaw.slope.left - jaw.slope.right);
  const mouthOpen = report.qualityNotes?.some((note) => note.startsWith("Your mouth appears open"));
  return (
    <section className="space-y-5" aria-label="Jawline breakdown">
      <div className="grid items-start gap-5 lg:grid-cols-[.9fr_1.1fr]">
        <div className={card}>
          <span className={kicker}>Front-view outline</span>
          <h3 className="mt-1 font-heading text-[27px] leading-tight">Your jawline, traced</h3>
          <div className="mt-4"><JawSilhouette report={report} /></div>
          <p className="mt-3 text-center text-[10px] leading-relaxed text-[#66716d]">Dashed lines show width as a share of cheekbone width. Orange lines show the slope from each jaw corner to the chin.</p>
        </div>
        <div className={card}>
          <span className={kicker}>The measurements</span>
          <h3 className="mt-1 font-heading text-[27px] leading-tight">{jaw.tendency} jaw outline</h3>
          <p className="mt-2 text-[12px] leading-[1.8] text-[#58635f]">{JAW_NOTES[jaw.tendency]} {CHIN_NOTES[jaw.chinShape]}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Tile label="Jaw to cheekbone" value={report.jawRatio.toFixed(2)} note={`Jaw corners are ${Math.round(report.jawRatio * 100)}% as wide as your cheekbones. Index ${toTen(report.jaw)}/10.`} />
            <Tile label="Chin width" value={`${Math.round(jaw.chinWidth * 100)}%`} note={`${jaw.chinShape} chin base, as a share of cheekbone width.`} />
            <Tile label="Jawline slope" value={`${Math.round((jaw.slope.left + jaw.slope.right) / 2)}°`} note="Average angle from jaw corner to chin. Higher is a steeper, more V-shaped line." />
            <Tile label="Left vs. right jaw" value={jaw.asymmetryPercent < 1.5 ? "Even" : `${jaw.asymmetryPercent.toFixed(1)}% apart`} note={slopeGap < 4 ? "The two sides slope at a similar angle." : `The slopes differ by ${slopeGap}° between sides.`} />
          </div>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className={card}>
          <span className={kicker}>Taper profile</span>
          <h3 className="mt-1 font-heading text-[27px] leading-tight">How your face narrows</h3>
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 h-auto w-full" role="img" aria-label={`Face width from cheekbone to chin as a percent of cheekbone width: ${jaw.levels.map((level) => `${level.label} ${Math.round(level.width * 100)}`).join(", ")}`}>
            <path d={`${line} L${gx(widths.length - 1)},${H - 22} L${gx(0)},${H - 22} Z`} fill="#BFE3DE" fillOpacity=".5" />
            <path d={line} fill="none" stroke="#0F766E" strokeWidth="2.2" strokeLinejoin="round" />
            {widths.map((v, i) => <circle key={i} cx={gx(i)} cy={gy(v)} r="2.6" fill="#0F766E" />)}
            <text x={gx(0)} y={H - 8} fontSize="9" fill="#716a71">Cheekbone</text>
            <text x={gx(widths.length - 1)} y={H - 8} fontSize="9" fill="#716a71" textAnchor="end">Chin</text>
            <text x={gx(0) + 4} y={gy(widths[0]) - 6} fontSize="9" fill="#0F766E" fontFamily="IBM Plex Mono, monospace">100%</text>
            <text x={gx(widths.length - 1)} y={gy(widths[widths.length - 1]) - 6} fontSize="9" fill="#0F766E" textAnchor="end" fontFamily="IBM Plex Mono, monospace">{Math.round(widths[widths.length - 1] * 100)}%</text>
          </svg>
          <p className="mt-3 text-[10px] leading-relaxed text-[#66716d]">A steeper line means a more tapered jaw. A line that stays high toward the chin means a broader, squarer one.</p>
        </div>
        <div className={card}>
          <span className={kicker}>Where you sit</span>
          <h3 className="mt-1 mb-5 font-heading text-[27px] leading-tight">Against common ranges</h3>
          <Gauge label="Jaw-to-cheekbone width" display={report.jawRatio.toFixed(2)} value={report.jawRatio} min={0.6} max={0.98} band={[0.72, 0.84]} note="Below the band reads more tapered, above it broader. Neither is better." />
          <Gauge label="Jawline slope" display={`${Math.round((jaw.slope.left + jaw.slope.right) / 2)}°`} value={(jaw.slope.left + jaw.slope.right) / 2} min={20} max={60} band={[26, 42]} note="Angle of the line from jaw corner to chin tip in this front view." />
          <Gauge label="Chin width" display={`${Math.round(jaw.chinWidth * 100)}%`} value={jaw.chinWidth} min={0.1} max={0.42} band={[0.2, 0.3]} note="Width of the chin base relative to cheekbone width." />
        </div>
      </div>

      <div className={card}>
        <h3 className="flex items-center gap-2 font-heading text-[26px] leading-tight"><Scissors size={18} className="text-[#0F766E]" /> Styling ideas for this outline</h3>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {([["Hair", style.hair], ["Facial hair", style.beard], ["Necklines", style.neck], ["Glasses", style.glasses]] as const).map(([label, text]) => (
            <div key={label}><dt className="text-[10px] font-semibold uppercase tracking-[.1em] text-[#0F766E]">{label}</dt><dd className="mt-1.5 text-[12px] leading-[1.75] text-[#4f5b58]">{text}</dd></div>
          ))}
        </dl>
        <p className="mt-4 text-[11px] leading-relaxed text-[#66716d]">These are optional ideas for the outline measured in this photo. Personal taste and comfort come first.</p>
      </div>

      <div className="rounded-xl border border-[#dce7e4] bg-[#f4f8f6] p-5 text-[12px] leading-[1.8] text-[#58635f]">
        <p className="flex items-start gap-2"><AlertTriangle size={15} className="mt-1 shrink-0 text-[#d9a441]" /><span><strong className="font-semibold text-[#273330]">What a front photo can&apos;t show:</strong> the true jaw angle (gonial angle), how sharp the bone is, chin projection and depth, and the difference between bone, muscle and soft tissue. A jawline score from a selfie describes outline width, not strength or quality.{mouthOpen ? " Your mouth appears open in this photo, which drops the jaw and changes the readings. Close your mouth and retake for a steadier result." : ""}</span></p>
      </div>
    </section>
  );
}

function refGauge(locale: ReturnType<typeof useLocale>, label: string, value: number, min: number, max: number, band: [number, number], display: string, note: string, lowWord: string, highWord: string) {
  const t = (text: string, values?: Record<string, string>) => translateAttractivenessText(locale, text, values);
  const word = value < band[0] ? lowWord : value > band[1] ? highWord : "within the common range";
  return <Gauge key={label} label={t(label)} display={display} value={value} min={min} max={max} band={band} note={`${t(note)} ${t("Yours is {word}.", { word: t(word) })}`} />;
}

export function FeatureProfile({ report }: { report: FaceReport }) {
  const locale = useLocale();
  const t = (text: string) => translateAttractivenessText(locale, text);
  const detail = report.detail;
  if (!detail) return null;
  const f = detail.features;
  return (
    <section className={card} aria-label={t("Feature proportions")}>
      <span className={kicker}>{t("Feature by feature")}</span>
      <h3 className="mt-1 mb-5 font-heading text-[27px] leading-tight">{t("How your features relate")}</h3>
      <div className="grid gap-x-10 lg:grid-cols-2">
        <div>
          {refGauge(locale, "Eye width", f.eyeWidth, 0.14, 0.28, [0.18, 0.23], `${Math.round(f.eyeWidth * 100)}%`, "One eye as a share of face width.", "narrower", "wider")}
          {refGauge(locale, "Brow to upper lid", f.browToEye, 0.05, 0.2, [0.09, 0.14], `${(f.browToEye * 100).toFixed(1)}%`, "Gap between brow and eyelid as a share of face height.", "closer", "higher")}
          {refGauge(locale, "Nose width vs. eye gap", f.noseToEyeGap, 0.7, 1.4, [0.9, 1.1], f.noseToEyeGap.toFixed(2), "Nostril width compared with the space between your eyes.", "narrower", "wider")}
        </div>
        <div>
          {refGauge(locale, "Mouth width vs. pupils", f.mouthToPupils, 0.6, 1.2, [0.8, 1], f.mouthToPupils.toFixed(2), "Mouth corner to corner compared with pupil spacing.", "narrower", "wider")}
          {refGauge(locale, "Lower to upper lip", f.lipRatio, 0.8, 2.4, [1.3, 1.8], f.lipRatio.toFixed(2), "Thickness of the lower lip against the upper, in this photo.", "more even", "fuller on the bottom")}
          {refGauge(locale, "Lip line position", f.lipLine, 0.22, 0.5, [0.3, 0.4], `${Math.round(f.lipLine * 100)}%`, "How far down the nose-to-chin distance your mouth sits.", "higher", "lower")}
        </div>
      </div>
      <p className="mt-4 text-[10px] leading-relaxed text-[#66716d]">{t("Shaded bands are common ranges, not targets. Expression changes lip and brow readings, so keep a relaxed face for the steadiest result.")}</p>
    </section>
  );
}
