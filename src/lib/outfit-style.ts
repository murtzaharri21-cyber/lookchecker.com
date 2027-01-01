import { NEUTRAL_COLORS, type OutfitAnalysis, type OutfitFinding } from "@/lib/outfit-analysis";

export type Occasion = "everyday" | "work" | "event" | "formal" | "outdoor";
export type Priority = "comfort" | "polished" | "expressive";
export type Weather = "mild" | "hot" | "cold" | "rain";
export type Undertone = "unknown" | "warm" | "cool" | "neutral";
export type OutfitContext = { occasion: Occasion; priority: Priority; weather: Weather; undertone: Undertone };

export type StyleDimension = { key: string; label: string; score: number | null; weight: number; note: string };
export type Suggestion = { kind: "Fix" | "Add" | "Swap" | "Layer"; title: string; detail: string; impact: number };
export type OutfitEvaluation = {
  overall: number;
  verdict: { label: string; tone: "good" | "fair" | "watch" };
  dimensions: StyleDimension[];
  formality: { outfit: number; target: number; outfitLabel: string; targetLabel: string; reasons: string[] };
  suggestions: Suggestion[];
  keeps: string[];
  photoNotes: string[];
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

const TARGET_FORMALITY: Record<Occasion, number> = { everyday: 0.35, work: 0.58, event: 0.62, formal: 0.85, outdoor: 0.28 };
const OCCASION_NAMES: Record<Occasion, string> = { everyday: "everyday plans", work: "work or study", event: "a social event", formal: "a formal occasion", outdoor: "an outdoor activity" };

const WEIGHTS: Record<Priority, Record<string, number>> = {
  comfort: { color: 0.15, contrast: 0.1, proportion: 0.15, complete: 0.2, cohesion: 0.15, occasion: 0.25 },
  polished: { color: 0.2, contrast: 0.2, proportion: 0.2, complete: 0.15, cohesion: 0.15, occasion: 0.1 },
  expressive: { color: 0.3, contrast: 0.2, proportion: 0.1, complete: 0.1, cohesion: 0.1, occasion: 0.2 },
};

export function formalityLabel(value: number): string {
  if (value < 0.28) return "Casual";
  if (value < 0.46) return "Smart casual";
  if (value < 0.66) return "Polished";
  return "Formal";
}

const find = (items: OutfitFinding[], ...labels: string[]) => items.filter((item) => labels.includes(item.label)).sort((a, b) => b.photoCoverage - a.photoCoverage)[0];
const name = (item: OutfitFinding) => `${item.colors[0] ?? "coloured"} ${item.label.toLowerCase()}`;
const isChromatic = (item: OutfitFinding) => !NEUTRAL_COLORS.has(item.colors[0] ?? "") && item.saturation >= 0.2 && item.lightness > 0.12 && item.lightness < 0.9;
const hueDistance = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

function hueClusters(items: OutfitFinding[]) {
  const clusters: { hue: number; items: OutfitFinding[] }[] = [];
  for (const item of items) {
    const near = clusters.find((cluster) => hueDistance(cluster.hue, item.hue) <= 25);
    if (near) near.items.push(item);
    else clusters.push({ hue: item.hue, items: [item] });
  }
  return clusters;
}

const ACCENTS: Record<Undertone, string> = {
  warm: "rust, olive or mustard",
  cool: "emerald, plum or cobalt",
  neutral: "dusty rose, sage or soft teal",
  unknown: "a muted teal, rust or dusty rose",
};

function estimateFormality(items: OutfitFinding[]) {
  let value = 0.42;
  const reasons: string[] = [];
  const dress = find(items, "Dress");
  const top = find(items, "Top");
  const lower = find(items, "Pants", "Skirt");
  const main = [dress, top, lower].filter((item): item is OutfitFinding => Boolean(item));
  if (dress) { value += 0.1; reasons.push("A dress reads a step dressier than separates"); }
  if (find(items, "Belt")) { value += 0.07; reasons.push("A belt adds a finished feel"); }
  if (find(items, "Scarf")) value += 0.03;
  if (find(items, "Hat")) { value -= 0.14; reasons.push("A hat leans casual"); }
  if (main.length && main.every((item) => NEUTRAL_COLORS.has(item.colors[0] ?? ""))) {
    const dark = main.reduce((sum, item) => sum + item.lightness, 0) / main.length < 0.3;
    value += dark ? 0.12 : 0.06;
    reasons.push(dark ? "Dark neutral colours read more formal" : "A neutral palette reads polished");
  }
  const chromatic = items.filter(isChromatic);
  if (hueClusters(chromatic).length >= 2) { value -= 0.1; reasons.push("Several bright colours read playful"); }
  if (chromatic.length && chromatic.reduce((sum, item) => sum + item.saturation, 0) / chromatic.length > 0.7) { value -= 0.06; reasons.push("Very saturated colour reads casual"); }
  const patterned = main.filter((item) => item.solidShare < 0.5).length;
  if (patterned) { value -= Math.min(2, patterned) * 0.06; reasons.push("Prints and patterns read more casual"); }
  if (main.length && main.every((item) => item.lightness > 0.75)) value -= 0.04;
  return { value: clamp(value, 0.1, 0.95), reasons };
}

export function evaluateOutfit(analysis: OutfitAnalysis, ctx: OutfitContext): OutfitEvaluation {
  const { items } = analysis;
  const dress = find(items, "Dress");
  const top = find(items, "Top");
  const lower = find(items, "Pants", "Skirt");
  const shoes = find(items, "Shoes");
  const accessories = items.filter((item) => ["Belt", "Bag", "Scarf", "Hat"].includes(item.label));
  const expressive = ctx.priority === "expressive";
  const suggestions: Suggestion[] = [];
  const keeps: string[] = [];
  const photoNotes: string[] = [];
  const dims: StyleDimension[] = [];
  const add = (key: string, label: string, score: number | null, note: string) => dims.push({ key, label, score: score === null ? null : round1(clamp(score, 0, 10)), weight: WEIGHTS[ctx.priority][key], note });
  const push = (kind: Suggestion["kind"], title: string, detail: string, impact: number) => suggestions.push({ kind, title, detail, impact });

  const chromatic = items.filter(isChromatic);
  const clusters = hueClusters(chromatic);
  const cropped = !shoes && Boolean(lower) && lower.bottomRow > 0.95;

  // --- colour harmony ---
  {
    let score: number;
    let note: string;
    if (!items.length) { score = 5; note = "No clothing colours were clear enough to compare."; }
    else if (clusters.length === 0) {
      score = expressive ? 7.4 : 8.4;
      note = "An all-neutral palette is safe and easy to wear.";
      if (expressive || ctx.priority === "polished") push("Add", "Add one accent colour", `Your palette is all neutral. A scarf, bag or shoes in ${ACCENTS[ctx.undertone]} adds personality without clashing.`, (10 - score) * WEIGHTS[ctx.priority].color + 0.4);
    } else if (clusters.length === 1) {
      score = 9.3;
      note = `One colour (${clusters[0].items[0].colors[0]}) leads over neutrals, a reliably balanced palette.`;
    } else if (clusters.length === 2) {
      const distance = hueDistance(clusters[0].hue, clusters[1].hue);
      const off = Math.min(Math.max(0, distance - 35), Math.abs(distance - 120), Math.abs(distance - 180));
      score = clamp(9.2 - off / 8, 5.5, 9.2);
      const [a, b] = [clusters[0].items[0], clusters[1].items[0]];
      if (distance <= 35) note = "Neighbouring colours (analogous) blend smoothly.";
      else if (Math.abs(distance - 180) <= 25) note = "Opposite colours (complementary) give strong, balanced contrast.";
      else if (Math.abs(distance - 120) <= 25) note = "Colours a third of the wheel apart (triadic) are lively but workable.";
      else note = "These two colours are neither neighbours nor opposites, so they can compete.";
      if (score < 8) push("Swap", "Calm the colour pairing", `The ${name(a)} and ${name(b)} compete a little. Swap one for a neutral (navy, grey, cream or denim), or keep ${a.saturation >= b.saturation ? name(a) : name(b)} as the hero and tone the other down.`, (10 - score) * WEIGHTS[ctx.priority].color + 0.3);
    } else {
      score = clamp(6.8 - 0.6 * (clusters.length - 3) + (expressive ? 0.8 : 0), 4.5, 8);
      note = `${clusters.length} different colours compete for attention.`;
      push("Fix", "Let one colour lead", `${clusters.length} colours are competing. Choose the one you love most as the hero and swap the rest for neutrals such as navy, grey, cream or denim.`, (10 - score) * WEIGHTS[ctx.priority].color + 0.5);
    }
    if (chromatic.length >= 2 && chromatic.reduce((sum, item) => sum + item.saturation, 0) / chromatic.length > 0.8) { score -= 0.6; note += " Very saturated colours together feel intense."; }
    if (clusters.length >= 2 && items.some((item) => NEUTRAL_COLORS.has(item.colors[0] ?? ""))) score = Math.min(9.4, score + 0.4);
    add("color", "Colour harmony", score, note);
  }

  // --- contrast ---
  {
    let score: number;
    let note: string;
    if (top && lower) {
      const difference = Math.abs(top.lightness - lower.lightness);
      const bothDark = top.lightness < 0.25 && lower.lightness < 0.25;
      if (difference < 0.06) { score = bothDark ? 7.6 : 6.8; note = bothDark ? "An all-dark, tone-on-tone look is classic and sleek." : "The top and bottom are almost the same lightness, so the look can read flat."; }
      else if (difference < 0.15) { score = 7.6; note = "Gentle contrast between the top and bottom."; }
      else if (difference <= 0.55) { score = 9; note = "Clear light-and-dark separation between top and bottom."; }
      else { score = 8.6; note = "Strong light-and-dark contrast makes a bold statement."; }
      if (score < 7.7 && !bothDark) push("Add", "Create more separation", `The ${name(top)} and ${name(lower)} are close in lightness. Swap one for a lighter or darker shade, add a contrasting layer, or define the waist with a belt.`, (10 - score) * WEIGHTS[ctx.priority].contrast);
    } else if (dress) { score = 8.2; note = "A one-piece dress needs no top-and-bottom contrast; shoes, a belt or a layer add definition."; }
    else { score = 6.8; note = "Only one main piece was clearly visible, so contrast could not be compared."; }
    add("contrast", "Contrast", score, note);
  }

  // --- proportion ---
  {
    let score: number | null = null;
    let note = "Needs both a top and a bottom clearly visible to judge proportion.";
    if (dress) { score = 8.4; note = "A one-piece dress has a naturally continuous line."; }
    else if (top && lower && !cropped) {
      const topHeight = Math.max(0.01, top.bottomRow - top.topRow);
      const lowerHeight = Math.max(0.01, lower.bottomRow - lower.topRow);
      const ratio = topHeight / (topHeight + lowerHeight);
      if (ratio >= 0.34 && ratio <= 0.52) { score = 9; note = "Top and bottom are in balanced proportion."; }
      else if (ratio > 0.52 && ratio <= 0.62) { score = 8; note = "The top is on the long side."; push("Fix", "Shorten the top visually", "Try a tuck or half-tuck, or choose higher-waisted bottoms, so the legs read longer.", (10 - score) * WEIGHTS[ctx.priority].proportion); }
      else if (ratio > 0.62) { score = 6.8; note = "The top is much longer than the bottom."; push("Fix", "Rebalance a long top", "Tuck the top in or use a high-waisted bottom, or add a belt, to bring the proportion closer to one-third top, two-thirds bottom.", (10 - score) * WEIGHTS[ctx.priority].proportion); }
      else if (ratio >= 0.28) { score = 8; note = "The top is slightly short against the bottom."; }
      else { score = 6.8; note = "The top is much shorter than the bottom."; push("Add", "Lengthen the upper half", "Add a longer layer or choose a mid-rise bottom so the top and bottom feel balanced.", (10 - score) * WEIGHTS[ctx.priority].proportion); }
    } else if (cropped) note = "The photo is cropped above the feet, so proportion was not scored.";
    add("proportion", "Proportion", score, note);
  }

  // --- completeness ---
  {
    const main = dress || (top && lower);
    const upperOnly = Boolean(top) && !lower && !dress;
    let score = main ? 7 : upperOnly ? 6.2 : top || lower ? 4.5 : 3;
    let note = main ? "A complete base outfit is visible." : upperOnly ? "Only your upper half is visible, so the full outfit couldn't be judged." : "Only part of an outfit is visible.";
    if (shoes) { score += 1.5; note += " Shoes are visible."; }
    else if (cropped) { score += 0.75; note += " Shoes are outside the photo."; }
    else if (main) { push("Add", "Show your footwear", `Shoes weren't visible. For ${OCCASION_NAMES[ctx.occasion]}, ${ctx.occasion === "formal" ? "polished closed shoes" : ctx.occasion === "work" ? "clean loafers, flats or smart trainers" : ctx.occasion === "outdoor" ? "sturdy, comfortable shoes suited to the activity" : "clean, comfortable shoes"} finish the look.`, 0.5); }
    score += Math.min(1, accessories.length * 0.5);
    if (accessories.length) note += ` Accessories add finish (${accessories.map((item) => item.label.toLowerCase()).join(", ")}).`;
    else if (ctx.priority === "polished" && main) push("Add", "Add one finishing detail", "A belt matched to your shoes, a watch, or a simple bag makes a polished outfit feel intentional.", (10 - clamp(score, 0, 10)) * WEIGHTS[ctx.priority].complete);
    add("complete", "Completeness", score, note);
  }

  // --- cohesion ---
  {
    const main = [dress, top, lower].filter((item): item is OutfitFinding => Boolean(item));
    const patterned = main.filter((item) => item.solidShare < 0.5);
    let score = 9.2 - 1.2 * Math.max(0, patterned.length - 1) - 0.6 * Math.max(0, clusters.length - 2) - (patterned.length && clusters.length >= 2 ? 0.8 : 0);
    score = clamp(score, 4.5, 9.6);
    let note = patterned.length ? `${patterned.length === 1 ? "One piece looks" : "Pieces look"} patterned or multi-coloured.` : "The main pieces look solid, which keeps the outfit calm and cohesive.";
    if (patterned.length >= 2) { note += " Two patterns can compete."; push("Fix", "Keep one pattern", `The ${name(patterned[0])} and ${name(patterned[1])} both look patterned. Let one be the star and switch the other to a solid, or mix a large pattern with a small one.`, (10 - score) * WEIGHTS[ctx.priority].cohesion); }
    add("cohesion", "Cohesion", score, note);
  }

  // --- occasion match ---
  const formality = estimateFormality(items);
  const target = TARGET_FORMALITY[ctx.occasion];
  {
    const gap = formality.value - target;
    const tolerance = expressive ? 10 : 13;
    const effective = ctx.occasion === "outdoor" ? Math.max(0, formality.value - 0.35) : Math.abs(gap);
    const score = clamp(10 - effective * tolerance, 3.5, 10);
    let note = `Reads as ${formalityLabel(formality.value).toLowerCase()}; ${OCCASION_NAMES[ctx.occasion]} calls for ${formalityLabel(target).toLowerCase()}.`;
    if (ctx.occasion === "outdoor") note = `Reads as ${formalityLabel(formality.value).toLowerCase()}. Outdoor plans favour practical pieces, which a photo cannot fully judge.`;
    if (gap < -0.12 && ctx.occasion !== "outdoor") {
      const guide: Record<Occasion, string> = {
        everyday: "Add one polished piece, such as a structured jacket or a belt.",
        work: "Swap casual pieces for a collared shirt or knit, tailored trousers or a skirt, and closed shoes.",
        event: "Add a blazer or a statement piece, and choose darker or richer colours.",
        formal: "Choose a tailored dark layer or dress, polished closed shoes and minimal accessories.",
        outdoor: "",
      };
      push("Swap", `Dress it up for ${OCCASION_NAMES[ctx.occasion]}`, guide[ctx.occasion], (10 - score) * WEIGHTS[ctx.priority].occasion);
    } else if (gap > 0.14 || (ctx.occasion === "outdoor" && gap > 0.07)) {
      push("Swap", `Dress it down for ${OCCASION_NAMES[ctx.occasion]}`, ctx.occasion === "outdoor" ? "Choose breathable, flexible pieces and practical shoes you can move in." : "Swap one formal piece for something relaxed, like trainers, a knit or rolled sleeves.", (10 - score) * WEIGHTS[ctx.priority].occasion);
    }
    add("occasion", "Occasion match", score, note);
  }

  // --- undertone ---
  if (ctx.undertone !== "unknown" && top && isChromatic(top)) {
    const warmHue = top.hue < 75 || top.hue >= 340;
    const coolHue = top.hue >= 170 && top.hue < 300;
    if ((ctx.undertone === "warm" && coolHue) || (ctx.undertone === "cool" && warmHue)) {
      push("Add", "Warm up or cool down near your face", `The ${name(top)} is a ${coolHue ? "cool" : "warm"} shade against your ${ctx.undertone} undertone. Bring a ${ctx.undertone} accent near your face, like a scarf or earrings, or try a shade closer to your undertone.`, 0.6);
    } else if ((ctx.undertone === "warm" && warmHue) || (ctx.undertone === "cool" && coolHue)) {
      keeps.push(`The ${name(top)} suits your ${ctx.undertone} undertone near your face.`);
    }
  }

  // --- weather ---
  const allDark = [dress, top, lower].filter((item): item is OutfitFinding => Boolean(item)).every((item) => item.lightness < 0.3);
  if (ctx.weather === "cold") {
    if (!find(items, "Scarf")) push("Layer", "Add a warm layer", "For cold weather, add a coat, a knit layer or a scarf. Thin layers trap warmth better than one thick piece.", 0.6);
  } else if (ctx.weather === "hot") {
    if (allDark && items.length) push("Swap", "Lighten up for the heat", "Dark colours absorb heat. Choose lighter shades in breathable fabrics such as cotton or linen.", 0.6);
  } else if (ctx.weather === "rain") {
    push("Layer", "Plan for rain", "Add a water-resistant outer layer and closed shoes with grip; darker hems and bags hide splashes better.", 0.5);
  }

  const dimensions = dims;
  const available = dimensions.filter((dimension) => dimension.score !== null);
  const totalWeight = available.reduce((sum, dimension) => sum + dimension.weight, 0) || 1;
  const overall = round1(available.reduce((sum, dimension) => sum + (dimension.score as number) * dimension.weight, 0) / totalWeight);
  const strong = available.filter((dimension) => (dimension.score as number) >= 9).map((dimension) => dimension.label);
  if (strong.length) keeps.unshift(`Working well: ${strong.join(", ").toLowerCase()}.`);

  if (items.length < 2) photoNotes.push("Fewer than two clothing pieces were clear. Stand back so your full outfit fits, with even light and a plain background.");
  if (!shoes && !cropped) photoNotes.push("Shoes were not visible. Include them to score the complete look.");
  if (cropped) photoNotes.push("The photo is cropped above the feet, so proportion and footwear were not fully scored.");
  photoNotes.push("Fabric, fit and exact shoe type cannot be seen from a photo, so use the fit checklist below for those.");

  suggestions.sort((a, b) => b.impact - a.impact);
  const verdict = overall >= 8.5 ? { label: "Well put together", tone: "good" as const } : overall >= 7.5 ? { label: "Looking good", tone: "good" as const } : overall >= 6.5 ? { label: "Nearly there", tone: "fair" as const } : { label: "Room to refine", tone: "watch" as const };

  return {
    overall,
    verdict,
    dimensions,
    formality: { outfit: formality.value, target, outfitLabel: formalityLabel(formality.value), targetLabel: formalityLabel(target), reasons: formality.reasons },
    suggestions: suggestions.slice(0, 6),
    keeps: keeps.slice(0, 4),
    photoNotes,
  };
}

export type OccasionGuide = { code: string; summary: string; dos: string[]; avoids: string[]; shoes: string; colours: string; fabrics: string; finishing: string; ideas: { title: string; pieces: string }[] };

export const OCCASION_GUIDES: Record<Occasion, OccasionGuide> = {
  everyday: {
    code: "Casual to smart casual",
    summary: "Comfort leads, with one considered detail so the outfit looks chosen rather than thrown on.",
    dos: ["Choose pieces you can move in all day", "Pick one hero item and keep the rest simple", "Layer so you can adjust to temperature"],
    avoids: ["Clothes that need constant adjusting", "Three or more competing colours", "Stiff shoes for a long day"],
    shoes: "Clean trainers, loafers or flat boots",
    colours: "Neutrals plus one accent",
    fabrics: "Cotton, denim, jersey, soft knits",
    finishing: "A watch, simple bag or a belt in a matching leather",
    ideas: [{ title: "Easy denim", pieces: "Straight jeans, plain tee, overshirt or light jacket, clean trainers" }, { title: "Soft neutrals", pieces: "Relaxed trousers, knit top, flat shoes, crossbody bag" }, { title: "Dress it casually", pieces: "Midi dress or shirt dress, denim jacket, white trainers" }],
  },
  work: {
    code: "Smart casual to business casual",
    summary: "Neat, comfortable and approachable, matched to your workplace or campus expectations.",
    dos: ["Check the dress code before you choose", "Pick well-fitting, pressed pieces", "Keep colours calm and easy to repeat"],
    avoids: ["Heavy logos or loud prints", "Worn, creased or stretched pieces", "Shoes that hurt on a commute"],
    shoes: "Loafers, clean low trainers, flats or ankle boots",
    colours: "Navy, grey, camel, white, soft blues",
    fabrics: "Cotton shirting, wool blends, crepe, structured knits",
    finishing: "A belt, a simple watch and a tidy bag",
    ideas: [{ title: "Classic shirt", pieces: "Collared shirt, tailored trousers, belt, loafers" }, { title: "Layered knit", pieces: "Fine knit, chinos or straight skirt, ankle boots" }, { title: "One-piece ease", pieces: "Shirt dress or wrap dress, light blazer, flats" }],
  },
  event: {
    code: "Smart casual to polished",
    summary: "A step above everyday: richer colours, better finishing, and still easy to sit, stand and dance in.",
    dos: ["Check the venue and time of day", "Choose one statement piece", "Test that you can sit and move comfortably"],
    avoids: ["Matching the host's likely outfit", "Brand-new shoes you haven't walked in", "Overloading with accessories"],
    shoes: "Heeled or flat dress shoes, polished boots or smart loafers",
    colours: "Deeper or richer tones, one metallic or bold accent",
    fabrics: "Satin, crepe, velvet, fine knits, tailored cotton",
    finishing: "Statement jewellery or a pocket square, with one focal point only",
    ideas: [{ title: "Blazer night", pieces: "Dark trousers, silk-feel top, blazer, polished shoes" }, { title: "Dress up", pieces: "Midi or wrap dress, tailored coat, clutch, heeled sandals" }, { title: "Smart separates", pieces: "Dark shirt, tailored trousers, belt, leather boots" }],
  },
  formal: {
    code: "Formal",
    summary: "Tailored, restrained and well finished. Follow the invitation's dress code over trends.",
    dos: ["Choose tailored fit and structured fabric", "Keep colours dark or classic", "Polish shoes and press every piece"],
    avoids: ["Casual denim or trainers", "Very short or very tight fits", "Loud prints or novelty details"],
    shoes: "Polished leather shoes, pumps or formal flats",
    colours: "Black, navy, charcoal, deep jewel tones, white",
    fabrics: "Wool, crepe, silk, satin, fine tailoring",
    finishing: "Minimal jewellery, a belt matching shoes, a structured clutch or bag",
    ideas: [{ title: "Tailored suit", pieces: "Two-piece suit, crisp shirt, tie or scarf, leather shoes" }, { title: "Evening dress", pieces: "Floor or midi dress, wrap or coat, heels, small clutch" }, { title: "Modern formal", pieces: "Tailored trousers, silk shirt or knit, blazer, polished shoes" }],
  },
  outdoor: {
    code: "Practical and weather-ready",
    summary: "Function first: layers you can adjust, shoes with grip and fabrics that handle the conditions.",
    dos: ["Check the forecast and plan three thin layers", "Choose shoes made for the surface", "Pack sun or rain protection"],
    avoids: ["Cotton next to skin in cold or wet weather", "New shoes on a long walk", "Restrictive clothing"],
    shoes: "Trail shoes, sturdy trainers or boots suited to the activity",
    colours: "Earth tones or bright layers for visibility",
    fabrics: "Quick-dry synthetics, merino, fleece, water-resistant shells",
    finishing: "A cap or hat, sunglasses and a small pack",
    ideas: [{ title: "Walk day", pieces: "Quick-dry top, flexible trousers, light fleece, walking shoes" }, { title: "Cool and damp", pieces: "Base layer, fleece, shell jacket, waterproof shoes" }, { title: "Warm and sunny", pieces: "Breathable tee, light shorts or trousers, cap, sturdy sandals or trainers" }],
  },
};

export const FIT_CHECKS: [string, string][] = [
  ["Shoulders", "The seam should sit at the edge of your shoulder, not hanging down or pulling up."],
  ["Sleeves", "Sleeves should end at the wrist bone; shirt cuffs show about a centimetre under a jacket."],
  ["Waist and rise", "You should sit, bend and breathe without the waistband digging in or sliding down."],
  ["Trouser length", "Hems should skim the top of your shoes with a slight break, or sit cleanly at the ankle."],
  ["Top length", "Tucked pieces should stay in when you raise your arms; untucked pieces end around mid-hip."],
  ["Movement", "Walk, sit and reach before you leave. If you keep adjusting it, it isn't the right outfit for today."],
];

export const COLOUR_PAIRS: { name: string; a: string; b: string; note: string }[] = [
  { name: "Navy + camel", a: "#1f2a44", b: "#b88a56", note: "Classic and warm" },
  { name: "Black + white", a: "#1b1b1e", b: "#f4f1ea", note: "Crisp and sharp" },
  { name: "Olive + cream", a: "#6b7040", b: "#efe6d0", note: "Soft and earthy" },
  { name: "Grey + burgundy", a: "#8a8d93", b: "#7a2a3a", note: "Rich and calm" },
  { name: "Denim + white", a: "#4d6a8f", b: "#f6f6f3", note: "Fresh and easy" },
  { name: "Charcoal + sage", a: "#3d3f45", b: "#8a9a7b", note: "Quiet and modern" },
];
