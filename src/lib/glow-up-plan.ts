import type { SkinReport } from "@/beauty-studio/lib/skin";
import type { FaceReport } from "@/lib/face-analysis";
import { toTen } from "@/lib/face-analysis";

export type GlowFocus = "all" | "skin" | "hair" | "makeup" | "style";
export type PlanArea = "Skin" | "Hair" | "Brows" | "Makeup" | "Style";

export type PlanTask = {
  id: string;
  area: PlanArea;
  title: string;
  detail: string;
  minutes: number;
  when: "Morning" | "Evening" | "Weekly";
  priority: number;
  core?: boolean;
};

export type Priority = { title: string; reason: string; action: string; score: number; area: PlanArea };
export type Swatch = { name: string; hex: string };

export type GlowPlan = {
  sensitive: boolean;
  priorities: Priority[];
  strengths: string[];
  daily: PlanTask[];
  weekly: PlanTask[];
  dailyMinutes: number;
  budget: number;
  minutesByArea: { area: PlanArea; minutes: number }[];
  hair: { styles: string[]; note: string; skip: boolean };
  makeup: { foundation: Swatch; lips: Swatch[]; blush: Swatch[]; eyes: Swatch[]; eyeTip: string };
  style: { palette: Swatch[]; metals: string; tips: string[] };
  weeks: { title: string; text: string }[];
};

const METRIC_ACTIONS: Record<string, { title: string; action: string }> = {
  even: { title: "Even out skin tone", action: "Wear sunscreen daily and add a morning vitamin C serum." },
  texture: { title: "Refine skin texture", action: "A gentle retinoid at night, introduced slowly, smooths texture over weeks." },
  redness: { title: "Calm redness", action: "Use a soothing niacinamide or azelaic-acid serum and keep products gentle." },
  oil: { title: "Balance shine", action: "Use a lightweight gel moisturizer and a gentle cleanser; avoid over-washing." },
  spots: { title: "Fade marks and spots", action: "Daily sunscreen is the main step; vitamin C can help marks fade." },
  dark: { title: "Brighten under-eyes", action: "Add an eye cream with caffeine, and notice whether sleep and hydration change the look." },
  lines: { title: "Soften fine lines", action: "Moisturize consistently, use sunscreen daily, and add a gentle retinoid at night." },
  radiance: { title: "Boost radiance", action: "Keep skin hydrated and consistent; a weekly gentle exfoliation can lift dullness." },
};

const EYE_TIPS: Record<string, string> = {
  Almond: "Almond eyes suit most eye looks. Follow your natural lash line, or smudge shadow slightly outward to lengthen.",
  Round: "For round eyes, a thin liner or darker shade pulled slightly past the outer corner lengthens the shape.",
  Elongated: "For elongated eyes, a soft, blended shade in the centre of the lid adds roundness. Keep liner light.",
};

const PALETTES: Record<SkinReport["undertone"], { palette: Swatch[]; tips: string[] }> = {
  Warm: {
    palette: [{ name: "Olive", hex: "#6b7040" }, { name: "Terracotta", hex: "#b35b43" }, { name: "Camel", hex: "#b88a56" }, { name: "Cream", hex: "#f1e6cf" }, { name: "Warm teal", hex: "#2f7a73" }],
    tips: ["Earthy, golden-based colours tend to feel harmonious with a warm undertone.", "Very icy pastels can look flat; try them near the face only if you like the effect."],
  },
  Cool: {
    palette: [{ name: "Navy", hex: "#24345c" }, { name: "Emerald", hex: "#1f7a5c" }, { name: "Plum", hex: "#6a3d55" }, { name: "Soft grey", hex: "#b4b8c2" }, { name: "Cool pink", hex: "#d98aa0" }],
    tips: ["Blue-based and jewel colours tend to feel harmonious with a cool undertone.", "Orange-leaning shades can feel harsh; test them in daylight before committing."],
  },
  Neutral: {
    palette: [{ name: "Dusty rose", hex: "#c48a8f" }, { name: "Sage", hex: "#8a9a7b" }, { name: "Charcoal", hex: "#3d3f45" }, { name: "Soft teal", hex: "#4f8a88" }, { name: "Mocha", hex: "#7d5a4e" }],
    tips: ["Muted, balanced colours work well with a neutral undertone.", "You can move between warm and cool shades; choose by how they feel on you."],
  },
};

const HAIR_NOTES: Record<string, string> = {
  "No hair": "No visible hair was detected, so the plan focuses on skin, brows and grooming. Hats, glasses and facial hair are optional style experiments.",
  "Short hair": "Short hair responds well to texture and small length changes. Ask a stylist how much length and upkeep you want.",
  "Long hair": "Long hair gives room to experiment with layers, partings and face-framing sections before cutting anything.",
  "Pulled back": "Your hair is tied or gathered back. Let it down in a photo to see its length, then experiment with partings and face-framing sections.",
};

function metricScore(skin: SkinReport, key: string): number {
  return skin.metrics.find((metric) => metric.key === key)?.score ?? 80;
}

