export type Undertone = "warm" | "cool" | "neutral";

export type FaceShape = "oval" | "round" | "square" | "heart" | "oblong" | "diamond";

export type EyeShape = "almond" | "round" | "hooded" | "upturned" | "downturned";

export type EyeSpacing = "close-set" | "balanced" | "wide-set";

export type BrowShape = "arched" | "soft-arch" | "straight" | "delicate";

export type LipShape = "full" | "balanced" | "delicate";

export type NoseShape = "slender" | "balanced" | "broad";

export type UnderEyeState = "bright" | "soft-shadow";

export type OccasionMode = "everyday" | "date" | "glam";

export interface Pt {
  x: number;
  y: number;
}

export interface MakeupSettings {
  lipColor: string;
  lip: number;
  lipLinerColor: string;
  lipLiner: number;
  gloss: number;
  blushColor: string;
  blush: number;
  bronzerColor: string;
  bronzer: number;
  shadowColor: string;
  shadow: number;
  shimmer: number;
  linerColor: string;
  liner: number;
  mascara: number;
  browColor: string;
  brow: number;
  concealer: number;
  smooth: number;
  glow: number;
  contour: number;
  noseContour: number;
  freckles: number;
}

export interface Swatch {
  name: string;
  hex: string;
}

export interface Palette {
  lips: Swatch[];
  lipLiners: Swatch[];
  blushes: Swatch[];
  bronzers: Swatch[];
  shadows: Swatch[];
  brows: Swatch[];
  liners: Swatch[];
}

export interface SkinToneInfo {
  category: string;
  hex: string;
  depth: number;
  foundation: string;
}

export type SuggestionCategory =
  | "eyes"
  | "liner"
  | "brows"
  | "undereye"
  | "cheeks"
  | "bronzer"
  | "contour"
  | "lips"
  | "skin"
  | "freckles";

export interface FeatureSuggestion {
  id: SuggestionCategory;
  area: string;
  detected: string;
  whatToDo: string;
  why: string;
  tip: string;
  swatches: Swatch[];
  patch: Partial<MakeupSettings>;
}

export interface FaceAnalysis {
  tone: SkinToneInfo;
  undertone: Undertone;
  undertoneLabel: string;
  faceShape: FaceShape;
  eyeShape: EyeShape;
  eyeShapeLabel: string;
  eyeSpacing: EyeSpacing;
  eyeSpacingLabel: string;
  browShape: BrowShape;
  browShapeLabel: string;
  browHex: string;
  lipShape: LipShape;
  lipShapeLabel: string;
  noseShape: NoseShape;
  noseShapeLabel: string;
  underEyeState: UnderEyeState;
  underEyeLabel: string;
  confidence: number;
  palette: Palette;
  metals: string;
  bestColors: string[];
  summary: string;
  suggestions: FeatureSuggestion[];
  tips: string[];
}

export interface LookPreset {
  id: string;
  name: string;
  tagline: string;
  settings: MakeupSettings;
}

export interface SavedLook {
  id: number;
  name: string;
  presetId: string | null;
  settings: MakeupSettings;
  tone: string | null;
  undertone: string | null;
  createdAt: string;
}

export interface BeautyStats {
  total: number;
  warm: number;
  cool: number;
  neutral: number;
}