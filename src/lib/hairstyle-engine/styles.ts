export type Category = "hair" | "glasses" | "beard" | "lips";
export type Profile = "men" | "women";
export type FaceShape = "oval" | "round" | "square" | "heart" | "oblong";
export type Look = { hair: string; hairColor: string; glasses: string; frameColor: string; lens: string; beard: string; beardColor: string; lips: string };
export type Style = {
  id: string;
  name: string;
  category: Category;
  group: Profile | "all";
  overlay?: string;
  thumb?: string;
  description: string;
  bestFor: FaceShape[];
  note: string;
  color?: string;
  depth?: number;
  opacity?: number;
  coversEars?: boolean;
  defaultLens?: string;
};
export type Swatch = { id: string; name: string; rgb: [number, number, number] | null; alpha?: number };
export type Palette = { undertone: "warm" | "cool" | "neutral"; depth: string; label: string; note: string; swatch: string; hairColors: string[]; frameColors: string[]; lipShades: string[] };
export type FaceAnalysis = {
  shape: FaceShape;
  source: "landmarks" | "manual" | "sample";
  headline: string;
  description: string;
  tips: Record<Profile, string[]>;
  recommended: Record<Profile, Partial<Look>>;
  palette: Palette | null;
  /** Percentage likelihood per face shape (soft classification), highest first when displayed. */
  scores: Partial<Record<FaceShape, number>>;
};

export const SHAPES: FaceShape[] = ["oval", "round", "square", "heart", "oblong"];
export const EMPTY_LOOK: Look = { hair: "none", hairColor: "auto", glasses: "none", frameColor: "auto", lens: "clear", beard: "none", beardColor: "auto", lips: "none" };

export const HAIR_COLORS: Swatch[] = [
  { id: "auto", name: "Your colour", rgb: null },
  { id: "jet-black", name: "Jet black", rgb: [30, 26, 26] },
  { id: "espresso", name: "Espresso", rgb: [62, 43, 33] },
  { id: "chestnut", name: "Chestnut", rgb: [98, 62, 40] },
  { id: "auburn", name: "Auburn", rgb: [125, 56, 34] },
  { id: "copper", name: "Copper", rgb: [171, 86, 43] },
  { id: "honey", name: "Honey blonde", rgb: [196, 150, 86] },
  { id: "ash-blonde", name: "Ash blonde", rgb: [188, 168, 134] },
  { id: "platinum", name: "Platinum", rgb: [228, 220, 203] },
  { id: "silver", name: "Silver", rgb: [165, 166, 170] },
  { id: "burgundy", name: "Burgundy", rgb: [98, 30, 46] },
  { id: "rose", name: "Rose pink", rgb: [214, 128, 160] },
  { id: "ocean", name: "Ocean blue", rgb: [52, 92, 160] },
];
export const BEARD_COLORS: Swatch[] = HAIR_COLORS.filter((c) => ["auto", "jet-black", "espresso", "chestnut", "auburn", "copper", "honey", "silver"].includes(c.id));
export const FRAME_COLORS: Swatch[] = [
  { id: "auto", name: "Signature", rgb: null },
  { id: "black", name: "Black", rgb: [31, 28, 28] },
  { id: "tortoise", name: "Tortoise", rgb: [112, 72, 44] },
  { id: "crystal", name: "Crystal", rgb: [206, 211, 216] },
  { id: "gold", name: "Gold", rgb: [181, 146, 82] },
  { id: "silver", name: "Silver", rgb: [168, 172, 179] },
  { id: "navy", name: "Navy", rgb: [39, 55, 94] },
  { id: "burgundy", name: "Burgundy", rgb: [110, 36, 52] },
  { id: "blush", name: "Blush", rgb: [203, 140, 150] },
  { id: "olive", name: "Olive", rgb: [92, 98, 64] },
];
export const LENS_TINTS: Swatch[] = [
  { id: "clear", name: "Clear", rgb: null, alpha: 0 },
  { id: "smoke", name: "Smoke", rgb: [28, 28, 33], alpha: 0.78 },
  { id: "amber", name: "Amber", rgb: [96, 60, 30], alpha: 0.7 },
  { id: "green", name: "Green", rgb: [38, 62, 48], alpha: 0.74 },
  { id: "rose", name: "Rose", rgb: [200, 96, 128], alpha: 0.4 },
  { id: "blue", name: "Blue", rgb: [70, 122, 196], alpha: 0.38 },
];

const S = (category: Category, group: Style["group"], id: string, name: string, overlay: string | null, bestFor: FaceShape[], description: string, note: string, extra: Partial<Style> = {}): Style => ({
  id, name, category, group, ...(overlay ? { overlay, thumb: overlay } : {}), bestFor, description, note, ...extra,
});