function routineProduct(skin: SkinReport, step: string, fallback: string): string {
  return skin.routine.find((item) => item.step === step)?.product ?? fallback;
}

export function buildGlowPlan(face: FaceReport, skin: SkinReport, focus: GlowFocus, minutes: number): GlowPlan {
  const bias = (area: PlanArea) => {
    if (focus === "all") return 0;
    const wanted: Record<GlowFocus, PlanArea[]> = { all: [], skin: ["Skin"], hair: ["Hair"], makeup: ["Makeup", "Brows"], style: ["Style", "Hair"] };
    return wanted[focus].includes(area) ? 25 : 0;
  };
  const redness = metricScore(skin, "redness");
  const sensitive = redness < 55;
  const noHair = face.headHair?.length === "No hair";
  const hairLength = face.headHair?.length ?? "Short hair";

  const priorities: Priority[] = skin.metrics
    .filter((metric) => metric.score < 78 && METRIC_ACTIONS[metric.key])
    .map((metric) => ({
      title: METRIC_ACTIONS[metric.key].title,
      reason: `${metric.label} read ${toTen(metric.score)}/10 in this photo (${metric.value}).`,
      action: METRIC_ACTIONS[metric.key].action,
      score: 100 - metric.score + bias("Skin"),
      area: "Skin" as PlanArea,
    }));
  if (face.brow < 78) {
    priorities.push({ title: "Even out your brows", reason: `Brow alignment read ${toTen(face.brow)}/10 (the two brows sit at slightly different heights).`, action: "Brush brows up, fill only sparse gaps, and tidy stray hairs without changing your natural shape.", score: 100 - face.brow + bias("Brows"), area: "Brows" });
  }
  if (!noHair) {
    priorities.push({ title: `Style experiment: ${face.priority.toLowerCase()}`, reason: `This was your lowest of the six face-proportion readings, which makes it a good place to play, not a flaw.`, action: face.advice, score: 38 + bias("Hair"), area: "Hair" });
  }
  priorities.push({ title: `Try colours for your ${skin.undertone.toLowerCase()} undertone`, reason: `Your measured undertone reads ${skin.undertone.toLowerCase()} (${skin.depth.toLowerCase()} depth).`, action: "Test one palette colour near your face in daylight and keep the ones you love.", score: 32 + bias("Style") + bias("Makeup"), area: focus === "makeup" ? "Makeup" : "Style" });
  priorities.sort((a, b) => b.score - a.score);
  const top = priorities.slice(0, 3);

  const strengths: string[] = [`${face.bestFeature} (your strongest face-proportion reading)`];
  skin.metrics.filter((metric) => metric.score >= 80).sort((a, b) => b.score - a.score).slice(0, 2).forEach((metric) => strengths.push(`${metric.label} (${toTen(metric.score)}/10)`));

  const evening = (id: string, title: string, detail: string, mins: number, priority: number, core = false): PlanTask => ({ id, area: "Skin", title, detail, minutes: mins, when: "Evening", priority, core });
  const tasks: PlanTask[] = [
    evening("cleanse", "Cleanse", routineProduct(skin, "Cleanse", "Gentle pH-balanced cleanser"), 2, 1000, true),
    evening("moisturize", "Moisturize", routineProduct(skin, "Moisturize", "Lightweight lotion with ceramides"), 1, 999, true),
    { id: "spf", area: "Skin", title: "Sunscreen", detail: routineProduct(skin, "Protect", "Broad-spectrum SPF 50"), minutes: 1, when: "Morning", priority: 998, core: true },
  ];
  if (redness < 70) tasks.push(evening("calm", "Calm", routineProduct(skin, "Calm", "Niacinamide serum"), 1, 100 - redness + bias("Skin")));
  const toneNeed = 100 - Math.min(metricScore(skin, "even"), metricScore(skin, "spots"));
  if (toneNeed > 25) tasks.push({ id: "brighten", area: "Skin", title: "Brighten", detail: routineProduct(skin, "Brighten", "Vitamin C serum"), minutes: 1, when: "Morning", priority: toneNeed + bias("Skin"), });
  const renewNeed = 100 - Math.min(metricScore(skin, "texture"), metricScore(skin, "lines"));
  if (renewNeed > 25) {
    tasks.push(evening("renew", "Renew", sensitive ? "Introduce a gentle retinoid very slowly (one night a week) or wait until redness settles." : `${routineProduct(skin, "Renew", "Retinoid")} on 2–3 nights a week`, 1, renewNeed + bias("Skin") - (sensitive ? 20 : 0)));
  }
  if (metricScore(skin, "dark") < 75) tasks.push(evening("eye", "Eye care", routineProduct(skin, "Eye care", "Caffeine eye cream"), 1, 100 - metricScore(skin, "dark") + bias("Skin")));
  if (!noHair) tasks.push({ id: "hair", area: "Hair", title: "Style your hair", detail: `Try: ${face.hairstyles[0]}. ${HAIR_NOTES[hairLength] ?? ""}`.trim(), minutes: 3, when: "Morning", priority: 45 + bias("Hair") });
  tasks.push({ id: "makeup", area: "Makeup", title: "Optional quick look", detail: `Blend a touch of ${skin.suggestions.blush[0].name.toLowerCase()} blush and a ${skin.suggestions.lips[0].name.toLowerCase()} lip tint. Skip it any day you like.`, minutes: 4, when: "Morning", priority: 40 + bias("Makeup") });
  tasks.push({ id: "brows", area: "Brows", title: "Brow brush-up", detail: "Brush brows upward, fill sparse gaps lightly, then set with clear gel.", minutes: 2, when: "Morning", priority: Math.max(30, 100 - face.brow) + bias("Brows") });

  const core = tasks.filter((task) => task.core);
  const extras = tasks.filter((task) => !task.core).sort((a, b) => b.priority - a.priority);
  const daily: PlanTask[] = [...core];
  let used = core.reduce((total, task) => total + task.minutes, 0);
  for (const task of extras) {
    if (used + task.minutes <= minutes) { daily.push(task); used += task.minutes; }
  }
  const order = { Morning: 0, Evening: 1, Weekly: 2 } as const;
  daily.sort((a, b) => order[a.when] - order[b.when] || b.priority - a.priority);

  const weekly: PlanTask[] = [];
  const weeklyPool: PlanTask[] = [
    { id: "exfoliate", area: "Skin", title: "Gentle exfoliation", detail: "Once a week, use a mild exfoliant and skip it if skin feels tender.", minutes: 5, when: "Weekly", priority: sensitive ? 0 : 100 - Math.min(metricScore(skin, "texture"), metricScore(skin, "radiance")) + bias("Skin") },
    { id: "brow-tidy", area: "Brows", title: "Brow tidy", detail: "Remove strays only; keep your natural arch and growth.", minutes: 5, when: "Weekly", priority: 100 - face.brow + bias("Brows") },
    { id: "colour-test", area: "Style", title: "Colour test", detail: "Hold two palette colours near your face in daylight, and try the jewellery metal suggested for you. Keep the favourites.", minutes: 10, when: "Weekly", priority: 40 + bias("Style") },
    { id: "hair-experiment", area: "Hair", title: "Hair experiment", detail: noHair ? "Try a hat or glasses shape you like." : `Try a new styling technique, such as ${(face.hairstyles[1] ?? face.hairstyles[0]).toLowerCase()}, before committing to a cut.`, minutes: 10, when: "Weekly", priority: 42 + bias("Hair") },
    { id: "linen", area: "Skin", title: "Clean phone and pillowcase", detail: "A simple habit that keeps things touching your skin fresh.", minutes: 3, when: "Weekly", priority: 20 },
  ];
  weeklyPool.filter((task) => task.priority > 0).sort((a, b) => b.priority - a.priority).slice(0, 3).forEach((task) => weekly.push(task));

  const minutesByArea = (["Skin", "Hair", "Brows", "Makeup", "Style"] as PlanArea[])
    .map((area) => ({ area, minutes: daily.filter((task) => task.area === area).reduce((total, task) => total + task.minutes, 0) }))
    .filter((entry) => entry.minutes > 0);

  const topSkin = top.find((item) => item.area === "Skin");
  const weeks = [
    { title: "Week 1 · Foundation", text: "Do only the core steps: cleanse, moisturize and sunscreen. Take a baseline photo near a window, facing the camera." },
    { title: "Week 2 · Target", text: topSkin ? `Add one step for your top skin focus: ${topSkin.title.toLowerCase()}. Patch-test first and add one new product at a time.` : `Try your top focus: ${(top[0]?.title ?? "your routine").toLowerCase()}. Add only one change at a time.` },
    { title: "Week 3 · Look", text: noHair ? "Try one palette colour and one makeup or grooming experiment." : `Try one hair idea (${face.hairstyles[0].toLowerCase()}) and one palette colour. Keep what feels like you.` },
    { title: "Week 4 · Review", text: "Retake your photo in the same light and compare. Keep what helped, drop what did not, and rest if you want a break." },
  ];

  return {
    sensitive,
    priorities: top,
    strengths,
    daily,
    weekly,
    dailyMinutes: used,
    budget: minutes,
    minutesByArea,
    hair: { styles: face.hairstyles, note: HAIR_NOTES[hairLength] ?? "", skip: noHair },
    makeup: { foundation: skin.suggestions.foundation, lips: skin.suggestions.lips.slice(0, 3), blush: skin.suggestions.blush.slice(0, 3), eyes: skin.suggestions.eyes.slice(0, 3), eyeTip: EYE_TIPS[face.eyeShape] ?? EYE_TIPS.Almond },
    style: { palette: PALETTES[skin.undertone].palette, metals: skin.suggestions.metals, tips: PALETTES[skin.undertone].tips },
    weeks,
  };
}
