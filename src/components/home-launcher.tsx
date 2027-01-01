"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Aperture,
  ArrowUpRight,
  Blend,
  Droplets,
  Eye,
  FlipHorizontal2,
  Grid3x3,
  Heart,
  Palette,
  Ratio,
  ScanFace,
  Scissors,
  Shirt,
  Sparkles,
  Sun,
  UnfoldHorizontal,
  Wand2,
} from "lucide-react";
import { Button, Glass } from "@/components/liquid";
import { useRouter } from "next/navigation";
import { LocalizedToolName } from "@/components/localized-tool-name";
import { ToolText } from "@/components/tool-text";
import { tools } from "@/lib/site-data";

const toolIcons: Record<string, LucideIcon> = {
 "face-shape": ScanFace,
 attractiveness: Sparkles,
 symmetry: UnfoldHorizontal,
 "golden-ratio": Ratio,
 "jawline-score": Aperture,
 "canthal-tilt": Eye,
 "eye-shape": Eye,
 "facial-ratios": Grid3x3,
 "hairstyle-finder": Scissors,
 "hairstyle-try-on": Wand2,
 "makeup-suggestions": Palette,
 "full-dress-check": Shirt,
 "skin-analysis": Droplets,
 "pretty-scale": Heart,
 "glow-up": Sun,
 "eyebrow-mapping": Blend,
 "true-mirror": FlipHorizontal2,
};

const toolIconColors: Record<string, { color: string; backgroundColor: string }> = {
  attractiveness: { color: "#0F766E", backgroundColor: "#EAF5F3" },
  "face-shape": { color: "#397F78", backgroundColor: "#E9F3F0" },
  symmetry: { color: "#526F9A", backgroundColor: "#EDF1F8" },
  "golden-ratio": { color: "#9A6A25", backgroundColor: "#F7F1E5" },
  "jawline-score": { color: "#986071", backgroundColor: "#F6EDF0" },
  "facial-ratios": { color: "#70619C", backgroundColor: "#F0EDF7" },
  "canthal-tilt": { color: "#46788B", backgroundColor: "#EAF2F5" },
  "eye-shape": { color: "#4A7A91", backgroundColor: "#EAF2F5" },
  "eyebrow-mapping": { color: "#93634F", backgroundColor: "#F5EEE9" },
  "pretty-scale": { color: "#A05F79", backgroundColor: "#F6EDF1" },
  "hairstyle-try-on": { color: "#795E98", backgroundColor: "#F0EDF6" },
  "hairstyle-finder": { color: "#4F7B5C", backgroundColor: "#EDF3ED" },
  "makeup-suggestions": { color: "#A35E7B", backgroundColor: "#F6EDF1" },
  "skin-analysis": { color: "#397E79", backgroundColor: "#EAF4F2" },
  "glow-up": { color: "#9B702F", backgroundColor: "#F6F1E7" },
  "full-dress-check": { color: "#526D95", backgroundColor: "#EDF1F7" },
  "true-mirror": { color: "#397A80", backgroundColor: "#EAF3F3" },
};

const groups = [
  {
    title: "Scan",
    copyKey: "toolGroupScan",
    slugs: ["attractiveness", "face-shape", "symmetry", "golden-ratio", "jawline-score", "facial-ratios", "canthal-tilt", "eye-shape", "eyebrow-mapping", "pretty-scale"],
  },
  {
    title: "Style",
    copyKey: "toolGroupStyle",
    slugs: ["hairstyle-try-on", "hairstyle-finder", "makeup-suggestions", "skin-analysis", "glow-up", "full-dress-check"],
  },
  {
    title: "Live",
    copyKey: "toolGroupLive",
    slugs: ["true-mirror"],
  },
] as const;

const shortcuts = [
  { href: "/tools/attractiveness", label: "Attractiveness", labelKey: "shortcutAttractiveness", hint: "Photo scan", hintKey: "shortcutPhotoScan", filled: true },
  { href: "/tools/full-analysis", label: "Full report", labelKey: "shortcutFullReport", hint: "All scores", hintKey: "shortcutAllScores", filled: false },
  { href: "/tools/face-shape", label: "Face shape", labelKey: "shortcutFaceShape", hint: "Hair & frames", hintKey: "shortcutHairFrames", filled: false },
  { href: "/beauty-studio", label: "Beauty Studio", labelKey: "shortcutBeautyStudio", hint: "Try looks", hintKey: "shortcutTryLooks", filled: false },
] as const;

