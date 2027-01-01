import type { FaceData } from "./vision";

export type Material = "acetate" | "metal" | "rimless";
/** Lens outline parameters. `top`/`bottom` are superellipse exponents (2 = round, higher = squarer). */
export type Shape = { a: number; b: number; top?: number; bottom?: number; taper?: number; sweep?: number; lean?: number; dy?: number; poly?: number };
export type Frame = { shape: Shape; center: number; rim: number; material: Material; color: string; brow?: boolean; double?: boolean; rivets?: boolean };
export type Tint = { rgb: number[]; alpha: number };

/**
 * Frame geometry lives in a 200-unit system where 200 units is roughly the width of a face:
 * lens centres sit on the pupils (about 47 units either side of the nose) and y = 0 is the eye line.
 */
export const FRAMES: Record<string, Frame> = {
  "rounded-acetate": { shape: { a: 34.5, b: 32.5, top: 2.15, bottom: 2 }, center: 47, rim: 5.6, material: "acetate", color: "tortoise", rivets: true },
  panto: { shape: { a: 35, b: 31, top: 2.9, bottom: 2.05 }, center: 47, rim: 4.4, material: "acetate", color: "crystal" },
  wayfarer: { shape: { a: 38.5, b: 28.5, top: 6, bottom: 3, taper: 0.17, sweep: 2.5 }, center: 48.5, rim: 6, material: "acetate", color: "black", rivets: true },
  "soft-square": { shape: { a: 38, b: 29, top: 4.6, bottom: 4.2 }, center: 48.5, rim: 5, material: "acetate", color: "black" },
  "slim-rectangle": { shape: { a: 39, b: 20.5, top: 6.5, bottom: 6 }, center: 48.5, rim: 4.4, material: "acetate", color: "navy" },
  browline: { shape: { a: 38.5, b: 28, top: 5, bottom: 2.7, taper: 0.12 }, center: 48.5, rim: 1.7, material: "metal", color: "black", brow: true, rivets: true },
  aviator: { shape: { a: 38.5, b: 33, top: 3.4, bottom: 2.25, taper: 0.1, lean: 5, dy: 3 }, center: 48.5, rim: 2, material: "metal", color: "gold", double: true },
  navigator: { shape: { a: 39, b: 30, top: 4.5, bottom: 3.6, taper: 0.1, dy: 2 }, center: 48.5, rim: 2.1, material: "metal", color: "silver", double: true },
  "round-metal": { shape: { a: 34.5, b: 33 }, center: 46.5, rim: 1.9, material: "metal", color: "gold" },
  hexagon: { shape: { a: 37, b: 33, poly: 6 }, center: 47.5, rim: 2, material: "metal", color: "silver" },
  rimless: { shape: { a: 37, b: 25, top: 3.6, bottom: 3.2 }, center: 47, rim: 1, material: "rimless", color: "silver" },
  "oval-wire": { shape: { a: 37, b: 25.5 }, center: 46.5, rim: 1.9, material: "metal", color: "gold" },
  "cat-eye": { shape: { a: 39.5, b: 27.5, top: 3, bottom: 2.3, sweep: 9, taper: 0.1 }, center: 48.5, rim: 5.2, material: "acetate", color: "burgundy" },
  "slim-cat": { shape: { a: 38.5, b: 19.5, top: 3.6, bottom: 2.6, sweep: 8, taper: 0.12 }, center: 48, rim: 4.6, material: "acetate", color: "black" },
  butterfly: { shape: { a: 44.5, b: 36, top: 3, bottom: 2.4, sweep: 8, taper: 0.12, dy: 4 }, center: 53, rim: 5.4, material: "acetate", color: "blush" },
  oversized: { shape: { a: 44, b: 37, top: 4.2, bottom: 4, dy: 6 }, center: 53, rim: 5.2, material: "acetate", color: "tortoise" },
  "black-round": { shape: { a: 35, b: 32, top: 2.1, bottom: 2 }, center: 47, rim: 6.5, material: "acetate", color: "black", rivets: true },
  "black-square": { shape: { a: 38, b: 29, top: 5, bottom: 4.5 }, center: 49, rim: 6.3, material: "acetate", color: "black", rivets: true },
  "black-rectangle": { shape: { a: 40, b: 22, top: 7, bottom: 6 }, center: 49, rim: 5.6, material: "acetate", color: "black" },
  "black-cat": { shape: { a: 39, b: 26, top: 3.2, bottom: 2.4, sweep: 8, taper: 0.08 }, center: 49, rim: 6.2, material: "acetate", color: "black", rivets: true },
  "sun-classic": { shape: { a: 41, b: 31, top: 5.5, bottom: 3, taper: 0.15, sweep: 2 }, center: 51, rim: 6.8, material: "acetate", color: "black", rivets: true },
  "sun-round": { shape: { a: 39, b: 36, top: 2.1, bottom: 2 }, center: 50, rim: 5.8, material: "acetate", color: "black" },
  "sun-aviator": { shape: { a: 40, b: 35, top: 3.4, bottom: 2.15, taper: 0.09, lean: 5, dy: 3 }, center: 50, rim: 2.9, material: "metal", color: "black", double: true },
  "sun-sport": { shape: { a: 41, b: 21.5, top: 6, bottom: 3.5, taper: 0.08, sweep: 2 }, center: 50, rim: 5, material: "acetate", color: "black" },
  "sun-butterfly": { shape: { a: 45, b: 37, top: 3.1, bottom: 2.4, sweep: 9, taper: 0.1, dy: 5 }, center: 54, rim: 6.4, material: "acetate", color: "black" },
  "sun-cat": { shape: { a: 40, b: 26.5, top: 3, bottom: 2.4, sweep: 10, taper: 0.12 }, center: 50, rim: 5.6, material: "acetate", color: "black" },
};