export const styles: Style[] = [
  // Haircuts — men
  S("hair", "men", "textured-crop", "Textured crop", "m1-0", ["oval", "oblong", "heart"], "Easy texture on top with clean tapered sides. A little undone, in the best way.", "Low upkeep · Trim every 4–6 weeks"),
  S("hair", "men", "modern-quiff", "Modern quiff", "m1-1", ["round", "square", "oval"], "Lift at the front adds height and definition while tapered sides keep everything balanced.", "Medium upkeep · Matte clay"),
  S("hair", "men", "clean-buzz", "Clean buzz", "m1-2", ["oval", "square"], "Confident and uncomplicated — your features do all the talking.", "Zero styling · Clip every 2–3 weeks"),
  S("hair", "men", "curtain-fringe", "Relaxed waves", "m1-3", ["oblong", "heart", "square"], "Soft, face-framing movement adds width and draws attention to your eyes.", "Medium upkeep · Air-dry with texture cream"),
  S("hair", "men", "natural-curls", "Natural curls", "m1-4", ["square", "heart", "oval"], "Let your texture lead. Soft volume up top with tidy sides.", "Texture-friendly · Light curl cream"),
  S("hair", "men", "classic-part", "Classic side part", "m1-5", ["round", "oval", "oblong"], "A timeless side sweep adds structure without feeling formal.", "Medium upkeep · Light-hold cream"),
  S("hair", "men", "slick-back", "Slick back", "m2-0", ["round", "oval", "square"], "Swept straight back with tight sides — sharp, polished and lengthening.", "Medium upkeep · Pomade daily"),
  S("hair", "men", "mid-flow", "Mid-length flow", "m2-1", ["oblong", "heart", "oval"], "Ear-length waves pushed off the face add width and an easy, lived-in feel.", "Low upkeep · Sea-salt spray", { coversEars: true }),
  S("hair", "men", "french-crop", "French crop", "m2-2", ["oblong", "oval", "heart"], "A blunt textured fringe shortens a longer forehead; the high fade keeps it crisp.", "Low upkeep · Trim every 3–4 weeks"),
  S("hair", "men", "pompadour", "Pompadour", "m2-3", ["round", "square", "heart"], "Serious height at the front stretches rounder proportions and makes a statement.", "High upkeep · Blow-dry and pomade"),
  S("hair", "men", "faux-hawk", "Faux hawk", "m2-4", ["round", "oval"], "A spiked centre strip draws the eye upward for instant edge.", "Medium upkeep · Strong-hold wax"),
  S("hair", "men", "long-waves-m", "Shoulder-length waves", "m2-5", ["square", "oval", "heart"], "Long, loose waves soften a strong jaw and frame the face.", "Low upkeep · Leave-in conditioner", { coversEars: true }),
  S("hair", "men", "ivy-league", "Ivy League", "m3-0", ["oval", "square", "round"], "A neat crew cut with just enough length to sweep the front — smart without trying.", "Low upkeep · Trim every 3 weeks"),
  S("hair", "men", "comb-over", "Comb-over fade", "m3-5", ["round", "oval", "square"], "A hard side part and high fade give sharp structure and extra height.", "Medium upkeep · Pomade and a fortnightly fade"),
  S("hair", "men", "curtains", "Nineties curtains", "m3-1", ["oblong", "heart", "oval"], "A centre part with ear-length sides frames the face and softens a longer forehead.", "Medium upkeep · Blow-dry away from the face", { coversEars: true }),
  S("hair", "men", "bedhead", "Messy bedhead", "m3-4", ["oblong", "heart", "square"], "Tousled mid-length layers and a loose fringe add width and an easy, off-duty feel.", "Low upkeep · Sea-salt spray and fingers", { coversEars: true }),
  S("hair", "men", "mullet", "Modern mullet", "m3-3", ["oval", "round", "square"], "Textured and short up top with a longer back for a bold, current shape.", "Medium upkeep · Texture spray"),
  S("hair", "men", "man-bun", "Man bun", "m3-2", ["oval", "square", "heart"], "Everything pulled back into a top knot — clean lines that show off your bone structure.", "Low upkeep · Needs shoulder-length hair"),
  S("hair", "men", "textured-afro", "Textured afro", "ms-1", ["oval", "oblong", "heart"], "A full, rounded silhouette that celebrates natural texture and adds visual balance.", "Texture-friendly · Moisturise and shape", { coversEars: true }),
  S("hair", "men", "short-locs", "Short locs", "ms-2", ["oval", "square", "round"], "Short, defined locs with lived-in texture and an easy, expressive shape.", "Medium upkeep · Retwist as needed"),
  S("hair", "men", "tipped-locs", "Tipped locs", "ms-3", ["oval", "round", "heart"], "A cropped loc silhouette with playful texture on top; experiment with colour for extra personality.", "Medium upkeep · Keep the scalp hydrated"),
  // Haircuts — women
  S("hair", "women", "long-waves", "Long soft waves", "w1-0", ["oval", "square", "heart", "round"], "Loose waves past the shoulders soften angles and suit almost everyone.", "Medium upkeep · Curling wand or overnight braids", { coversEars: true }),
  S("hair", "women", "sleek-bob", "Sleek bob", "w1-1", ["oval", "heart", "oblong"], "A chin-length, glass-smooth bob adds width at the jaw and frames the face cleanly.", "Medium upkeep · Trim every 6 weeks", { coversEars: true }),
  S("hair", "women", "pixie", "Textured pixie", "w1-2", ["oval", "heart", "square"], "Cropped and airy with a side-swept fringe that spotlights your eyes and cheekbones.", "Low upkeep · Texture paste"),
  S("hair", "women", "curtain-bangs", "Curtain bangs", "w1-3", ["oblong", "heart", "oval", "square"], "Long layers with parted bangs shorten a longer face and soften the forehead.", "Medium upkeep · Round-brush the fringe", { coversEars: true }),
  S("hair", "women", "bouncy-curls", "Bouncy curls", "w1-4", ["oblong", "heart", "square"], "Shoulder-length defined curls add width and beautiful movement.", "Texture-friendly · Curl cream and diffuser", { coversEars: true }),
  S("hair", "women", "top-knot", "Top knot", "w1-5", ["round", "oval", "square"], "Hair lifted high off the face elongates and shows off your bone structure.", "Low upkeep · Two minutes and a hair tie"),
  S("hair", "women", "sleek-straight", "Sleek & straight", "w2-0", ["round", "oval", "square"], "Long, pin-straight lengths with a centre part draw clean vertical lines.", "Medium upkeep · Heat protectant and flat iron", { coversEars: true }),
  S("hair", "women", "wavy-lob", "Wavy lob", "w2-1", ["round", "square", "oval", "heart"], "Collarbone-length waves with a deep side part — soft, modern and forgiving.", "Low upkeep · Texturising spray", { coversEars: true }),
  S("hair", "women", "french-bob", "French bob", "w2-2", ["oblong", "oval", "heart"], "A jaw-length bob with full bangs shortens the face and feels effortlessly chic.", "Medium upkeep · Fringe trim every 3 weeks", { coversEars: true }),
  S("hair", "women", "shag", "Soft shag", "w2-3", ["oblong", "square", "heart"], "Choppy layers and wispy bangs add width and rock-and-roll texture.", "Low upkeep · Air-dry with mousse", { coversEars: true }),
  S("hair", "women", "natural-volume", "Natural volume", "w2-4", ["oblong", "heart", "oval"], "Big, rounded curls celebrate natural texture and balance a narrower chin.", "Texture-friendly · Leave-in and pick", { coversEars: true }),
  S("hair", "women", "low-bun", "Low chignon", "w2-5", ["oval", "heart"], "A smooth centre-parted bun keeps everything polished and lets your features shine.", "Low upkeep · Smoothing balm"),
  S("hair", "women", "tousled-bob", "Tousled bob", "ws-5", ["oval", "heart", "oblong"], "A choppy, windswept bob adds movement at the jaw and feels effortless.", "Low upkeep · Texturising paste", { coversEars: true }),
  S("hair", "women", "wispy-bob", "Bob with wispy fringe", "ws-7", ["oblong", "oval", "square"], "A sleek jaw-length bob with a see-through fringe softens the forehead.", "Medium upkeep · Fringe trim every 3 weeks", { coversEars: true }),
  S("hair", "women", "glam-curls", "Long glam curls", "ws-4", ["oblong", "square", "heart"], "Big, brushed-out curls add width and red-carpet volume.", "High upkeep · Large-barrel wand", { coversEars: true }),
  S("hair", "women", "side-ponytail", "Side ponytail", "ws-2", ["oval", "square", "round"], "Swept back and gathered over one shoulder — polished from the front, soft at the side.", "Low upkeep · Smoothing serum"),
  S("hair", "women", "messy-bun", "Messy bun & fringe", "ws-3", ["oblong", "oval", "heart"], "A loose top knot with a face-framing fringe shortens a longer face.", "Low upkeep · Texture spray"),
  S("hair", "women", "space-buns", "Space buns", "ws-0", ["oval", "heart", "round"], "Two high buns lift the eye upward and add a playful edge.", "Low upkeep · Two ties and a few pins"),
  S("hair", "women", "box-braids", "Long box braids", "ws-9", ["oval", "round", "square"], "Long, defined braids draw clean vertical lines and protect natural texture.", "Protective style · Re-braid every 6–8 weeks", { coversEars: true }),
  S("hair", "women", "airy-layered-lob", "Airy layered lob", "ws-10", ["oval", "heart", "square"], "A breezy, collarbone-grazing cut with soft layers and a relaxed side sweep.", "Low upkeep · Light styling cream", { coversEars: true }),
  S("hair", "women", "loose-beach-curls", "Loose beach curls", "ws-12", ["oval", "square", "oblong"], "Loose, tousled curls add easy movement and gentle volume around the face.", "Medium upkeep · Sea-salt spray", { coversEars: true }),
  S("hair", "all", "shaved-head", "Shaved head", null, ["oval", "square"], "Smart hair removal clears your current hair so you can preview a clean, confident shaved look.", "Zero styling · SPF on the scalp"),
  // Glasses — shared classics, then frames curated for each studio
  S("glasses", "all", "rounded-acetate", "Rounded acetate", null, ["square", "oval", "heart"], "Soft curves balance defined features. Warm tortoiseshell adds character.", "Everyday frames · Thick acetate"),
  S("glasses", "all", "panto", "Panto", null, ["square", "heart", "oval"], "A rounded lens with a flatter brow line — the classic intellectual shape.", "Everyday frames · Slim acetate"),
  S("glasses", "all", "soft-square", "Soft square", null, ["round", "oval", "heart"], "A structured silhouette with gentle corners — understated and easy to wear.", "Everyday frames · Acetate"),
  S("glasses", "all", "round-metal", "Round metal", null, ["square", "oblong", "heart"], "Airy round lenses soften angular lines without overpowering your face.", "Lightweight · Fine wire"),
  S("glasses", "all", "hexagon", "Hexagon wire", null, ["round", "oval", "square"], "Geometric angles add interest and contrast soft or symmetrical features.", "Lightweight · Fine wire"),
  S("glasses", "all", "rimless", "Rimless", null, ["oval", "square", "heart"], "Barely-there lenses keep the focus entirely on you.", "Minimal · Featherlight"),
  S("glasses", "men", "wayfarer", "Classic wayfarer", null, ["round", "oval", "oblong"], "A bold upper edge and confident angles bring extra definition.", "Statement frames · Acetate"),
  S("glasses", "men", "slim-rectangle", "Slim rectangle", null, ["round", "oval"], "Low, wide lenses add crisp horizontal lines that slim rounder proportions.", "Smart frames · Acetate"),
  S("glasses", "men", "browline", "Browline", null, ["round", "heart", "oval"], "A strong top bar with wire rims underlines your brows and sharpens the look.", "Retro frames · Acetate and metal"),
  S("glasses", "men", "aviator", "Modern aviator", null, ["square", "oblong", "oval"], "Fine metal and a teardrop lens keep things light with a distinctive finish.", "Lightweight · Double bridge"),
  S("glasses", "men", "navigator", "Navigator", null, ["round", "oval", "oblong"], "A squared-off take on the aviator with a double bridge and plenty of presence.", "Lightweight · Double bridge"),
  S("glasses", "women", "cat-eye", "Subtle cat-eye", null, ["round", "heart", "oval", "square"], "A gentle upward sweep lifts the face and adds a playful edge.", "Expressive frames · Acetate"),
  S("glasses", "women", "slim-cat", "Slim cat-eye", null, ["round", "oval", "heart"], "A narrow, winged shape adds sharp lift without covering the cheeks.", "Expressive frames · Slim acetate"),
  S("glasses", "women", "butterfly", "Butterfly", null, ["oblong", "square", "oval"], "Sweeping oversized lenses add glamour and balance longer faces.", "Statement frames · Acetate"),
  S("glasses", "women", "oversized", "Oversized square", null, ["oblong", "oval", "heart"], "Generous lenses shorten a longer face and feel instantly fashion-forward.", "Statement frames · Acetate"),
  S("glasses", "women", "oval-wire", "Oval wire", null, ["square", "heart", "oblong"], "Slim ovals soften a strong jaw with a quiet nineties feel.", "Lightweight · Fine wire"),
  S("glasses", "all", "black-round", "Black round", null, ["square", "oblong", "heart"], "Bold, deep-black circular frames give angular features a confident, graphic counterpoint.", "Optical · Jet-black acetate"),
  S("glasses", "all", "black-square", "Black square", null, ["round", "oval", "heart"], "A clean, substantial black frame with gently squared lenses for everyday definition.", "Optical · Black acetate"),
  S("glasses", "men", "black-rectangle", "Black rectangle", null, ["round", "oval"], "An understated, sharp-edged black frame that introduces strong horizontal lines.", "Optical · Matte black"),
  S("glasses", "women", "black-cat", "Black cat-eye", null, ["round", "oval", "square"], "A lifted black cat-eye that draws attention to your eyes without feeling too heavy.", "Optical · Gloss black"),
  S("glasses", "all", "sun-classic", "Classic black shades", null, ["oval", "round", "square"], "Your go-to black sunglasses: a confident shape and deeply smoked lenses.", "Sunglasses · Black acetate", { defaultLens: "smoke" }),
  S("glasses", "all", "sun-round", "Round sunglasses", null, ["square", "oblong", "heart"], "Rounded black sunglasses soften strong lines and feel effortlessly vintage.", "Sunglasses · Dark lenses", { defaultLens: "smoke" }),
  S("glasses", "men", "sun-aviator", "Black aviators", null, ["oval", "square", "oblong"], "An all-black aviator with a double bridge and smoky lenses.", "Sunglasses · Black metal", { defaultLens: "smoke" }),
  S("glasses", "men", "sun-sport", "Sport wrap", null, ["oval", "square", "round"], "Low-profile, close-fitting shades built for a sharper sporty look.", "Sunglasses · Smoke lenses", { defaultLens: "smoke" }),
  S("glasses", "women", "sun-butterfly", "Butterfly shades", null, ["oblong", "oval", "square"], "A sweeping, oversized sunglass shape with just enough glamour.", "Sunglasses · Smoke lenses", { defaultLens: "smoke" }),
  S("glasses", "women", "sun-cat", "Cat-eye shades", null, ["round", "heart", "oval"], "Dark upswept lenses make a classic, subtly dramatic statement.", "Sunglasses · Smoke lenses", { defaultLens: "smoke" }),
  // Beards
  S("beard", "men", "short-boxed", "Short boxed", "b1-0", ["oval", "round", "heart"], "A tidy outline adds definition to your jaw without hiding its shape.", "Trim to 5–8 mm · Define the neckline"),
  S("beard", "men", "light-stubble", "Light stubble", "b1-1", ["oval", "oblong", "square"], "A subtle layer of texture — the easiest way to bring out your jawline.", "Trim to 1–3 mm · Tidy every few days", { opacity: 0.8 }),
  S("beard", "men", "heavy-stubble", "Heavy stubble", "b2-0", ["oval", "oblong", "square", "round"], "Dense, even coverage adds rugged definition with almost no effort.", "Trim to 4–5 mm · Edge the cheeks"),
  S("beard", "men", "full-beard", "Natural full", "b1-2", ["heart", "oval", "oblong"], "Fuller coverage balances a narrower chin. Keep the sides soft and the neckline tidy.", "Medium upkeep · Condition and brush"),
  S("beard", "men", "long-beard", "Long full beard", "b2-1", ["heart", "round", "oval"], "Serious length draws the eye down and elongates rounder faces.", "High upkeep · Beard oil and regular shaping"),
  S("beard", "men", "goatee", "Modern goatee", "b1-3", ["round", "square"], "A defined chin adds vertical length to a softer silhouette.", "Regular shaping · Keep cheeks clean"),
  S("beard", "men", "van-dyke", "Van Dyke", "b2-2", ["round", "oval", "square"], "A pointed chin beard and styled moustache add length with old-school flair.", "Regular shaping · A touch of wax"),
  S("beard", "men", "anchor", "Anchor beard", "b2-3", ["round", "square", "oval"], "Traces the chin and jaw to sharpen a rounder outline.", "Precise shaping · Detail trimmer"),
  S("beard", "men", "chin-strap", "Chin strap", "b2-4", ["round", "oval"], "A fine line along the jaw carves out definition where you want it.", "Precise shaping · Edge every 2–3 days"),
  S("beard", "men", "chevron", "Classic chevron", "b1-4", ["oblong", "oval", "heart"], "A full, neat moustache adds character and visually shortens a longer face.", "Trim above the lip · Comb into shape"),
  S("beard", "men", "handlebar", "Handlebar", "b2-5", ["oblong", "oval", "square"], "Curled tips add width and a confident dose of personality.", "Daily wax · Train the curl"),
  S("beard", "men", "circle-beard", "Circle beard", "b3-0", ["round", "oval", "square"], "A rounded goatee joined to the moustache adds focus to the centre of the face.", "Regular shaping · Keep cheeks clean"),
  S("beard", "men", "balbo", "Balbo", "b3-1", ["round", "oval", "heart"], "A chin beard with a floating moustache and no sideburns — sharp and deliberate.", "Precise shaping · Detail trimmer"),
  S("beard", "men", "ducktail", "Ducktail", "b3-2", ["round", "square", "oval"], "Full sides tapering to a point lengthen the face and sharpen the chin.", "Medium upkeep · Shape the point weekly"),
  S("beard", "men", "garibaldi", "Garibaldi", "b3-5", ["heart", "oval", "oblong"], "A wide, rounded full beard adds serious presence and balances a narrow chin.", "High upkeep · Beard oil and a wide comb"),
  S("beard", "men", "mutton-chops", "Friendly mutton chops", "b3-4", ["oblong", "oval", "heart"], "Bold sideburns joined to the moustache with a bare chin add width and character.", "Regular shaping · Keep the chin clean"),
  S("beard", "men", "horseshoe", "Horseshoe", "b3-3", ["oblong", "oval", "square"], "A moustache that runs down past the mouth frames the chin with attitude.", "Regular shaping · Trim the bars evenly"),
  S("beard", "men", "chin-curtain", "Chin curtain", "bd-0", ["round", "oval"], "A full beard along the jaw with a clean upper lip defines the whole jawline.", "Regular shaping · Shave the lip"),
  S("beard", "men", "chin-puff", "Chin puff", "bd-2", ["round", "heart"], "A small tuft on the chin adds length without committing to a full beard.", "Low upkeep · Tidy the edges"),
  S("beard", "men", "soul-patch", "Soul patch", "bd-1", ["oval", "square", "heart"], "A tiny patch under the lip — the most minimal statement you can make.", "Low upkeep · Trim weekly"),
  S("beard", "men", "pencil-moustache", "Pencil moustache", "bd-3", ["oval", "oblong", "square"], "A fine, precise line above the lip with vintage appeal.", "Precision upkeep · Detail trimmer"),
  S("beard", "men", "classic-sideburns", "Classic sideburns", "bd-4", ["oval", "oblong", "heart"], "Distinctive sideburns that frame the jaw without covering the chin.", "Regular upkeep · Keep the edges tidy"),
  S("beard", "men", "narrow-goatee", "Narrow goatee", "bd-5", ["round", "square", "oval"], "A slim centre-of-face shape that lengthens the chin without a full beard.", "Medium upkeep · Keep cheeks clear"),
  S("beard", "men", "cheek-stubble", "Cheek stubble", "bd-6", ["oval", "oblong", "square"], "A subtle shadow on the cheeks and jaw that keeps the look relaxed.", "Low upkeep · Trim to 2–3 mm", { opacity: 0.75 }),
  S("beard", "men", "clean-shaven", "Clean shaven", null, ["oval", "square", "heart"], "Smart shave clears your stubble so your features take the spotlight.", "Regular shaving · Moisturise after", { thumb: "b1-5" }),
  // Lip colour
  S("lips", "women", "soft-nude", "Soft nude", null, ["oval", "round", "square", "heart", "oblong"], "A your-lips-but-better neutral that polishes without stealing focus.", "Everyday · Satin finish", { color: "#b8776a", depth: 0.1 }),
  S("lips", "women", "rosewood", "Rosewood", null, ["oval", "round", "square", "heart", "oblong"], "A muted rose that flatters nearly every skin tone.", "Day to night · Cream finish", { color: "#a8525e", depth: 0.18 }),
  S("lips", "women", "coral", "Sunny coral", null, ["oval", "round", "square", "heart", "oblong"], "Bright and warm — it wakes up golden undertones.", "Warm weather · Sheer finish", { color: "#e0604f", depth: 0.1 }),
  S("lips", "women", "classic-red", "Classic red", null, ["oval", "round", "square", "heart", "oblong"], "The timeless statement. Keep everything else simple.", "Evening · Matte finish", { color: "#b81c2e", depth: 0.26 }),
  S("lips", "women", "berry", "Deep berry", null, ["oval", "round", "square", "heart", "oblong"], "Rich and cool-toned for instant drama.", "Evening · Velvet finish", { color: "#8c2148", depth: 0.34 }),
  S("lips", "women", "mauve", "Dusty mauve", null, ["oval", "round", "square", "heart", "oblong"], "Soft, cool and quietly sophisticated.", "Everyday · Satin finish", { color: "#9c6278", depth: 0.16 }),
  S("lips", "women", "plum", "Midnight plum", null, ["oval", "round", "square", "heart", "oblong"], "A bold, moody shade that makes lighter eyes pop.", "Statement · Matte finish", { color: "#5e2040", depth: 0.45 }),
  S("lips", "women", "peach-gloss", "Peach gloss", null, ["oval", "round", "square", "heart", "oblong"], "A fresh, juicy wash of colour for an effortless glow.", "Everyday · Gloss finish", { color: "#e59a86", depth: 0.04 }),
];