export function HomeLauncher() {
  const router = useRouter();
  const bySlug = Object.fromEntries(tools.map((tool) => [tool.slug, tool]));

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {shortcuts.map((item) => (
          <button
            key={item.href}
            type="button"
            className="group min-w-0 rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2"
            onClick={() => router.push(item.href)}
          >
            <Glass className={`flex min-h-[112px] h-full flex-col justify-between gap-5 rounded-2xl border p-4 shadow-[0_8px_24px_rgba(27,40,36,.04)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-[0_14px_30px_rgba(27,40,36,.09)] sm:min-h-[124px] sm:p-5 ${item.filled ? "border-[#0F766E] bg-[#0F766E] text-white group-hover:bg-[#115E59]" : "border-[#E2E9E6] bg-white text-[var(--lg-foreground)] group-hover:border-[#9CCBC6]"}`}>
              <span className={`font-heading text-[19px] leading-tight sm:text-[21px] ${item.filled ? "text-white" : "text-[var(--lg-foreground)]"}`}>
                <ToolText copyKey={item.labelKey}>{item.label}</ToolText>
              </span>
              <span className={`text-[11px] font-medium tracking-[.02em] ${item.filled ? "text-white/75" : "text-[var(--lg-muted)]"}`}>
                <ToolText copyKey={item.hintKey}>{item.hint}</ToolText>
              </span>
            </Glass>
          </button>
        ))}
      </div>

      {groups.map((group) => (
        <section key={group.title} aria-labelledby={`group-${group.title}`}>
          <h2 id={`group-${group.title}`} className="mb-4 flex items-center gap-3 px-1 text-[11px] font-semibold uppercase tracking-[.16em] text-[#0F766E]">
            <span><ToolText copyKey={group.copyKey}>{group.title}</ToolText></span>
            <span className="h-px flex-1 bg-[#E2E9E6]" aria-hidden="true" />
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {group.slugs.map((slug) => {
              const tool = bySlug[slug];
              if (!tool) return null;
              const Icon = toolIcons[slug] ?? ScanFace;
              const iconStyle = toolIconColors[slug] ?? { color: "#0F766E", backgroundColor: "#EAF5F3" };
              return (
                <Link key={slug} href={`/tools/${slug}`} className="group block h-full min-w-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2">
                  <Glass className="relative flex min-h-[148px] h-full flex-col justify-between gap-5 overflow-hidden rounded-2xl border border-[#E2E9E6] bg-white p-4 shadow-[0_8px_24px_rgba(27,40,36,.035)] transition-all duration-200 group-hover:-translate-y-1 group-hover:border-[#9CCBC6] group-hover:shadow-[0_16px_34px_rgba(15,118,110,.12)] sm:min-h-[160px] sm:p-5">
                    <span
                      className="grid size-11 shrink-0 place-items-center rounded-[14px]"
                      style={iconStyle}
                      aria-hidden="true"
                    >
                      <Icon size={19} strokeWidth={1.8} />
                    </span>
                    <span className="flex min-w-0 items-end justify-between gap-2">
                      <span className="min-w-0 font-heading text-[16px] font-medium leading-[1.2] text-[var(--lg-foreground)] sm:text-[17px]">
                        <LocalizedToolName slug={slug} fallback={tool.title} />
                      </span>
                      <ArrowUpRight size={15} strokeWidth={1.8} className="mb-0.5 shrink-0 text-[#9AA7A2] transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#0F766E]" aria-hidden="true" />
                    </span>
                  </Glass>
                </Link>
              );
            })}
          </div>
        </section>
      ))}

      <div className="flex justify-center pt-1">
        <Button variant="glass" onClick={() => router.push("/tools")}>
          <ToolText copyKey="allTools">See all tools</ToolText>
        </Button>
      </div>
    </div>
  );
}
