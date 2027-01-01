"use client";

import type { FaceAnalysis } from "../lib/types";
import { FACE_SHAPE_ADVICE } from "../lib/looks";
import { ArrowRight, Droplet, Eye, Heart, Sparkle, Sun, Wand } from "./icons";

interface Props {
  analysis: FaceAnalysis | null;
}

export default function Tips({ analysis }: Props) {
  const steps = [
    {
      icon: Droplet,
      title: "Prep is the real magic",
      text: "Makeup sits best on loved skin: cleanse, a light moisturizer, then SPF. Give each layer a minute to sink in — glow starts underneath.",
    },
    {
      icon: Sparkle,
      title: "Match your base",
      text: analysis
        ? `The photo estimate suggests ${analysis.tone.category.toLowerCase()} skin with ${analysis.undertoneLabel.toLowerCase()} undertones — start near ${analysis.tone.foundation} and always swatch on your jawline in daylight.`
        : "Swatch foundation on your jawline, never your hand. The right shade disappears into your neck — that's the one.",
    },
    {
      icon: Sun,
      title: "Sculpt with light",
      text: analysis
        ? FACE_SHAPE_ADVICE[analysis.faceShape]
        : "Blush on the apples of your cheeks, a whisper of contour beneath the cheekbone, highlighter where light naturally lands.",
    },
    {
      icon: Eye,
      title: "Frame eyes & brows cleanly",
      text: analysis
        ? `For your ${analysis.eyeShapeLabel.toLowerCase()} and ${analysis.browShapeLabel.toLowerCase()}, sweep ${analysis.palette.shadows[0].name} above the lash line, add a soft ${analysis.palette.liners[0].name.toLowerCase()} flick, and feather brows lightly from arch to tail.`
        : "A soft taupe in the crease flatters everyone. Keep eyeliner fine near the inner corner and brush brows upward at the front for a natural ombré finish.",
    },
    {
      icon: Heart,
      title: "Lips in your key",
      text: analysis
        ? `Your undertone sings in ${analysis.palette.lips.slice(0, 3).map((s) => s.name).join(", ")}. Line, fill, blot, then dab gloss at the center for a plush finish.`
        : "Warm undertones glow in corals and terracotta; cool undertones shine in berries and rose; neutral can wear nearly everything.",
    },
    {
      icon: Wand,
      title: "Set it & own it",
      text: analysis
        ? `Mist to set, then finish with ${analysis.metals.toLowerCase()} jewelry and ${analysis.bestColors[0]} tones near your face. Confidence is the final layer — apply generously.`
        : "A setting mist melts powder into skin. Check your face in daylight, smile at yourself, and remember: confidence is the best product on the shelf.",
    },
  ];

  return (
    <section id="tips" className="mx-auto max-w-[1200px] scroll-mt-24 px-4 py-20 sm:px-8">
      <p className="section-kicker">The ritual</p>
      <h2 className="section-title mt-3">Six steps to your most beautiful everyday</h2>
      <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#68666c]">
        {analysis
          ? "These ideas use estimated features from your photo to tailor the examples and shade suggestions."
          : "Timeless guidance from the beauty counter. Add a photo to see examples tailored from the tool's feature and color estimates."}
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {steps.map((s, i) => (
          <div
            key={s.title}
            className="rounded-xl border border-[#E2E9E6] bg-white p-6 transition-colors hover:border-[#cce4e0]"
          >
            <div className="flex items-center justify-between">
              <span className="grid size-11 place-items-center rounded-xl border border-[#E2E9E6] bg-[#EAF5F3] text-[#0F766E]">
                <s.icon className="size-5" />
              </span>
              <span className="font-heading text-2xl italic text-[#0F766E]/50">0{i + 1}</span>
            </div>
            <p className="mt-4 font-heading text-xl text-[#1b1b1e]">{s.title}</p>
            <p className="mt-2 text-sm leading-relaxed text-[#68666c]">{s.text}</p>
          </div>
        ))}
      </div>

      <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#1b1b1e] p-8 text-white md:flex-row md:items-center md:p-10">
        <div>
          <p className="font-heading text-[28px] italic leading-snug md:text-3xl">
            “Beauty is a feeling, not a filter.”
          </p>
          <p className="mt-2 text-sm text-white/70">
            These suggestions are yours to adapt. Every version of your face is the
            right one.
          </p>
        </div>
        <a
          href="#studio"
          className="group inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[#0F766E] px-6 text-sm font-semibold text-white transition hover:bg-[#115E59]"
        >
          Back to the tool
          <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
        </a>
      </div>
    </section>
  );
}