/** Sprite canvas geometry: UW × UH units drawn at Q pixels per unit, with the origin (bridge, eye line) at OX, OY. */
export const SPRITE = { Q: 4, UW: 264, UH: 152, OX: 132, OY: 70 };
/** Real frames rest on the nose with the pupils a little above the lens centre, so the whole frame sits this far below the eye line. */
export const SEAT = 5;
const P = (n: number) => Number(n.toFixed(2));
const N_POINTS = 96;

/** Smooth lens outline in a local frame where +x points toward the temple. */
function outline(s: Shape): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < N_POINTS; i++) {
    const t = (i / N_POINTS) * Math.PI * 2, cos = Math.cos(t), sin = Math.sin(t);
    let x: number, y: number;
    if (s.poly) {
      const seg = (Math.PI * 2) / s.poly, local = (((t % seg) + seg) % seg) - seg / 2, r = (Math.cos(seg / 2) / Math.cos(local)) * 1.06;
      x = s.a * r * cos; y = s.b * r * sin;
    } else {
      const e = 2 / (sin < 0 ? s.top ?? 2 : s.bottom ?? 2);
      x = s.a * Math.sign(cos) * Math.pow(Math.abs(cos), e);
      y = s.b * Math.sign(sin) * Math.pow(Math.abs(sin), e);
    }
    const down = Math.max(0, y / s.b), out = Math.max(0, x / s.a);
    if (s.taper) x *= 1 - s.taper * down;            // narrower toward the cheek
    if (s.lean) x += s.lean * down;                   // teardrop leaning away from the nose
    if (s.sweep) { const lift = s.sweep * out * out; if (y < 0) x += lift * 0.4; y -= lift * (y < 0 ? 1 : 0.35); } // upswept outer corner
    pts.push([x, y + (s.dy ?? 0)]);
  }
  return pts;
}
const toPath = (pts: [number, number][], cx: number, dir: number, from = 0, to = pts.length, close = true) => {
  let d = "";
  for (let i = from; i < to; i++) { const [x, y] = pts[((i % pts.length) + pts.length) % pts.length]; d += `${i === from ? "M" : "L"}${P(cx + dir * x)} ${P(y)}`; }
  return close ? `${d}Z` : d;
};