const byId = new Map(styles.map((style) => [style.id, style]));
export function getStyle(id: string | undefined) { return id ? byId.get(id) : undefined; }
export const isFaceShape = (shape: unknown): shape is FaceShape => SHAPES.includes(shape as FaceShape);

const has = (list: Swatch[], id: unknown) => typeof id === "string" && list.some((item) => item.id === id);
const styleOk = (id: unknown, category: Category) => id === "none" || (typeof id === "string" && byId.get(id)?.category === category);
export function isValidLook(value: unknown): value is Look {
  if (!value || typeof value !== "object") return false;
  const look = value as Record<string, unknown>;
  return styleOk(look.hair, "hair") && styleOk(look.glasses, "glasses") && styleOk(look.beard, "beard") && styleOk(look.lips, "lips") && has(HAIR_COLORS, look.hairColor) && has(HAIR_COLORS, look.beardColor) && has(FRAME_COLORS, look.frameColor) && has(LENS_TINTS, look.lens);
}
export function normalizeLook(value: Partial<Look> | null | undefined): Look {
  const merged = { ...EMPTY_LOOK, ...(value ?? {}) };
  return isValidLook(merged) ? merged : EMPTY_LOOK;
}
export function lookName(look: Look) {
  const names = (["hair", "glasses", "beard", "lips"] as Category[]).map((category) => getStyle(look[category])?.name).filter(Boolean);
  return names.length ? names.join(" + ").slice(0, 120) : "My natural look";
}

