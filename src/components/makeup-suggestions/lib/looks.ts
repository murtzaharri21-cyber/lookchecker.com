import type {
  BrowShape,
  EyeShape,
  EyeSpacing,
  FaceAnalysis,
  FaceShape,
  FeatureSuggestion,
  LipShape,
  LookPreset,
  MakeupSettings,
  NoseShape,
  OccasionMode,
  Palette,
  Swatch,
  UnderEyeState,
  Undertone,
} from "./types";

/* ---------------- color math ---------------- */

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const v = parseInt(h, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((v) =>
        Math.round(Math.min(255, Math.max(0, v)))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.min(1, Math.max(0, a))})`;
}

export function mixHex(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(
    A[0] + (B[0] - A[0]) * t,
    A[1] + (B[1] - A[1]) * t,
    A[2] + (B[2] - A[2]) * t,
  );
}

export const darken = (hex: string, f: number) => mixHex(hex, "#000000", 1 - f);
export const lighten = (hex: string, t: number) => mixHex(hex, "#ffffff", t);

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/* ---------------- settings ---------------- */

export const ZERO_SETTINGS: MakeupSettings = {
  lipColor: "#C08081",
  lip: 0,
  lipLinerColor: "#8C4A52",
  lipLiner: 0,
  gloss: 0,
  blushColor: "#E8A398",
  blush: 0,
  bronzerColor: "#B87A4E",
  bronzer: 0,
  shadowColor: "#A08B80",
  shadow: 0,
  shimmer: 0,
  linerColor: "#261915",
  liner: 0,
  mascara: 0,
  browColor: "#4A372D",
  brow: 0,
  concealer: 0,
  smooth: 0,
  glow: 0,
  contour: 0,
  noseContour: 0,
  freckles: 0,
};

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeSettings(input: unknown): MakeupSettings | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const num = (k: keyof MakeupSettings, fallback = 0) => {
    const v = raw[k];
    return typeof v === "number" && Number.isFinite(v) ? clamp01(v) : fallback;
  };
  const col = (k: keyof MakeupSettings, fallback: string) => {
    const v = raw[k];
    return typeof v === "string" && HEX_RE.test(v) ? v : fallback;
  };
  return {
    lipColor: col("lipColor", ZERO_SETTINGS.lipColor),
    lip: num("lip"),
    lipLinerColor: col("lipLinerColor", ZERO_SETTINGS.lipLinerColor),
    lipLiner: num("lipLiner"),
    gloss: num("gloss"),
    blushColor: col("blushColor", ZERO_SETTINGS.blushColor),
    blush: num("blush"),
    bronzerColor: col("bronzerColor", ZERO_SETTINGS.bronzerColor),
    bronzer: num("bronzer"),
    shadowColor: col("shadowColor", ZERO_SETTINGS.shadowColor),
    shadow: num("shadow"),
    shimmer: num("shimmer"),
    linerColor: col("linerColor", ZERO_SETTINGS.linerColor),
    liner: num("liner"),
    mascara: num("mascara"),
    browColor: col("browColor", ZERO_SETTINGS.browColor),
    brow: num("brow"),
    concealer: num("concealer"),
    smooth: num("smooth"),
    glow: num("glow"),
    contour: num("contour"),
    noseContour: num("noseContour"),
    freckles: num("freckles"),
  };
}

/* ---------------- preset looks ---------------- */

export const PRESETS: LookPreset[] = [
  {
    id: "bare-glow",
    name: "Bare Glow",
    tagline: "Your skin, softly perfected & fresh",
    settings: {
      lipColor: "#C98A80", lip: 0.34, lipLinerColor: "#9A625B", lipLiner: 0.22, gloss: 0.48,
      blushColor: "#F0A48E", blush: 0.32,
      bronzerColor: "#C28B62", bronzer: 0.24,
      shadowColor: "#C9A88C", shadow: 0.18, shimmer: 0.32,
      linerColor: "#3D2B24", liner: 0.12, mascara: 0.36,
      browColor: "#4A372D", brow: 0.28,
      concealer: 0.42, smooth: 0.42, glow: 0.5, contour: 0.14, noseContour: 0.12, freckles: 0,
    },
  },
  {
    id: "clean-dew",
    name: "Clean Girl Dew",
    tagline: "Feathered brows, bright under-eyes & sun-kissed freckles",
    settings: {
      lipColor: "#D68A82", lip: 0.38, lipLinerColor: "#A6625B", lipLiner: 0.35, gloss: 0.64,
      blushColor: "#F29D87", blush: 0.44,
      bronzerColor: "#C5895C", bronzer: 0.34,
      shadowColor: "#C7A38B", shadow: 0.16, shimmer: 0.42,
      linerColor: "#3B2820", liner: 0.18, mascara: 0.48,
      browColor: "#4A372D", brow: 0.42,
      concealer: 0.55, smooth: 0.38, glow: 0.62, contour: 0.12, noseContour: 0.14, freckles: 0.45,
    },
  },
  {
    id: "soft-glam",
    name: "Soft Glam",
    tagline: "Rosy mauve, diffused & romantic",
    settings: {
      lipColor: "#B76E79", lip: 0.62, lipLinerColor: "#854550", lipLiner: 0.46, gloss: 0.36,
      blushColor: "#E59AA4", blush: 0.44,
      bronzerColor: "#B57A56", bronzer: 0.28,
      shadowColor: "#9C7F84", shadow: 0.48, shimmer: 0.44,
      linerColor: "#2C1E1B", liner: 0.48, mascara: 0.56,
      browColor: "#4A372D", brow: 0.42,
      concealer: 0.48, smooth: 0.44, glow: 0.42, contour: 0.32, noseContour: 0.28, freckles: 0,
    },
  },
  {
    id: "sculpted-latte",
    name: "Sculpted Latte",
    tagline: "Espresso-toffee eyes, nose sculpt & cocoa lip liner",
    settings: {
      lipColor: "#C48A75", lip: 0.56, lipLinerColor: "#8A5648", lipLiner: 0.44, gloss: 0.44,
      blushColor: "#DDA07E", blush: 0.34,
      bronzerColor: "#A96F44", bronzer: 0.5,
      shadowColor: "#9A6B4A", shadow: 0.56, shimmer: 0.52,
      linerColor: "#2E1C14", liner: 0.44, mascara: 0.6,
      browColor: "#422E24", brow: 0.45,
      concealer: 0.52, smooth: 0.46, glow: 0.48, contour: 0.42, noseContour: 0.44, freckles: 0,
    },
  },
  {
    id: "bold-soiree",
    name: "Bold Soirée",
    tagline: "Statement red lip & sleek winged liner",
    settings: {
      lipColor: "#B01E3F", lip: 0.84, lipLinerColor: "#781029", lipLiner: 0.48, gloss: 0.28,
      blushColor: "#D98A93", blush: 0.36,
      bronzerColor: "#AD7252", bronzer: 0.26,
      shadowColor: "#6E5A66", shadow: 0.62, shimmer: 0.48,
      linerColor: "#171112", liner: 0.82, mascara: 0.72,
      browColor: "#3B2A23", brow: 0.52,
      concealer: 0.56, smooth: 0.48, glow: 0.36, contour: 0.44, noseContour: 0.34, freckles: 0,
    },
  },
  {
    id: "peach-pop",
    name: "Peach Pop",
    tagline: "Fresh coral flush & dewy sunlit lids",
    settings: {
      lipColor: "#E86A4F", lip: 0.56, lipLinerColor: "#B54A34", lipLiner: 0.34, gloss: 0.56,
      blushColor: "#F49B77", blush: 0.52,
      bronzerColor: "#CC8C5E", bronzer: 0.36,
      shadowColor: "#E3A57E", shadow: 0.32, shimmer: 0.52,
      linerColor: "#4A3024", liner: 0.28, mascara: 0.46,
      browColor: "#5A4234", brow: 0.32,
      concealer: 0.44, smooth: 0.38, glow: 0.58, contour: 0.14, noseContour: 0.16, freckles: 0.25,
    },
  },
  {
    id: "berry-muse",
    name: "Berry Muse",
    tagline: "Plum-kissed lips & smoky twilight eyes",
    settings: {
      lipColor: "#8E3B5C", lip: 0.72, lipLinerColor: "#5E1F3A", lipLiner: 0.55, gloss: 0.26,
      blushColor: "#D77F9C", blush: 0.42,
      bronzerColor: "#A66E5E", bronzer: 0.22,
      shadowColor: "#8E6B85", shadow: 0.55, shimmer: 0.38,
      linerColor: "#2B1825", liner: 0.56, mascara: 0.62,
      browColor: "#3D2B27", brow: 0.46,
      concealer: 0.5, smooth: 0.46, glow: 0.36, contour: 0.36, noseContour: 0.28, freckles: 0,
    },
  },
  {
    id: "bronze-goddess",
    name: "Bronze Goddess",
    tagline: "Sun-warmed bronze & sculpted terracotta",
    settings: {
      lipColor: "#B4643C", lip: 0.62, lipLinerColor: "#7E3E22", lipLiner: 0.5, gloss: 0.46,
      blushColor: "#E0996B", blush: 0.44,
      bronzerColor: "#B56F3C", bronzer: 0.56,
      shadowColor: "#B87A4E", shadow: 0.56, shimmer: 0.62,
      linerColor: "#352116", liner: 0.46, mascara: 0.58,
      browColor: "#453024", brow: 0.45,
      concealer: 0.46, smooth: 0.44, glow: 0.68, contour: 0.4, noseContour: 0.36, freckles: 0.3,
    },
  },
];

/* ---------------- curated palettes ---------------- */

const LIPS: Record<Undertone, Swatch[]> = {
  warm: [
    { name: "Peach Nude", hex: "#D99377" },
    { name: "Terracotta", hex: "#C4623F" },
    { name: "Coral Crush", hex: "#E0705A" },
    { name: "Brick Rose", hex: "#A94B38" },
    { name: "Amber Kiss", hex: "#C77E4F" },
  ],
  cool: [
    { name: "Rosewood", hex: "#B76E79" },
    { name: "Mauve Mist", hex: "#A8708D" },
    { name: "Berry Noir", hex: "#8E3B5C" },
    { name: "Fuchsia Pop", hex: "#C2427C" },
    { name: "Ruby Blue", hex: "#B01E4B" },
  ],
  neutral: [
    { name: "Nude Blush", hex: "#CE9B8F" },
    { name: "Dusty Rose", hex: "#C08081" },
    { name: "Rosewood", hex: "#B76E79" },
    { name: "Classic Red", hex: "#B3273E" },
    { name: "Soft Mauve", hex: "#A97C8F" },
  ],
};

const DEEP_LIPS: Record<Undertone, Swatch[]> = {
  warm: [
    { name: "Copper Glow", hex: "#C06A3E" },
    { name: "Burnished Coral", hex: "#D06A4A" },
    { name: "Spiced Brick", hex: "#A84A32" },
    { name: "Caramel Kiss", hex: "#B5764A" },
    { name: "Molten Amber", hex: "#CC7A45" },
  ],
  cool: [
    { name: "Plum Velvet", hex: "#9E4770" },
    { name: "Berry Noir", hex: "#8E3B5C" },
    { name: "Black Cherry", hex: "#7C2D4E" },
    { name: "Fuchsia Flame", hex: "#C0447C" },
    { name: "Ruby Wine", hex: "#A01F45" },
  ],
  neutral: [
    { name: "Cocoa Rose", hex: "#B06A72" },
    { name: "Toffee Nude", hex: "#B57B6B" },
    { name: "Rosewood", hex: "#B76E79" },
    { name: "Crimson", hex: "#B3273E" },
    { name: "Mauve Smoke", hex: "#A97C8F" },
  ],
};

const LIP_LINERS: Record<Undertone, Swatch[]> = {
  warm: [
    { name: "Warm Cinnamon", hex: "#8E543D" },
    { name: "Terracotta Spice", hex: "#843D28" },
    { name: "Toasted Caramel", hex: "#7A4C36" },
  ],
  cool: [
    { name: "Mauve Cocoa", hex: "#7D4755" },
    { name: "Plum Rose", hex: "#6E3049" },
    { name: "Cool Espresso", hex: "#6A4848" },
  ],
  neutral: [
    { name: "Soft Nude Liner", hex: "#8A5854" },
    { name: "Rosewood Liner", hex: "#7F424A" },
    { name: "Rich Cocoa", hex: "#68423B" },
  ],
};

const BLUSHES: Record<Undertone, Swatch[]> = {
  warm: [
    { name: "Peach Glow", hex: "#F2A984" },
    { name: "Apricot", hex: "#F4B795" },
    { name: "Coral Flush", hex: "#EE9678" },
  ],
  cool: [
    { name: "Rose Petal", hex: "#EE9FB4" },
    { name: "Pink Cloud", hex: "#F2AFC1" },
    { name: "Berry Cream", hex: "#DE8FA6" },
  ],
  neutral: [
    { name: "Rosy Nude", hex: "#E8A398" },
    { name: "Soft Rose", hex: "#E9A8AE" },
    { name: "Peach Rose", hex: "#EFA79B" },
  ],
};

const DEEP_BLUSHES: Record<Undertone, Swatch[]> = {
  warm: [
    { name: "Tangerine", hex: "#F08A5E" },
    { name: "Hot Coral", hex: "#E8795A" },
    { name: "Sunset", hex: "#F2A06B" },
  ],
  cool: [
    { name: "Vivid Rose", hex: "#E87FA0" },
    { name: "Pink Punch", hex: "#DE6E96" },
    { name: "Raspberry", hex: "#C95E86" },
  ],
  neutral: [
    { name: "Warm Rose", hex: "#E58579" },
    { name: "Rose Flame", hex: "#E08A96" },
    { name: "Peach Fire", hex: "#EF9A82" },
  ],
};

const BRONZERS: Record<Undertone, Swatch[]> = {
  warm: [
    { name: "Golden Sun", hex: "#C48653" },
    { name: "Warm Honey", hex: "#B57342" },
    { name: "Terracotta Tan", hex: "#A8603A" },
  ],
  cool: [
    { name: "Soft Taupe Bronze", hex: "#AE816B" },
    { name: "Rosy Mocha", hex: "#9E6E64" },
    { name: "Neutral Sand", hex: "#B88E76" },
  ],
  neutral: [
    { name: "Sunlit Latte", hex: "#B67D58" },
    { name: "Warm Mocha", hex: "#9E6A4A" },
    { name: "Toasted Almond", hex: "#BD8A66" },
  ],
};

const DEEP_BRONZERS: Record<Undertone, Swatch[]> = {
  warm: [
    { name: "Burnished Mahogany", hex: "#96532D" },
    { name: "Spiced Amber", hex: "#A86036" },
    { name: "Deep Copper", hex: "#8B4A28" },
  ],
  cool: [
    { name: "Espresso Bronze", hex: "#7D5248" },
    { name: "Plum Umber", hex: "#75464C" },
    { name: "Rich Chestnut", hex: "#8A594B" },
  ],
  neutral: [
    { name: "Roasted Cocoa", hex: "#8C593F" },
    { name: "Deep Caramel", hex: "#9E6747" },
    { name: "Dark Truffle", hex: "#744938" },
  ],
};

const SHADOWS: Record<Undertone, Swatch[]> = {
  warm: [
    { name: "Warm Bronze", hex: "#B87A4E" },
    { name: "Champagne Gold", hex: "#C99A5B" },
    { name: "Terracotta", hex: "#B96A4B" },
    { name: "Olive Shimmer", hex: "#9A8455" },
  ],
  cool: [
    { name: "Cool Taupe", hex: "#9C8580" },
    { name: "Smoky Plum", hex: "#8E6B85" },
    { name: "Dusty Rose", hex: "#B98A94" },
    { name: "Slate Mist", hex: "#7E7A8C" },
  ],
  neutral: [
    { name: "Soft Taupe", hex: "#A08B80" },
    { name: "Mauve Smoke", hex: "#9C7F84" },
    { name: "Bronzed Rose", hex: "#A98963" },
    { name: "Velvet Cocoa", hex: "#8F7264" },
  ],
};

const DEEP_SHADOWS: Record<Undertone, Swatch[]> = {
  warm: [
    { name: "Molten Bronze", hex: "#C07A3F" },
    { name: "Rich Gold", hex: "#D19A4F" },
    { name: "Burnished Copper", hex: "#B4643C" },
    { name: "Antique Gold", hex: "#A88B4A" },
  ],
  cool: [
    { name: "Orchid", hex: "#9C6B96" },
    { name: "Deep Plum", hex: "#8E5F88" },
    { name: "Rose Quartz", hex: "#B07E9E" },
    { name: "Midnight", hex: "#6E6A8C" },
  ],
  neutral: [
    { name: "Spiced Toffee", hex: "#B08968" },
    { name: "Mauve Wood", hex: "#A97C8F" },
    { name: "Golden Clay", hex: "#C49A6C" },
    { name: "Rich Espresso", hex: "#8A6A58" },
  ],
};

const BROWS: Swatch[] = [
  { name: "Soft Taupe", hex: "#756154" },
  { name: "Warm Brown", hex: "#5C4033" },
  { name: "Ash Brown", hex: "#4E433D" },
  { name: "Deep Espresso", hex: "#362721" },
  { name: "Soft Black", hex: "#231E1D" },
];

const LINERS: Record<Undertone, Swatch[]> = {
  warm: [
    { name: "Rich Espresso", hex: "#342118" },
    { name: "Warm Bronze", hex: "#4D3121" },
    { name: "Soft Noir", hex: "#1B1615" },
  ],
  cool: [
    { name: "Soft Noir", hex: "#191518" },
    { name: "Deep Plum", hex: "#351D2E" },
    { name: "Charcoal", hex: "#2B2930" },
  ],
  neutral: [
    { name: "Espresso Noir", hex: "#261915" },
    { name: "Soft Black", hex: "#1A1717" },
    { name: "Cocoa Liner", hex: "#3E2921" },
  ],
};

export function getPalette(
  undertone: Undertone,
  depth: number,
  naturalBrowHex?: string,
): Palette {
  const deep = depth < 0.46;
  const brows = naturalBrowHex
    ? [{ name: "Your Natural Match", hex: naturalBrowHex }, ...BROWS.slice(0, 4)]
    : BROWS;
  return {
    lips: deep ? DEEP_LIPS[undertone] : LIPS[undertone],
    lipLiners: LIP_LINERS[undertone],
    blushes: deep ? DEEP_BLUSHES[undertone] : BLUSHES[undertone],
    bronzers: deep ? DEEP_BRONZERS[undertone] : BRONZERS[undertone],
    shadows: deep ? DEEP_SHADOWS[undertone] : SHADOWS[undertone],
    brows,
    liners: LINERS[undertone],
  };
}

/* ---------------- labels & guidance ---------------- */

export function toneCategory(depth: number): string {
  if (depth > 0.82) return "Fair";
  if (depth > 0.68) return "Light";
  if (depth > 0.52) return "Medium";
  if (depth > 0.38) return "Tan";
  if (depth > 0.24) return "Deep";
  return "Rich";
}

const FOUNDATION: Record<string, Record<Undertone, string>> = {
  Fair: { warm: "Ivory 110W", cool: "Porcelain 100C", neutral: "Alabaster 105N" },
  Light: { warm: "Sand 210W", cool: "Shell 200C", neutral: "Buff 205N" },
  Medium: { warm: "Honey 320W", cool: "Rose Beige 310C", neutral: "Nude 315N" },
  Tan: { warm: "Golden 420W", cool: "Amber 410C", neutral: "Caramel 415N" },
  Deep: { warm: "Mocha 530W", cool: "Chestnut 520C", neutral: "Cocoa 525N" },
  Rich: { warm: "Espresso 610W", cool: "Ebony 600C", neutral: "Truffle 605N" },
};

export function foundationShade(category: string, undertone: Undertone): string {
  return FOUNDATION[category]?.[undertone] ?? "Nude 315N";
}

export const UNDERTONE_LABEL: Record<Undertone, string> = {
  warm: "Warm golden",
  cool: "Cool rosy",
  neutral: "Balanced neutral",
};

export const EYE_SHAPE_LABEL: Record<EyeShape, string> = {
  almond: "Almond eyes",
  round: "Round eyes",
  hooded: "Hooded / deep-set eyes",
  upturned: "Upturned cat eyes",
  downturned: "Soft downturned eyes",
};

export const EYE_SPACING_LABEL: Record<EyeSpacing, string> = {
  "close-set": "Close-set spacing",
  balanced: "Balanced eye spacing",
  "wide-set": "Wide-set spacing",
};

export const BROW_SHAPE_LABEL: Record<BrowShape, string> = {
  arched: "High sculpted arch",
  "soft-arch": "Balanced soft arch",
  straight: "Sleek straight brow",
  delicate: "Fine & delicate brow",
};

export const LIP_SHAPE_LABEL: Record<LipShape, string> = {
  full: "Full & plush lips",
  balanced: "Balanced proportional lips",
  delicate: "Delicate defined lips",
};

export const NOSE_SHAPE_LABEL: Record<NoseShape, string> = {
  slender: "Slender bridge",
  balanced: "Balanced bridge",
  broad: "Soft fuller bridge",
};

export const UNDER_EYE_LABEL: Record<UnderEyeState, string> = {
  bright: "Naturally bright",
  "soft-shadow": "Soft under-eye shadow",
};

export const METALS: Record<Undertone, string> = {
  warm: "Gold & brass",
  cool: "Silver & platinum",
  neutral: "Gold and silver both",
};

export const BEST_COLORS: Record<Undertone, string[]> = {
  warm: ["coral", "peach", "terracotta", "olive", "cream"],
  cool: ["rose", "berry", "lavender", "sapphire", "emerald"],
  neutral: ["dusty rose", "teal", "soft white", "mauve", "jade"],
};

export const FACE_SHAPE_ADVICE: Record<FaceShape, string> = {
  oval: "Sweep blush across the cheek apples and blend up toward your temples, with light contour right beneath the cheekbone hollow.",
  round: "Place blush high on the cheekbones angled toward your temples and sculpt cleanly under the cheekbones to create gentle vertical lift.",
  square: "Diffuse blush in soft rounded sweeps on the cheek apples and lightly shade the outer jaw corners and temples to soften angles.",
  heart: "Apply blush just below the cheekbone peak sweeping outward, with a touch of bronzer at the temples to balance your forehead.",
  oblong: "Blend blush horizontally across the mid-cheeks to add balanced width, with whisper-soft shading at the hairline and chin tip.",
  diamond: "Focus blush inward on the cheek apples and illuminate the center forehead and chin to harmonize your high cheekbones.",
};

const FACE_SHAPE_WHY: Record<FaceShape, string> = {
  oval: "Oval proportions are naturally harmonious — diagonal lifting accentuates your cheekbones without distorting balance.",
  round: "Angling color upward and sculpting the cheekbone hollow adds dimension and visually elongates soft cheek fullness.",
  square: "Circular cheek warmth draws focus to the center of the face while softening strong, elegant jaw and temple lines.",
  heart: "Keeping cheek color slightly lower balances a wider forehead and draws luminous attention to the mid-face.",
  oblong: "Horizontal placement visually breaks vertical length so your features feel fuller, fresher, and balanced.",
  diamond: "Center-focused blush and highlight soften dramatic outer cheekbones and bring graceful symmetry to the face.",
};

const EYE_SHADOW_WHAT: Record<EyeShape, string> = {
  almond: "Sweep a mid-tone wash over the lid, deepen the outer-V crease, and tap luminous shimmer onto the center lid and inner corner.",
  round: "Concentrate shadow depth along the outer third and wing it gently past the outer corner while keeping the inner lid bright and airy.",
  hooded: "Blend your transition shade slightly above your natural crease while looking straight ahead, keeping shimmer focused on the mobile lid center.",
  upturned: "Diffuse soft warmth across the lid and smoke a hint of tone along the outer lower lash line to balance your naturally lifted corners.",
  downturned: "Sweep shadow upward from the outer lash corner toward the brow tail and keep lower outer corners clean and lifted.",
};

const EYE_SPACING_NOTE: Record<EyeSpacing, string> = {
  "close-set": "Keep the inner-most corner bright with pearl shimmer and focus darker shadow strictly on the outer half to optically widen eye spacing.",
  balanced: "Your balanced eye spacing carries both classic center-halo shimmer and outer-V smoked depth equally well.",
  "wide-set": "Bring your mid-tone shadow slightly closer to the inner bridge crease and sweep liner from the true inner tear duct to draw gaze inward.",
};

const EYE_SHADOW_WHY: Record<EyeShape, string> = {
  almond: "Almond eyes have symmetrical proportions that hold gradient depth effortlessly — deepening the outer-V amplifies your natural contour.",
  round: "Elongating pigment outward gives your open, expressive eyes a sleek, subtly lifted silhouette.",
  hooded: "Placing the transition slightly above the fold ensures your eyeshadow actually stays visible when your eyes are open and relaxed.",
  upturned: "A gentle lower-outer smudge echoes your natural feline tilt and frames the eyes with editorial symmetry.",
  downturned: "An upward outer-V sweep optically lifts the outer eye corner and opens up your entire gaze.",
};

const EYE_LINER_WHAT: Record<EyeShape, string> = {
  almond: "Trace an ultra-thin line from the inner third that builds smoothly to a medium feline flick following your lower lash angle.",
  round: "Start liner past the inner third and elongate horizontally into a sleek wing, paired with extra mascara at the outer lashes.",
  hooded: "Tightline right along the upper lash roots with a fine outer-corner micro-wing — never a thick bar across the middle lid.",
  upturned: "Keep liner sleek and close to the upper lash roots with a modest, subtle flick so it complements your already-lifted angle.",
  downturned: "Taper liner thinly near the inner eye, then lift the flick slightly before the outer corner ends so it rises cleanly upward.",
};

const EYE_LINER_WHY: Record<EyeShape, string> = {
  almond: "Gradual thickening respects your balanced lid space and emphasizes your eye's natural sweep without overpowering it.",
  round: "Keeping the inner corner open prevents shrinking your eyes while the extended wing creates refined length.",
  hooded: "A thick center line eats up precious lid space; tightlining + a micro-wing defines your lashes while keeping lids spacious.",
  upturned: "Too steep a wing exaggerates upward tilt — a refined root-hugging line enhances lash density effortlessly.",
  downturned: "Starting the upward flick a hair early prevents the wing from following a downward crease, giving an instant awake lift.",
};

const BROW_WHAT: Record<BrowShape, string> = {
  arched: "Use feather-light strokes only in sparse gaps, keeping the inner head airy and softly rounding the peak of your arch.",
  "soft-arch": "Fill softly through the mid-body and define a crisp tapered tail, brushing the inner hairs upward for an ombré fade.",
  straight: "Brush hairs upward at the front, add soft density along the upper mid-curve to introduce a subtle lift, and taper the tail cleanly.",
  delicate: "Build natural fullness with fine hair-like strokes matched to your brow tone, focusing on the arch and tail without harsh outer edges.",
};

const BROW_WHY: Record<BrowShape, string> = {
  arched: "Your arch already lifts your eyes — over-drawing makes it look severe, whereas airy feathering keeps it sculpted and modern.",
  "soft-arch": "An ombré fade (lighter at the nose, defined at the tail) frames your eyes naturally without looking stamped or boxy.",
  straight: "A whisper of height at the outer two-thirds creates gentle dimension and frames your eyelid space gracefully.",
  delicate: "Micro hair strokes add lush texture and eye framing while preserving your natural, refined proportions.",
};

const LIP_WHAT: Record<LipShape, string> = {
  full: "Line cleanly along your true lip edge with a shade 1 step deeper, fill the center with rich satin pigment, and tap gloss on the lower center.",
  balanced: "Trace the Cupid's bow softly with lip liner, blend inward, sweep pigment across both lips, and finish with subtle center sheen.",
  delicate: "Lightly trace right on the outer vermilion border with lip liner, fill with a fresh medium-bright shade, and layer reflective gloss over the center.",
};

const LIP_WHY: Record<LipShape, string> = {
  full: "A slightly deeper liner border + satin center preserves your naturally plush silhouette without adding heavy bulk.",
  balanced: "Your lip symmetry holds soft ombré lip-liner shading effortlessly, creating instant plush dimension.",
  delicate: "Tracing the outer border with matched liner and catching light with gloss makes delicate lips look noticeably fuller and softer.",
};

const NOSE_WHAT: Record<NoseShape, string> = {
  slender: "Skip heavy side shading — simply tap a whisper of champagne highlighter down the center bridge and on the tip.",
  balanced: "Lightly dust cool-neutral contour down the sides of the bridge starting near the inner brow head, leaving a crisp luminous center stripe.",
  broad: "Shade two parallel slim shadow lines slightly closer together along the sides of the bridge, blend softly upward into the inner brows, and dot pinpoint highlight at the tip.",
};

const NOSE_WHY: Record<NoseShape, string> = {
  slender: "Your nasal bridge is already refined — adding dark sides narrows it unnecessarily, whereas a tiny center glow enhances proportion.",
  balanced: "Gentle bridge definition balances eye spacing and catches studio light naturally without looking drawn-on.",
  broad: "Parallel inner-brow-connected shading creates subtle 3D structure that harmonizes smoothly with your cheekbones.",
};

/* ---------------- Heuristic personalized settings ---------------- */

export function buildAiMatchSettings(
  analysis: FaceAnalysis,
  occasion: OccasionMode = "everyday",
): MakeupSettings {
  const {
    palette,
    eyeShape,
    browShape,
    lipShape,
    faceShape,
    noseShape,
    underEyeState,
    browHex,
    tone,
  } = analysis;

  const mult = occasion === "everyday" ? 0.85 : occasion === "date" ? 1.05 : 1.24;
  const scale = (v: number, max = 0.92) => Math.min(max, Math.max(0, v * mult));

  // Lip + lip liner based on lip shape, depth & occasion
  const lipIdx =
    occasion === "glam"
      ? Math.min(3, palette.lips.length - 1)
      : lipShape === "full"
        ? 1
        : lipShape === "delicate"
          ? 2
          : 0;
  const lipColor = (palette.lips[lipIdx] ?? palette.lips[0]).hex;
  const lipBase = lipShape === "full" ? 0.62 : lipShape === "delicate" ? 0.56 : 0.58;
  const lipLinerColor = palette.lipLiners[0].hex;
  const lipLinerBase = lipShape === "delicate" ? 0.48 : 0.4;
  const gloss =
    occasion === "glam"
      ? 0.32
      : lipShape === "delicate"
        ? 0.58
        : lipShape === "full"
          ? 0.36
          : 0.46;

  // Eyeshadow & shimmer tailored to eye shape & occasion
  const shadowColor =
    occasion === "glam" && palette.shadows[1]
      ? palette.shadows[1].hex
      : palette.shadows[0].hex;
  const shadowBase =
    eyeShape === "hooded" ? 0.45 : eyeShape === "round" ? 0.48 : 0.42;
  const shimmerBase =
    eyeShape === "hooded" ? 0.48 : eyeShape === "downturned" ? 0.44 : 0.4;

  // Eyeliner & mascara tailored to eye shape & occasion
  const linerColor = palette.liners[0].hex;
  const linerBase =
    eyeShape === "hooded"
      ? 0.32
      : eyeShape === "upturned"
        ? 0.34
        : eyeShape === "downturned"
          ? 0.45
          : 0.42;
  const mascaraBase = eyeShape === "hooded" || eyeShape === "downturned" ? 0.6 : 0.52;

  // Eyebrows tailored to detected brow shape & sampled natural brow color
  const browBase =
    browShape === "delicate"
      ? 0.46
      : browShape === "arched"
        ? 0.32
        : 0.38;

  // Under-eye brightener tailored to measured under-eye contrast
  const concealer = underEyeState === "soft-shadow" ? 0.58 : 0.36;

  // Blush, bronzer & contour tailored to face shape, nose shape & depth
  const blushColor = palette.blushes[0].hex;
  const blushBase = tone.depth < 0.46 ? 0.46 : 0.4;
  const bronzerColor = palette.bronzers[0].hex;
  const bronzerBase = faceShape === "oblong" || faceShape === "heart" ? 0.34 : 0.28;
  const contourBase =
    faceShape === "round" || faceShape === "square"
      ? 0.36
      : faceShape === "oval"
        ? 0.24
        : 0.3;
  const noseContourBase =
    noseShape === "broad" ? 0.36 : noseShape === "slender" ? 0.1 : 0.22;

  return {
    lipColor,
    lip: scale(lipBase, 0.86),
    lipLinerColor,
    lipLiner: scale(lipLinerBase, 0.72),
    gloss,
    blushColor,
    blush: scale(blushBase, 0.72),
    bronzerColor,
    bronzer: scale(bronzerBase, 0.62),
    shadowColor,
    shadow: scale(shadowBase, 0.75),
    shimmer: scale(shimmerBase, 0.7),
    linerColor,
    liner: scale(linerBase, 0.82),
    mascara: scale(mascaraBase, 0.78),
    browColor: browHex,
    brow: clamp01(browBase * (occasion === "glam" ? 1.12 : 1)),
    concealer,
    smooth: occasion === "glam" ? 0.5 : 0.4,
    glow: scale(0.46, 0.72),
    contour: scale(contourBase, 0.56),
    noseContour: scale(noseContourBase, 0.52),
    freckles: occasion === "everyday" ? 0.16 : 0,
  };
}

/* ---------------- detailed feature suggestions (10 zones) ---------------- */

export function buildSuggestions(params: {
  category: string;
  undertone: Undertone;
  faceShape: FaceShape;
  eyeShape: EyeShape;
  eyeSpacing: EyeSpacing;
  browShape: BrowShape;
  browHex: string;
  lipShape: LipShape;
  noseShape: NoseShape;
  underEyeState: UnderEyeState;
  palette: Palette;
  matched: MakeupSettings;
}): FeatureSuggestion[] {
  const {
    category,
    undertone,
    faceShape,
    eyeShape,
    eyeSpacing,
    browShape,
    browHex,
    lipShape,
    noseShape,
    underEyeState,
    palette,
    matched,
  } = params;

  const lipNames = palette.lips.slice(0, 3).map((s) => s.name).join(", ");
  const lipLinerName = palette.lipLiners[0].name;
  const shadowNames = palette.shadows.slice(0, 2).map((s) => s.name).join(" & ");
  const blushName = palette.blushes[0].name;
  const bronzerName = palette.bronzers[0].name;
  const linerName = palette.liners[0].name;
  const baseShade = foundationShade(category, undertone);

  return [
    {
      id: "eyes",
      area: "Eyes & Eyeshadow",
      detected: `${EYE_SHAPE_LABEL[eyeShape]} · ${EYE_SPACING_LABEL[eyeSpacing]}`,
      whatToDo: `Use ${shadowNames} — ${EYE_SHADOW_WHAT[eyeShape].charAt(0).toLowerCase()}${EYE_SHADOW_WHAT[eyeShape].slice(1)} ${EYE_SPACING_NOTE[eyeSpacing]}`,
      why: `${EYE_SHADOW_WHY[eyeShape]} ${shadowNames} harmonize with your ${UNDERTONE_LABEL[undertone].toLowerCase()} undertone so lids look luminous, never muddy.`,
      tip: "Tap off excess powder from your fluffy blending brush and blend in tiny windshield-wiper motions with your eyes open so crease placement stays true.",
      swatches: palette.shadows.slice(0, 3),
      patch: {
        shadowColor: matched.shadowColor,
        shadow: matched.shadow,
        shimmer: matched.shimmer,
      },
    },
    {
      id: "liner",
      area: "Eyeliner & Lashes",
      detected: `${EYE_SHAPE_LABEL[eyeShape]} · ${linerName}`,
      whatToDo: `${EYE_LINER_WHAT[eyeShape]} Choose ${linerName.toLowerCase()} instead of harsh pitch black for a softer luxury finish.`,
      why: EYE_LINER_WHY[eyeShape],
      tip: "Look straight into the mirror (never pull the outer corner taut!) when mapping your flick angle so the wing follows your relaxed lash line.",
      swatches: palette.liners,
      patch: {
        linerColor: matched.linerColor,
        liner: matched.liner,
        mascara: matched.mascara,
      },
    },
    {
      id: "brows",
      area: "Eyebrows",
      detected: BROW_SHAPE_LABEL[browShape],
      whatToDo: BROW_WHAT[browShape],
      why: `${BROW_WHY[browShape]} We sampled your real brow hair tone so the fill blends invisibly instead of looking stamped or boxy.`,
      tip: "Spoolie-brush the inner third of your brows upward after filling — softening that front edge is the #1 secret to natural, editorial brows.",
      swatches: [
        { name: "Natural Match", hex: browHex },
        ...palette.brows.slice(1, 3),
      ],
      patch: {
        browColor: matched.browColor,
        brow: matched.brow,
      },
    },
    {
      id: "undereye",
      area: "Under-Eye Brightening",
      detected: UNDER_EYE_LABEL[underEyeState],
      whatToDo:
        underEyeState === "soft-shadow"
          ? "Dot a thin, hydrating brightener solely in the inner tear-trough hollow and outer upward corner, then tap gently with your ring finger."
          : "Use only a pinpoint dot at the inner corner and outer eye lift — leave the lower lash crease bare so it never settles into fine lines.",
      why:
        underEyeState === "soft-shadow"
          ? "Your under-eye area reads slightly deeper than your cheek apples — targeted brightening lifts tiredness instantly without thick cakiness."
          : "Your under-eyes are already naturally even, so featherweight corner brightening preserves skin realism while giving an awake lift.",
      tip: "Wait 20 seconds for concealer to warm on skin before tapping edges out, and set only with a whisper of translucent powder.",
      swatches: [],
      patch: {
        concealer: matched.concealer,
      },
    },
    {
      id: "cheeks",
      area: "Blush & Cheek Placement",
      detected: `${faceShape.charAt(0).toUpperCase() + faceShape.slice(1)} face shape`,
      whatToDo: `Pair ${blushName} blush with your face shape: ${FACE_SHAPE_ADVICE[faceShape].charAt(0).toLowerCase()}${FACE_SHAPE_ADVICE[faceShape].slice(1)}`,
      why: `${FACE_SHAPE_WHY[faceShape]} ${blushName} echoes the natural flush of ${UNDERTONE_LABEL[undertone].toLowerCase()} skin.`,
      tip: "Smile slightly to locate your cheek apple, then relax your face before blending outward — blush applied only while smiling drops too low.",
      swatches: palette.blushes,
      patch: {
        blushColor: matched.blushColor,
        blush: matched.blush,
      },
    },
    {
      id: "bronzer",
      area: "Sun-Kissed Bronzer",
      detected: `${bronzerName} · ${UNDERTONE_LABEL[undertone]}`,
      whatToDo: `Sweep ${bronzerName} lightly in a soft "3" along your outer hairline, upper cheekbone tops, and across the nose bridge where natural sun hits.`,
      why: `${bronzerName} matches your ${UNDERTONE_LABEL[undertone].toLowerCase()} depth without turning orange or grey, bridging your blush and foundation seamlessly.`,
      tip: "Tap your fluffy brush on the back of your hand before touching your temples — sun-kissed bronzer should warm perimeter edges, never cover the center face.",
      swatches: palette.bronzers,
      patch: {
        bronzerColor: matched.bronzerColor,
        bronzer: matched.bronzer,
      },
    },
    {
      id: "contour",
      area: "Contour & Nose Sculpt",
      detected: `${capitalize(faceShape)} face · ${NOSE_SHAPE_LABEL[noseShape]}`,
      whatToDo: `Sculpt cleanly beneath the cheekbone hollows${faceShape === "square" || faceShape === "round" ? " and gently along outer jaw corners" : ""}. ${NOSE_WHAT[noseShape]}`,
      why: `Shadow placement tailored to your ${faceShape} outline and ${NOSE_SHAPE_LABEL[noseShape].toLowerCase()} adds subtle dimension where studio light naturally creates depth.`,
      tip: "Always use a cool-neutral taupe contour (never warm orange bronzer) for shadows, and blend upward toward the cheekbone, never downward.",
      swatches: [],
      patch: {
        contour: matched.contour,
        noseContour: matched.noseContour,
      },
    },
    {
      id: "lips",
      area: "Lips & Lip Liner",
      detected: `${LIP_SHAPE_LABEL[lipShape]} · ${lipLinerName}`,
      whatToDo: `Outline softly with ${lipLinerName}, then wear ${lipNames}. ${LIP_WHAT[lipShape]}`,
      why: `${LIP_WHY[lipShape]} Pairing ${lipLinerName} with ${UNDERTONE_LABEL[undertone].toLowerCase()} lip shades creates crisp, plump 3D definition.`,
      tip: "After lining, smudge the inner liner edge slightly inward with your finger before applying lipstick — it creates a seamless ombré gradient with zero harsh line.",
      swatches: palette.lips.slice(0, 4),
      patch: {
        lipColor: matched.lipColor,
        lip: matched.lip,
        lipLinerColor: matched.lipLinerColor,
        lipLiner: matched.lipLiner,
        gloss: matched.gloss,
      },
    },
    {
      id: "skin",
      area: "Base & Dewy Glow",
      detected: `${category} · ${baseShade}`,
      whatToDo: `Start near ${baseShade} in a sheer skin-like finish and tap champagne glow onto upper cheekbones, brow bone, nose bridge, and Cupid's bow.`,
      why: "A sheer soft-focus veil evens redness while letting real skin texture breathe, and pinpoint highlight draws attention to your highest planes.",
      tip: "Swatch foundation along your jawline in daylight and check it down your neck — the right shade disappears on contact.",
      swatches: [],
      patch: {
        smooth: matched.smooth,
        glow: matched.glow,
      },
    },
    {
      id: "freckles",
      area: "Sun Freckles & Finish",
      detected: `${METALS[undertone]} · ${BEST_COLORS[undertone].slice(0, 2).join(" & ")}`,
      whatToDo: `For effortless daytime texture, tap micro faux freckles across the nose bridge and upper cheeks — and pair with ${METALS[undertone].toLowerCase()} jewelry and ${BEST_COLORS[undertone][0]} tones.`,
      why: "A few sheer, varied freckles break up foundation uniformity for a fresh " +
        "second-skin finish, while matching metals amplifies your natural skin radiance.",
      tip: "Dot freckles irregularly in clusters of 2–3 over the nose bridge and lightly pat with a damp sponge immediately so they look like your own skin.",
      swatches: [],
      patch: {
        freckles: Math.max(matched.freckles, 0.35),
      },
    },
  ];
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function buildTips(
  category: string,
  undertone: Undertone,
  faceShape: FaceShape,
  eyeShape: EyeShape,
  palette: Palette,
): string[] {
  const lipNames = palette.lips.slice(0, 3).map((s) => s.name).join(", ");
  const shadowName = palette.shadows[0].name;
  return [
    `Your ${UNDERTONE_LABEL[undertone].toLowerCase()} undertone glows in ${BEST_COLORS[undertone].slice(0, 3).join(", ")} — and ${METALS[undertone].toLowerCase()} jewelry.`,
    `For your ${EYE_SHAPE_LABEL[eyeShape].toLowerCase()}, try ${shadowName.toLowerCase()} — ${EYE_SHADOW_WHAT[eyeShape].charAt(0).toLowerCase()}${EYE_SHADOW_WHAT[eyeShape].slice(1)}`,
    FACE_SHAPE_ADVICE[faceShape],
    `Lip shades made for you: ${lipNames}, framed softly with ${palette.lipLiners[0].name.toLowerCase()} liner.`,
    `Warm perimeter skin with ${palette.bronzers[0].name.toLowerCase()} bronzer and match base near ${foundationShade(category, undertone)} along your jawline.`,
    "Tap targeted brightener in inner under-eye hollows and sheer highlighter on cheekbone peaks so light reflects effortlessly.",
  ];
}