/** Where the arms attach, in frame units (x is mirrored for the other side). */
export function hingeOf(id: string): [number, number] {
  const f = FRAMES[id] ?? FRAMES["rounded-acetate"], s = f.shape;
  return [f.center + s.a + (f.material === "acetate" || f.brow ? f.rim + 4.5 : 5.5), (s.dy ?? 0) - s.b * 0.48 - (s.sweep ?? 0) * 0.6];
}

const sprites = new Map<string, HTMLCanvasElement>();
/**
 * Renders the front of a pair of glasses once, at high resolution: shaded rims cut around real lens openings,
 * bridge, end pieces, nose pads, and lenses with tint, edge thickness and reflections. The try-on engine and
 * the catalogue thumbnails both draw this same sprite.
 */
export function glassesSprite(id: string, rgb: number[], tint: Tint | null, translucent = false): HTMLCanvasElement {
  const key = `${id}|${rgb.map((v) => Math.round(v)).join(",")}|${tint ? `${tint.rgb.join(",")},${tint.alpha}` : "clear"}|${translucent}`;
  const hit = sprites.get(key);
  if (hit) return hit;
  const { Q, UW, UH, OX, OY } = SPRITE;
  const f = FRAMES[id] ?? FRAMES["rounded-acetate"], s = f.shape, dy = s.dy ?? 0, rim = f.rim;
  const layer = () => {
    const canvas = document.createElement("canvas");
    canvas.width = UW * Q; canvas.height = UH * Q;
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(Q, 0, 0, Q, OX * Q, OY * Q);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    return { canvas, ctx };
  };
  const lens = layer(), frame = layer(), L = lens.ctx, F = frame.ctx;
  const base = outline(s), dirs = [-1, 1] as const;
  const paths = dirs.map((dir) => new Path2D(toPath(base, dir * f.center, dir)));
  const top = dy - s.b - (s.sweep ?? 0) - 8, bottom = dy + s.b + 8;

  // Lenses: tint, a soft diagonal sheen, a darker edge for thickness and a small glint.
  paths.forEach((path, i) => {
    const cx = dirs[i] * f.center;
    L.save();
    L.clip(path);
    if (tint) {
      const g = L.createLinearGradient(0, dy - s.b, 0, dy + s.b);
      g.addColorStop(0, `rgba(${tint.rgb.join(",")},${tint.alpha})`);
      g.addColorStop(1, `rgba(${tint.rgb.join(",")},${tint.alpha * 0.66})`);
      L.fillStyle = g;
    } else L.fillStyle = "rgba(206,222,236,0.07)";
    L.fillRect(cx - s.a - 16, top - 8, s.a * 2 + 32, bottom - top + 16);
    const sheen = L.createLinearGradient(cx - s.a, dy - s.b, cx + s.a * 0.6, dy + s.b);
    sheen.addColorStop(0, "rgba(255,255,255,0)"); sheen.addColorStop(0.2, "rgba(255,255,255,0.2)"); sheen.addColorStop(0.31, "rgba(255,255,255,0.03)");
    sheen.addColorStop(0.47, "rgba(255,255,255,0.11)"); sheen.addColorStop(0.6, "rgba(255,255,255,0)"); sheen.addColorStop(1, "rgba(255,255,255,0)");
    L.fillStyle = sheen;
    L.fillRect(cx - s.a - 16, top - 8, s.a * 2 + 32, bottom - top + 16);
    L.strokeStyle = tint ? "rgba(0,0,0,0.28)" : "rgba(70,84,104,0.13)"; L.lineWidth = 5; L.stroke(path);
    L.strokeStyle = "rgba(255,255,255,0.45)"; L.lineWidth = 1.4;
    L.beginPath(); L.ellipse(cx - s.a * 0.28, dy - s.b * 0.42, s.a * 0.5, s.b * 0.34, -0.45, Math.PI * 1.08, Math.PI * 1.5); L.stroke();
    L.restore();
  });

  // Frame silhouette first, in flat colour.
  const solid = `rgb(${rgb.map((v) => Math.round(v)).join(",")})`, wire = "rgb(186,178,164)";
  const inner = f.center - s.a, bridgeY = dy - s.b * 0.28, [hx, hy] = hingeOf(id);
  F.strokeStyle = f.brow ? wire : solid;
  if (f.material === "rimless") { F.globalAlpha = 0.5; F.lineWidth = 1.1; paths.forEach((p) => F.stroke(p)); F.globalAlpha = 1; }
  else { F.lineWidth = rim * 2; paths.forEach((p) => F.stroke(p)); }
  F.strokeStyle = solid;
  if (f.brow) { F.lineWidth = 10; dirs.forEach((dir) => F.stroke(new Path2D(toPath(base, dir * f.center, dir, Math.round(N_POINTS * 0.46), Math.round(N_POINTS * 1.04), false)))); }
  F.lineWidth = f.material === "acetate" || f.brow ? rim * 1.5 + (f.brow ? 5 : 0) : Math.max(1.8, rim * 1.1);
  dirs.forEach((dir) => { F.beginPath(); F.moveTo(dir * (f.center + s.a - 1), hy); F.lineTo(dir * hx, hy); F.stroke(); });
  F.strokeStyle = f.brow ? wire : solid;
  F.lineWidth = f.material === "acetate" ? rim * 1.15 : Math.max(1.8, rim * 1.05);
  F.beginPath(); F.moveTo(-inner - 0.5, bridgeY); F.quadraticCurveTo(0, bridgeY - inner * 0.62, inner + 0.5, bridgeY); F.stroke();
  if (f.double) { F.lineWidth = Math.max(1.8, rim); F.beginPath(); F.moveTo(-inner - 3, dy - s.b * 0.86); F.lineTo(inner + 3, dy - s.b * 0.86); F.stroke(); }
  if (f.material !== "rimless") { F.globalCompositeOperation = "destination-out"; paths.forEach((p) => F.fill(p)); }

  // Then light it: everything below only paints where the frame already exists.
  F.globalCompositeOperation = "source-atop";
  const shade = F.createLinearGradient(0, top, 0, bottom);
  if (f.material === "acetate") { shade.addColorStop(0, "rgba(255,255,255,0.26)"); shade.addColorStop(0.45, "rgba(255,255,255,0)"); shade.addColorStop(1, "rgba(0,0,0,0.3)"); }
  else { shade.addColorStop(0, "rgba(255,255,255,0.45)"); shade.addColorStop(0.3, "rgba(255,255,255,0)"); shade.addColorStop(0.55, "rgba(0,0,0,0.2)"); shade.addColorStop(0.8, "rgba(255,255,255,0.24)"); shade.addColorStop(1, "rgba(0,0,0,0.26)"); }
  F.fillStyle = shade;
  F.fillRect(-OX, -OY, UW, UH);
  if (f.color === "tortoise" && rgb[0] > rgb[2] + 40 && f.material === "acetate") {
    for (let k = 0; k < 90; k++) {
      const r1 = (Math.imul(k + 7, 2654435761) >>> 0) / 4294967296, r2 = (Math.imul(k + 91, 40503 * 65537) >>> 0) / 4294967296, r3 = (Math.imul(k + 13, 2246822519) >>> 0) / 4294967296;
      F.fillStyle = k % 3 ? "rgba(46,24,10,0.6)" : "rgba(214,150,70,0.42)";
      F.beginPath(); F.ellipse((r1 - 0.5) * 210, top + r2 * (bottom - top), 4 + r3 * 9, 3 + r1 * 5, r2 * 3, 0, Math.PI * 2); F.fill();
    }
  }
  if (f.material !== "rimless") {
    const bevel = F.createLinearGradient(0, top, 0, bottom);
    bevel.addColorStop(0, "rgba(255,255,255,0.55)"); bevel.addColorStop(0.5, "rgba(255,255,255,0.08)"); bevel.addColorStop(1, "rgba(0,0,0,0.32)");
    F.strokeStyle = bevel; F.lineWidth = Math.max(1, rim * 0.5);
    paths.forEach((p) => F.stroke(p));
  }
  F.globalCompositeOperation = "source-over";
  if (f.rivets) { F.fillStyle = "rgba(236,229,214,0.95)"; dirs.forEach((dir) => { for (const off of [-1.7, 1.7]) { F.beginPath(); F.arc(dir * (f.center + s.a + rim * 0.35), hy + off, 0.85, 0, Math.PI * 2); F.fill(); } }); }
  if (f.material !== "acetate") {
    F.fillStyle = "rgba(255,255,255,0.42)"; F.strokeStyle = "rgba(160,152,140,0.9)"; F.lineWidth = 0.7;
    dirs.forEach((dir) => { F.beginPath(); F.ellipse(dir * (inner - 1.5), bridgeY + 15, 2.4, 4.4, dir * -0.35, 0, Math.PI * 2); F.fill(); F.stroke(); });
  }

  L.setTransform(1, 0, 0, 1, 0, 0);
  L.globalAlpha = translucent ? 0.62 : 1;
  L.drawImage(frame.canvas, 0, 0);
  if (sprites.size > 40) sprites.delete(sprites.keys().next().value as string);
  sprites.set(key, lens.canvas);
  return lens.canvas;
}