// Typical proportions per shape: [height ÷ width, jaw ÷ width, forehead ÷ width], all measured in 3D.
const PROTOTYPES: Record<FaceShape, [number, number, number]> = { oval: [1.3, 0.8, 0.73], round: [1.14, 0.83, 0.72], square: [1.22, 0.89, 0.76], heart: [1.28, 0.72, 0.8], oblong: [1.48, 0.8, 0.72] };
/** Soft classification: how closely the measured proportions match each shape, as percentages that sum to 100. */
export function shapeScores(m: { ratio: number; jawRatio: number; foreheadRatio: number }): Record<FaceShape, number> {
  const raw = SHAPES.map((shape) => { const [r, j, f] = PROTOTYPES[shape]; return Math.exp(-0.5 * (((m.ratio - r) / 0.09) ** 2 + ((m.jawRatio - j) / 0.05) ** 2 + ((m.foreheadRatio - f) / 0.05) ** 2)); });
  const total = raw.reduce((sum, value) => sum + value, 0) || 1;
  return Object.fromEntries(SHAPES.map((shape, i) => [shape, Math.round((raw[i] / total) * 100)])) as Record<FaceShape, number>;
}
export function classifyShape(m: { ratio: number; jawRatio: number; foreheadRatio: number }): FaceShape {
  const scores = shapeScores(m);
  return SHAPES.reduce((best, shape) => (scores[shape] > scores[best] ? shape : best), "oval" as FaceShape);
}

