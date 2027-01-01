"use client";

import type { FaceAnalysis, Swatch } from "../lib/types";
import { FACE_SHAPE_ADVICE } from "../lib/looks";
import { Check, Sparkle, Wand } from "./icons";

interface Props {
  analysis: FaceAnalysis | null;
  onSwatch: (
    kind: "lip" | "lipLiner" | "blush" | "bronzer" | "shadow" | "brow" | "liner",
    hex: string,
  ) => void;
  onApplyMatch: () => void;
}

export default function AnalysisReport({
  analysis,
  onSwatch,
  onApplyMatch,
}: Props) {
  return (
    <section id="analysis" className="border-t border-[#e8efec] bg-[#F8F7F5]">
      <div className="mx-auto max-w-[1200px] scroll-mt-24 px-4 py-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-kicker">The reading</p>
            <h2 className="section-title mt-3">Your complexion &amp; color profile</h2>
          </div>
        </div>

        {!analysis ? (
          <div className="mt-10 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-[#E2E9E6] bg-white px-6 py-16 text-center">
            <span className="grid h-[52px] w-[52px] place-items-center rounded-xl border border-[#E2E9E6] bg-[#EAF5F3] text-[#0F766E]">
              <Sparkle className="size-6" />
            </span>
            <p className="font-heading text-2xl text-[#1b1b1e]">Your complexion reading awaits</p>
            <p className="max-w-md text-sm leading-relaxed text-[#68666c]">
              Add a selfie to estimate complexion depth and undertone, eye
              shape and spacing, brow shape, nose bridge, and face shape. The
              tool then suggests colors to explore.
            </p>
            <a
              href="#studio"
              className="mt-2 inline-flex h-11 items-center rounded-full bg-[#0F766E] px-6 text-sm font-semibold text-white transition hover:bg-[#115E59]"
            >
              Open the tool
            </a>
          </div>
        ) : (
          <div className="mt-10 grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
            <div className="rounded-2xl border border-[#E2E9E6] bg-white p-6">
              <div className="flex items-center gap-4">
                <span
                  className="size-20 shrink-0 rounded-full shadow-sm ring-4 ring-[#F8F7F5]"
                  style={{ background: analysis.tone.hex }}
                />
                <div>
                  <p className="font-heading text-3xl text-[#1b1b1e]">{analysis.tone.category}</p>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.13em] text-[#68666c]">
                    Estimated foundation shade
                  </p>
                  <p className="text-sm font-semibold text-[#0F766E]">{analysis.tone.foundation}</p>
                </div>
              </div>

              <div className="mt-6">
                <div className="flex items-center justify-between text-xs font-medium text-[#68666c]">
                  <span>Undertone</span>
                  <span className="font-semibold text-[#1b1b1e]">{analysis.undertoneLabel}</span>
                </div>
                <div className="relative mt-2 h-2 rounded-full bg-gradient-to-r from-[#E5A9B8] via-[#EBCDB4] to-[#D9A05B]">
                  <span
                    className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#1b1b1e] shadow"
                    style={{
                      left:
                        analysis.undertone === "cool"
                          ? "10%"
                          : analysis.undertone === "warm"
                            ? "90%"
                            : "50%",
                    }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between font-mono text-[9px] uppercase tracking-[0.14em] text-[#68666c]/70">
                  <span>Cool</span>
                  <span>Neutral</span>
                  <span>Warm</span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2">
                <Tile label="Face shape" value={capitalize(analysis.faceShape)} />
                <Tile label="Eye shape" value={analysis.eyeShapeLabel.replace(" eyes", "")} />
                <Tile label="Eye spacing" value={analysis.eyeSpacingLabel.replace(" spacing", "")} />
                <Tile
                  label="Eyebrows"
                  value={analysis.browShapeLabel.replace(" brow", "")}
                  dot={analysis.browHex}
                />
                <Tile label="Nose bridge" value={analysis.noseShapeLabel.replace(" bridge", "")} />
                <Tile label="Under-eyes" value={analysis.underEyeLabel} />
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[#68666c]">
                {FACE_SHAPE_ADVICE[analysis.faceShape]}
              </p>

              <div className="mt-5">
                <div className="flex justify-between text-xs font-medium text-[#68666c]">
                  <span>Color sample consistency</span>
                  <span className="tabular-nums">{Math.round(analysis.confidence * 100)}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#F8F7F5]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#9ccbc6] to-[#0F766E]"
                    style={{ width: `${analysis.confidence * 100}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[#68666c]/80">
                  Even, natural light gives the truest reading — shadows and
                  filters can shift the estimate.
                </p>
              </div>
            </div>

            <div className="flex flex-col rounded-2xl border border-[#E2E9E6] bg-white p-6">
              <p className="font-heading text-2xl text-[#1b1b1e]">Suggested color palette</p>
              <p className="mt-1 text-xs text-[#68666c]">
                Curated for {analysis.tone.category.toLowerCase()} skin with{" "}
                {analysis.undertoneLabel.toLowerCase()} undertones — tap any shade
                to try it on your photo.
              </p>
              <div className="mt-5 space-y-4">
                <PaletteRow label="Lips" swatches={analysis.palette.lips} onPick={(h) => onSwatch("lip", h)} />
                <PaletteRow label="Lip liner" swatches={analysis.palette.lipLiners} onPick={(h) => onSwatch("lipLiner", h)} />
                <PaletteRow label="Blush" swatches={analysis.palette.blushes} onPick={(h) => onSwatch("blush", h)} />
                <PaletteRow label="Bronzer" swatches={analysis.palette.bronzers} onPick={(h) => onSwatch("bronzer", h)} />
                <PaletteRow label="Eyeshadow" swatches={analysis.palette.shadows} onPick={(h) => onSwatch("shadow", h)} />
                <PaletteRow label="Eyeliner" swatches={analysis.palette.liners} onPick={(h) => onSwatch("liner", h)} />
                <PaletteRow label="Eyebrows" swatches={analysis.palette.brows} onPick={(h) => onSwatch("brow", h)} />
              </div>
              <div className="mt-auto pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E9E6] bg-[#F0F8F7] px-4 py-3.5">
                  <p className="text-sm font-medium text-[#1b1b1e]">
                    The suggested colors are based on estimated features for your {analysis.faceShape} face &amp;{" "}
                    {analysis.eyeShapeLabel.toLowerCase()}.
                  </p>
                  <button
                    onClick={onApplyMatch}
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0F766E] px-5 text-sm font-semibold text-white transition hover:bg-[#115E59]"
                  >
                    <Wand className="size-4" /> Try recommended makeup
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E9E6] bg-white p-6 lg:col-span-2">
              <p className="font-heading text-2xl text-[#1b1b1e]">Quick beauty takeaways</p>
              <ul className="mt-4 grid gap-3 md:grid-cols-2">
                {analysis.tips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed text-[#68666c]">
                    <Check className="mt-0.5 size-4 shrink-0 text-[#0F766E]" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function Tile({ label, value, dot }: { label: string; value: string; dot?: string }) {
  return (
    <div className="rounded-lg bg-[#F8F7F5] p-3">
      <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#68666c]">{label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#1b1b1e]">
        {dot && (
          <span
            className="size-3 shrink-0 rounded-full border border-white shadow-sm"
            style={{ background: dot }}
          />
        )}
        <span className="truncate">{value}</span>
      </p>
    </div>
  );
}

function PaletteRow({
  label,
  swatches,
  onPick,
}: {
  label: string;
  swatches: Swatch[];
  onPick: (hex: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-24 shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-[#68666c]">
        {label}
      </span>
      <div className="flex flex-wrap gap-2.5">
        {swatches.map((s) => (
          <button
            key={s.hex + s.name}
            onClick={() => onPick(s.hex)}
            title={`${s.name} — tap to try`}
            className="group flex flex-col items-center gap-1"
          >
            <span
              className="size-9 rounded-full border-2 border-white shadow-sm transition group-hover:scale-110"
              style={{ background: s.hex }}
            />
            <span className="max-w-16 truncate text-[9px] font-medium text-[#68666c]/80">{s.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}