export const FRAME_COLORS = [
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
] as const;

export const LENS_TINTS = [
  { id: "clear", name: "Clear", rgb: null, alpha: 0 },
  { id: "smoke", name: "Smoke", rgb: [28, 28, 33], alpha: 0.78 },
  { id: "amber", name: "Amber", rgb: [96, 60, 30], alpha: 0.7 },
  { id: "green", name: "Green", rgb: [38, 62, 48], alpha: 0.74 },
  { id: "rose", name: "Rose", rgb: [200, 96, 128], alpha: 0.4 },
  { id: "blue", name: "Blue", rgb: [70, 122, 196], alpha: 0.38 },
] as const;

export function renderGlasses(ctx: CanvasRenderingContext2D, face: FaceData, id: string, colorId: string, lensId: string) {
  const frame = FRAMES[id];
  if (!frame) return;

  const eye = (a: number, b: number) => ({
    x: (face.lm[a].x + face.lm[b].x) / 2,
    y: (face.lm[a].y + face.lm[b].y) / 2,
  });
  let left = eye(33, 133);
  let right = eye(263, 362);
  if (left.x > right.x) [left, right] = [right, left];

  const distance = Math.hypot(right.x - left.x, right.y - left.y);
  if (distance < 12) return;
  const angle = Math.atan2(right.y - left.y, right.x - left.x);
  const scale = distance / (2 * frame.center);
  const frameColorId = colorId === "auto" ? frame.color : colorId;
  const frameColor = FRAME_COLORS.find((color) => color.id === frameColorId);
  const tintColor = LENS_TINTS.find((tint) => tint.id === lensId);
  const rgb = frameColor?.rgb ?? FRAME_COLORS.find((color) => color.id === frame.color)?.rgb ?? [31, 28, 28];
  const tint = tintColor?.rgb ? { rgb: [...tintColor.rgb], alpha: tintColor.alpha } : null;
  const sprite = glassesSprite(id, [...rgb], tint, frameColorId === "crystal");

  ctx.save();
  ctx.translate((left.x + right.x) / 2, (left.y + right.y) / 2);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.drawImage(sprite, -SPRITE.OX, -SPRITE.OY + SEAT, SPRITE.UW, SPRITE.UH);
  ctx.restore();
}