function toLab([r, g, b]: number[]) {
  const lin = (v: number) => { const c = v / 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; };
  const R = lin(r), G = lin(g), B = lin(b);
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const X = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047), Y = f(R * 0.2126 + G * 0.7152 + B * 0.0722), Z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}
const PALETTES: Record<Palette["undertone"], Pick<Palette, "note" | "hairColors" | "frameColors" | "lipShades">> = {
  warm: { note: "Golden, earthy shades echo the warmth in your skin.", hairColors: ["chestnut", "copper", "honey", "espresso"], frameColors: ["tortoise", "gold", "olive"], lipShades: ["coral", "soft-nude", "classic-red"] },
  cool: { note: "Crisp, blue-based shades flatter the cool notes in your skin.", hairColors: ["jet-black", "ash-blonde", "burgundy", "platinum"], frameColors: ["black", "silver", "navy"], lipShades: ["berry", "rosewood", "mauve"] },
  neutral: { note: "You sit between warm and cool, so most shades work — soft, balanced tones look effortless.", hairColors: ["espresso", "chestnut", "ash-blonde", "auburn"], frameColors: ["tortoise", "black", "crystal"], lipShades: ["rosewood", "soft-nude", "classic-red"] },
};
export function makePalette(skin: number[] | null | undefined): Palette | null {
  if (!skin || skin.length !== 3) return null;
  const [L, a, b] = toLab(skin);
  const hue = (Math.atan2(b, a) * 180) / Math.PI;
  const undertone: Palette["undertone"] = hue > 58 ? "warm" : hue < 46 ? "cool" : "neutral";
  const depth = L > 76 ? "Fair" : L > 66 ? "Light" : L > 55 ? "Medium" : L > 42 ? "Tan" : "Deep";
  return { undertone, depth, label: `${depth} · ${undertone}`, swatch: `rgb(${skin.map((v) => Math.round(v)).join(",")})`, ...PALETTES[undertone] };
}

const COPY: Record<FaceShape, { headline: string; description: string; men: Partial<Look>; women: Partial<Look>; tipsMen: string[]; tipsWomen: string[] }> = {
  oval: {
    headline: "Naturally balanced. Endlessly versatile.",
    description: "Your balanced proportions work with a wide range of styles — texture and movement are a great place to start.",
    men: { hair: "textured-crop", glasses: "rounded-acetate", beard: "short-boxed" },
    women: { hair: "long-waves", glasses: "cat-eye" },
    tipsMen: ["Keep some natural texture on top and avoid too much height.", "Choose frames about as wide as the broadest part of your face.", "A softly defined beard highlights your natural jawline."],
    tipsWomen: ["Almost any length works — choose by lifestyle rather than rules.", "Frames as wide as your cheekbones keep everything in proportion.", "Play with colour: your balanced features can carry a bold lip."],
  },
  round: {
    headline: "A little structure goes a long way.",
    description: "Softer proportions pair beautifully with height, clean vertical lines and more angular details.",
    men: { hair: "modern-quiff", glasses: "wayfarer", beard: "van-dyke" },
    women: { hair: "sleek-straight", glasses: "slim-cat" },
    tipsMen: ["Add volume on top with shorter sides to lengthen your silhouette.", "Angular or rectangular frames add flattering contrast.", "Keep beard sides tight with a little more length at the chin."],
    tipsWomen: ["Long, sleek lengths or a high top knot draw the eye up and down.", "Angular, wider-than-tall frames add definition.", "Keep volume at the crown rather than beside the cheeks."],
  },
  square: {
    headline: "Strong lines. Meet softer details.",
    description: "Defined proportions pair well with movement, soft curves and a relaxed finish.",
    men: { hair: "natural-curls", glasses: "round-metal", beard: "light-stubble" },
    women: { hair: "wavy-lob", glasses: "oval-wire" },
    tipsMen: ["Soft layers or curls complement an angular jaw.", "Rounder lenses bring a gentle contrast to defined features.", "Short stubble keeps your natural definition in focus."],
    tipsWomen: ["Waves and face-framing layers soften a strong jawline.", "Round or oval frames balance angular features.", "A side part breaks up symmetry beautifully."],
  },
  heart: {
    headline: "Bring a little balance to the picture.",
    description: "A broader upper face and narrower chin look great with soft fringes and gentle volume around the jaw.",
    men: { hair: "curtain-fringe", glasses: "panto", beard: "full-beard" },
    women: { hair: "sleek-bob", glasses: "round-metal" },
    tipsMen: ["A soft fringe adds movement without extra height.", "Choose lighter frames that do not overwhelm your features.", "A little fullness around the jaw balances a narrower chin."],
    tipsWomen: ["Chin-length cuts add width exactly where you want it.", "Light, bottom-weighted or round frames balance a wider forehead.", "Curtain bangs soften the upper face."],
  },
  oblong: {
    headline: "Soft volume. Beautiful balance.",
    description: "Longer proportions pair well with width, relaxed fringes and frames with a little depth.",
    men: { hair: "french-crop", glasses: "aviator", beard: "heavy-stubble" },
    women: { hair: "curtain-bangs", glasses: "oversized" },
    tipsMen: ["Try a fringe or side volume rather than a tall top.", "Deeper frames bring visual balance to a longer face.", "Keep beard length short at the chin and fuller at the sides."],
    tipsWomen: ["Bangs and side volume shorten a longer face.", "Tall, oversized frames break up the length.", "Waves and curls at cheek level add flattering width."],
  },
};

export function makeAnalysis(shape: FaceShape, source: FaceAnalysis["source"], skin?: number[] | null, scores?: Partial<Record<FaceShape, number>> | null): FaceAnalysis {
  const copy = COPY[shape];
  const palette = makePalette(skin);
  return {
    shape, source, headline: copy.headline, description: copy.description, palette, scores: scores ?? { [shape]: 100 },
    tips: { men: copy.tipsMen, women: copy.tipsWomen },
    recommended: { men: { ...copy.men, lips: "none" }, women: { ...copy.women, beard: "none", lips: palette?.lipShades[0] ?? "rosewood" } },
  };
}
