import { FRAMES, SEAT, SPRITE, glassesSprite, hingeOf, type Tint } from "./glasses";
import { FRAME_COLORS, HAIR_COLORS, LENS_TINTS, getStyle, type Look } from "./styles";
import { LIPS_INNER, LIPS_OUTER, OVAL, getMeta, loadImage, type FaceScan, type Meta } from "./face-analysis";

export type Adjust = { size: number; x: number; y: number };
export type Layer = "hair" | "glasses" | "beard";
export const DEFAULT_ADJUST: Record<Layer, Adjust> = { hair: { size: 1, x: 0, y: 0 }, glasses: { size: 1, x: 0, y: 0 }, beard: { size: 1, x: 0, y: 0 } };
export type RenderOptions = { original?: boolean; removeHair?: boolean; removeBeard?: boolean; autoFrame?: boolean; showMesh?: boolean; adjust?: Record<Layer, Adjust>; maxSize?: number };
type View = { x: number; y: number; w: number; h: number };

const DEFAULT_HAIR = [62, 43, 33];
/** Frontal hair references can be rotated convincingly up to roughly a three-quarter view, not to a full profile. */
export const hairSupported = (scan: FaceScan | null) => !scan || Math.abs(scan.yaw) < 1.0;
function hairRgb(id: string, scan: FaceScan): number[] {
  const named = HAIR_COLORS.find((c) => c.id === id)?.rgb;
  if (named) return named;
  // The median of someone's hair sits in its shadows, so lift it slightly to match how the colour reads overall.
  return scan.removal?.hairColor ? scan.removal.hairColor.map((v) => Math.min(255, v * 1.12 + 4)) : DEFAULT_HAIR;
}

/** Re-colours a photographic overlay by mapping its luminance onto a shadow → base → highlight ramp. */
const tintCache = new Map<string, HTMLCanvasElement>();
async function tinted(key: string, rgb: number[]): Promise<HTMLCanvasElement> {
  const id = `${key}|${rgb.map((v) => Math.round(v)).join(",")}`;
  const hit = tintCache.get(id);
  if (hit) return hit;
  const img = await loadImage(`/images/overlays/${key}.webp`);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height), p = data.data;
  const hist = new Uint32Array(256);
  let total = 0;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 110) { hist[Math.round(0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2])]++; total++; }
  const pct = (q: number) => { let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * q) return v; } return 255; };
  const lo = pct(0.04), hi = Math.max(lo + 12, pct(0.97));
  const baseLum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
  const shadow = rgb.map((v) => v * 0.32), airy = Math.min(1, Math.max(0, (baseLum - 60) / 120));
  // Dark hair keeps warm, saturated highlights; light hair brightens toward white.
  const light = rgb.map((v) => Math.min(255, v * 1.75 + 14) * (1 - airy) + (v + (255 - v) * 0.45) * airy);
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const t = Math.pow(Math.min(1, Math.max(0, (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2] - lo) / (hi - lo))), 0.85);
    for (let c = 0; c < 3; c++) p[i + c] = t < 0.55 ? shadow[c] + (rgb[c] - shadow[c]) * (t / 0.55) : rgb[c] + (light[c] - rgb[c]) * ((t - 0.55) / 0.45);
  }
  ctx.putImageData(data, 0, 0);
  if (tintCache.size > 28) tintCache.delete(tintCache.keys().next().value as string);
  tintCache.set(id, canvas);
  return canvas;
}

/** Smart framing: zooms the preview to head and shoulders when the person is small in the photo. */
function viewRect(scan: FaceScan | null, w: number, h: number, auto: boolean): View {
  if (!scan || !auto) return { x: 0, y: 0, w, h };
  let vw = scan.faceWidth * 3.4, vh = vw * 1.2;
  if (vw >= w * 0.88 && vh >= h * 0.88) return { x: 0, y: 0, w, h };
  vw = Math.min(vw, w); vh = Math.min(vh, h);
  return { x: Math.min(w - vw, Math.max(0, scan.center.x - vw / 2)), y: Math.min(h - vh, Math.max(0, scan.center.y - vh * 0.46)), w: vw, h: vh };
}

export async function renderLook(canvas: HTMLCanvasElement, image: HTMLImageElement, scan: FaceScan | null, look: Look, options: RenderOptions = {}) {
  const w = image.naturalWidth, h = image.naturalHeight;
  const view = viewRect(scan, w, h, options.autoFrame !== false);
  const kv = Math.min((options.maxSize ?? 1200) / Math.max(view.w, view.h), 3);
  const active = !!scan && !options.original;
  const hairStyle = active && hairSupported(scan) && look.hair !== "none" ? getStyle(look.hair) : undefined;
  const beardStyle = active && look.beard !== "none" ? getStyle(look.beard) : undefined;
  const lipStyle = active && look.lips !== "none" ? getStyle(look.lips) : undefined;
  const frameId = active && look.glasses !== "none" && FRAMES[look.glasses] ? look.glasses : null;

  // Load every asset before touching the visible canvas so the preview never flashes half-drawn.
  let meta: Meta | null = null, hairImg: HTMLCanvasElement | null = null, beardImg: HTMLCanvasElement | null = null;
  if (scan && (hairStyle?.overlay || beardStyle?.overlay)) {
    meta = await getMeta();
    if (hairStyle?.overlay && meta.hair[hairStyle.overlay]) hairImg = await tinted(hairStyle.overlay, hairRgb(look.hairColor, scan));
    if (beardStyle?.overlay && meta.beard[beardStyle.overlay]) beardImg = await tinted(beardStyle.overlay, hairRgb(look.beardColor, scan));
  }

  canvas.width = Math.max(1, Math.round(view.w * kv));
  canvas.height = Math.max(1, Math.round(view.h * kv));
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.setTransform(kv, 0, 0, kv, -view.x * kv, -view.y * kv);
  ctx.drawImage(image, 0, 0);
  if (!scan || !active) { ctx.setTransform(1, 0, 0, 1, 0, 0); return; }

  const adjust = options.adjust ?? DEFAULT_ADJUST;
  const removal = scan.removal;
  if (removal?.shavePatch && beardStyle && options.removeBeard !== false) ctx.drawImage(removal.shavePatch, removal.rect.x, removal.rect.y, removal.rect.size, removal.rect.size);
  if (removal?.hairPatch && hairStyle && (options.removeHair !== false || !hairStyle.overlay)) ctx.drawImage(removal.hairPatch, removal.rect.x, removal.rect.y, removal.rect.size, removal.rect.size);
  if (lipStyle?.color) drawLips(ctx, scan, lipStyle.color, lipStyle.depth ?? 0.2);
  if (beardImg && beardStyle?.overlay && meta) drawBeard(ctx, canvas, beardImg, meta, beardStyle.overlay, scan, view, kv, adjust.beard, beardStyle.opacity ?? 0.96);
  // Glasses go on in two parts: the arms sit under the hair, the front sits over it.
  const glasses = frameId ? glassesPose(scan, frameId, look, adjust.glasses) : null;
  if (glasses) drawTemples(ctx, scan, glasses, kv);
  if (hairImg && hairStyle?.overlay && meta) drawHair(ctx, hairImg, meta.hair[hairStyle.overlay], scan, adjust.hair);
  if (glasses) drawFront(ctx, glasses, kv);
  if (options.showMesh) drawMesh(ctx, scan, kv);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

const warpCache = new WeakMap<HTMLCanvasElement, Map<number, HTMLCanvasElement>>();
/**
 * Rotates a frontal hair layer around the head like a label on a cylinder: the far side foreshortens and hides,
 * the near side opens up, and the newly visible back of the head is filled by mirroring the side hair.
 */
function yawWarp(img: HTMLCanvasElement, cx: number, radius: number, yaw: number): HTMLCanvasElement {
  const bucket = Math.round(yaw * 30);
  if (Math.abs(bucket) < 3) return img;
  let perImage = warpCache.get(img);
  if (!perImage) { perImage = new Map(); warpCache.set(img, perImage); }
  const hit = perImage.get(bucket);
  if (hit) return hit;
  const theta = bucket / 30, w = img.width, h = img.height;
  const src = img.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const out = ctx.createImageData(w, h), dst = out.data;
  for (let x = 0; x < w; x++) {
    const v = (x + 0.5 - cx) / radius;
    const sx = cx + (Math.abs(v) >= 1 ? v : Math.sin(Math.asin(v) - theta)) * radius - 0.5;
    if (sx < 0 || sx > w - 1) continue;
    const x0 = Math.floor(sx), x1 = Math.min(w - 1, x0 + 1), t = sx - x0;
    for (let y = 0; y < h; y++) {
      const a = (y * w + x0) * 4, b = (y * w + x1) * 4, o = (y * w + x) * 4;
      const wa = src[a + 3] * (1 - t), wb = src[b + 3] * t, alpha = wa + wb;
      if (alpha < 1) continue;
      dst[o] = (src[a] * wa + src[b] * wb) / alpha; dst[o + 1] = (src[a + 1] * wa + src[b + 1] * wb) / alpha; dst[o + 2] = (src[a + 2] * wa + src[b + 2] * wb) / alpha; dst[o + 3] = alpha;
    }
  }
  ctx.putImageData(out, 0, 0);
  if (perImage.size > 6) perImage.delete(perImage.keys().next().value as number);
  perImage.set(bucket, canvas);
  return canvas;
}

function drawHair(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, ref: Meta["hair"][string], scan: FaceScan, adj: Adjust) {
  const W = scan.faceWidth, { right, up, center } = scan;
  const cosY = Math.cos(scan.yaw), sinY = Math.sin(scan.yaw);
  // A head is deeper than it is wide, so its silhouette widens slightly as it turns.
  const silhouette = Math.sqrt(cosY * cosY + 1.5 * sinY * sinY);
  const scale = (W / ref.width) * 1.05 * adj.size;
  const layer = yawWarp(img, ref.cx, ref.width * 0.53, scan.yaw);
  // Anchor on the head's rotation axis (between the ears) at forehead height.
  const cx = center.x - right.x * sinY * W * 0.08, cy = center.y - right.y * sinY * W * 0.08;
  const forehead = scan.pts[10];
  const lift = (forehead.x - cx) * up.x + (forehead.y - cy) * up.y - adj.y * W;
  ctx.save();
  ctx.translate(cx + up.x * lift + right.x * adj.x * W, cy + up.y * lift + right.y * adj.x * W);
  ctx.rotate(scan.roll - ref.roll);
  ctx.scale(scale * silhouette, scale);
  ctx.drawImage(layer, -ref.cx, -ref.fy);
  ctx.restore();
}

function ring(path: Path2D, scan: FaceScan, indices: number[]) {
  indices.forEach((idx, j) => { const p = scan.pts[idx]; if (j) path.lineTo(p.x, p.y); else path.moveTo(p.x, p.y); });
  path.closePath();
}
function drawLips(ctx: CanvasRenderingContext2D, scan: FaceScan, color: string, depth: number) {
  const lips = new Path2D(), outline = new Path2D();
  ring(lips, scan, LIPS_OUTER); ring(lips, scan, LIPS_INNER); ring(outline, scan, LIPS_OUTER);
  ctx.save();
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineJoin = "round";
  ctx.lineWidth = scan.faceWidth * 0.012;
  // "color" keeps the lips' own shading and texture while replacing hue and saturation.
  ctx.globalCompositeOperation = "color"; ctx.globalAlpha = 0.82; ctx.fill(lips, "evenodd");
  ctx.globalAlpha = 0.3; ctx.stroke(outline);
  ctx.globalCompositeOperation = "multiply"; ctx.globalAlpha = depth; ctx.fill(lips, "evenodd");
  ctx.restore();
}

type GlassesPose = { id: string; cx: number; cy: number; angle: number; sx: number; sy: number; rgb: number[]; translucent: boolean; tint: Tint | null };
function glassesPose(scan: FaceScan, id: string, look: Look, adj: Adjust): GlassesPose {
  const pts = scan.pts;
  const eye = (a: number, b: number, iris: number) => pts[iris] ?? { x: (pts[a].x + pts[b].x) / 2, y: (pts[a].y + pts[b].y) / 2, z: (pts[a].z + pts[b].z) / 2 };
  let L = eye(33, 133, 468), R = eye(362, 263, 473);
  if ((R.x - L.x) * scan.right.x + (R.y - L.y) * scan.right.y < 0) [L, R] = [R, L];
  const flat = Math.hypot(R.x - L.x, R.y - L.y), deep = Math.hypot(R.x - L.x, R.y - L.y, R.z - L.z);
  const colorId = look.frameColor === "auto" ? FRAMES[id].color : look.frameColor;
  const lens = LENS_TINTS.find((t) => t.id === look.lens);
  const W = scan.faceWidth;
  return {
    id, cx: (L.x + R.x) / 2 + adj.x * W, cy: (L.y + R.y) / 2 + adj.y * W, angle: Math.atan2(R.y - L.y, R.x - L.x),
    // Pupils sit about 90 frame units apart, just inside the lens centres. Width follows the visible pupil distance,
    // so frames foreshorten naturally on turned faces while keeping their true height.
    sx: (flat / 90) * adj.size, sy: (Math.max(flat, deep) / 90) * adj.size,
    rgb: FRAME_COLORS.find((c) => c.id === colorId)?.rgb ?? [31, 28, 28], translucent: colorId === "crystal",
    tint: lens?.rgb ? { rgb: lens.rgb, alpha: lens.alpha ?? 0.6 } : null,
  };
}
function drawFront(ctx: CanvasRenderingContext2D, g: GlassesPose, kv: number) {
  const sprite = glassesSprite(g.id, g.rgb, g.tint, g.translucent), widthPx = 200 * g.sx * kv;
  ctx.save();
  ctx.translate(g.cx, g.cy); ctx.rotate(g.angle); ctx.scale(g.sx, g.sy);
  // A soft contact shadow is what makes frames look like they rest on the face instead of floating over it.
  ctx.shadowColor = "rgba(34,20,10,0.28)"; ctx.shadowBlur = widthPx * 0.022; ctx.shadowOffsetY = widthPx * 0.013;
  ctx.drawImage(sprite, -SPRITE.OX, -SPRITE.OY + SEAT, SPRITE.UW, SPRITE.UH);
  ctx.restore();
}
/** Arms run from each hinge back to the ear. On a turned head the near arm lengthens and the far one hides. */
function drawTemples(ctx: CanvasRenderingContext2D, scan: FaceScan, g: GlassesPose, kv: number) {
  const frame = FRAMES[g.id], [hx, hy] = hingeOf(g.id);
  const cos = Math.cos(g.angle), sin = Math.sin(g.angle), W = scan.faceWidth, sinY = Math.sin(scan.yaw);
  const thickness = Math.max(1.4 / kv, (frame.material === "acetate" || frame.brow ? frame.rim * 0.95 : Math.max(1.8, frame.rim)) * g.sy);
  ctx.save();
  ctx.lineCap = "round";
  ctx.globalAlpha = g.translucent ? 0.65 : 1;
  for (const side of [-1, 1]) {
    const ux = side * hx * g.sx, uy = (hy + SEAT) * g.sy;
    const hinge = { x: g.cx + ux * cos - uy * sin, y: g.cy + ux * sin + uy * cos };
    const edge = scan.pts[side < 0 ? 127 : 356];
    // The ear sits behind the edge of the face mesh, so it swings further out as the head turns away from that side.
    const back = Math.max(0, -side * sinY) * W * 0.22;
    const ear = { x: edge.x + side * scan.right.x * back, y: edge.y + side * scan.right.y * back };
    const reach = ((ear.x - hinge.x) * scan.right.x + (ear.y - hinge.y) * scan.right.y) * side;
    if (reach < W * 0.012) continue;
    ctx.beginPath(); ctx.moveTo(hinge.x, hinge.y); ctx.lineTo(ear.x, ear.y);
    ctx.lineWidth = thickness; ctx.strokeStyle = `rgb(${g.rgb.map((v) => Math.round(v * 0.82)).join(",")})`; ctx.stroke();
    ctx.lineWidth = thickness * 0.3; ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.stroke();
  }
  ctx.restore();
}

const EYE_A = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], EYE_B = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398];
/** Shows what the scanner sees: the landmark cloud, key contours and the head's axes. */
function drawMesh(ctx: CanvasRenderingContext2D, scan: FaceScan, kv: number) {
  const pts = scan.pts, dot = 1.5 / kv;
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  for (let i = 0; i < pts.length; i += 2) ctx.fillRect(pts[i].x - dot / 2, pts[i].y - dot / 2, dot, dot);
  ctx.lineJoin = "round"; ctx.lineWidth = 1.8 / kv; ctx.strokeStyle = "rgba(170,130,255,0.95)";
  for (const loop of [OVAL, EYE_A, EYE_B, LIPS_OUTER]) { const path = new Path2D(); ring(path, scan, loop); ctx.stroke(path); }
  ctx.strokeStyle = "rgba(120,200,150,0.95)";
  ctx.beginPath(); ctx.moveTo(pts[10].x, pts[10].y); ctx.lineTo(pts[152].x, pts[152].y); ctx.moveTo(pts[234].x, pts[234].y); ctx.lineTo(pts[454].x, pts[454].y); ctx.stroke();
  ctx.restore();
}

/** Extends the 478-point mesh with a ring pushed outward from the nose so beards can hang below the jaw. */
function extend(xy: number[]): number[] {
  const out = xy.slice(0, 956);
  while (out.length < 956) out.push(0);
  const cx = out[8], cy = out[9];
  for (const i of OVAL) out.push(out[i * 2] + (out[i * 2] - cx) * 1.3, out[i * 2 + 1] + (out[i * 2 + 1] - cy) * 1.3);
  return out;
}
const triangleCache = new Map<string, number[]>();
function beardTriangles(meta: Meta, key: string, ref: number[]): number[] {
  const hit = triangleCache.get(key);
  if (hit) return hit;
  const [bx0, by0, bx1, by1] = meta.beard[key].bbox;
  const all = meta.triangles.slice();
  for (let j = 0; j < OVAL.length; j++) { const n = (j + 1) % OVAL.length; all.push(OVAL[j], OVAL[n], 478 + j, OVAL[n], 478 + n, 478 + j); }
  const out: number[] = [];
  for (let i = 0; i < all.length; i += 3) {
    const xs = [ref[all[i] * 2], ref[all[i + 1] * 2], ref[all[i + 2] * 2]], ys = [ref[all[i] * 2 + 1], ref[all[i + 1] * 2 + 1], ref[all[i + 2] * 2 + 1]];
    if (Math.max(...xs) < bx0 || Math.min(...xs) > bx1 || Math.max(...ys) < by0 || Math.min(...ys) > by1) continue;
    out.push(all[i], all[i + 1], all[i + 2]);
  }
  triangleCache.set(key, out);
  return out;
}

let warp: HTMLCanvasElement | null = null;
/** Texture-maps the reference beard onto the user's face mesh triangle by triangle, so it follows jaw shape and head turn. */
function drawBeard(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, img: HTMLCanvasElement, meta: Meta, key: string, scan: FaceScan, view: View, kv: number, adj: Adjust, opacity: number) {
  const src = extend(meta.beard[key].pts);
  const flat: number[] = [];
  for (let i = 0; i < 478; i++) { const p = scan.pts[Math.min(i, scan.pts.length - 1)]; flat.push(p.x, p.y); }
  const dst = extend(flat);
  const tris = beardTriangles(meta, key, src);
  if (!warp) warp = document.createElement("canvas");
  if (warp.width !== canvas.width || warp.height !== canvas.height) { warp.width = canvas.width; warp.height = canvas.height; }
  const wctx = warp.getContext("2d")!;
  wctx.setTransform(1, 0, 0, 1, 0, 0);
  wctx.clearRect(0, 0, warp.width, warp.height);
  wctx.imageSmoothingQuality = "high";
  const pad = 0.9 / kv, iw = img.width, ih = img.height;
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t] * 2, b = tris[t + 1] * 2, c = tris[t + 2] * 2;
    const x0 = src[a], y0 = src[a + 1], x1 = src[b], y1 = src[b + 1], x2 = src[c], y2 = src[c + 1];
    const u0 = dst[a], v0 = dst[a + 1], u1 = dst[b], v1 = dst[b + 1], u2 = dst[c], v2 = dst[c + 1];
    const den = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1);
    const area = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
    // Skip degenerate triangles and those facing away from the camera on a turned head.
    if (Math.abs(den) < 1e-3 || Math.abs(area) < 1e-3 || den * area < 0) continue;
    const ma = (u0 * (y1 - y2) + u1 * (y2 - y0) + u2 * (y0 - y1)) / den, mc = (u0 * (x2 - x1) + u1 * (x0 - x2) + u2 * (x1 - x0)) / den, me = (u0 * (x1 * y2 - x2 * y1) + u1 * (x2 * y0 - x0 * y2) + u2 * (x0 * y1 - x1 * y0)) / den;
    const mb = (v0 * (y1 - y2) + v1 * (y2 - y0) + v2 * (y0 - y1)) / den, md = (v0 * (x2 - x1) + v1 * (x0 - x2) + v2 * (x1 - x0)) / den, mf = (v0 * (x1 * y2 - x2 * y1) + v1 * (x2 * y0 - x0 * y2) + v2 * (x0 * y1 - x1 * y0)) / den;
    const mx = (u0 + u1 + u2) / 3, my = (v0 + v1 + v2) / 3;
    const grow = (u: number, v: number) => { const dx = u - mx, dy = v - my, l = Math.hypot(dx, dy) || 1; return [u + (dx / l) * pad, v + (dy / l) * pad]; };
    const [e0x, e0y] = grow(u0, v0), [e1x, e1y] = grow(u1, v1), [e2x, e2y] = grow(u2, v2);
    wctx.save();
    wctx.setTransform(kv, 0, 0, kv, -view.x * kv, -view.y * kv);
    wctx.beginPath(); wctx.moveTo(e0x, e0y); wctx.lineTo(e1x, e1y); wctx.lineTo(e2x, e2y); wctx.closePath(); wctx.clip();
    const minX = Math.min(e0x, e1x, e2x), minY = Math.min(e0y, e1y, e2y);
    wctx.clearRect(minX - 1, minY - 1, Math.max(e0x, e1x, e2x) - minX + 2, Math.max(e0y, e1y, e2y) - minY + 2);
    wctx.transform(ma, mb, mc, md, me, mf);
    const sx = Math.max(0, Math.floor(Math.min(x0, x1, x2)) - 2), sy = Math.max(0, Math.floor(Math.min(y0, y1, y2)) - 2);
    const sw = Math.min(iw, Math.ceil(Math.max(x0, x1, x2)) + 2) - sx, sh = Math.min(ih, Math.ceil(Math.max(y0, y1, y2)) + 2) - sy;
    if (sw > 0 && sh > 0) wctx.drawImage(img, sx, sy, sw, sh, sx, sy, sw, sh);
    wctx.restore();
  }
  const mouth = scan.pts[13], cx = (mouth.x - view.x) * kv, cy = (mouth.y - view.y) * kv;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = opacity;
  ctx.translate(cx + adj.x * scan.faceWidth * kv, cy + adj.y * scan.faceWidth * kv);
  ctx.scale(adj.size, adj.size);
  ctx.translate(-cx, -cy);
  ctx.drawImage(warp, 0, 0);
  ctx.restore();
}

export function exportPreview(canvas: HTMLCanvasElement, maxWidth = 720) {
  const preview = document.createElement("canvas");
  const scale = Math.min(1, maxWidth / canvas.width);
  preview.width = Math.round(canvas.width * scale); preview.height = Math.round(canvas.height * scale);
  preview.getContext("2d")!.drawImage(canvas, 0, 0, preview.width, preview.height);
  return preview.toDataURL("image/jpeg", 0.86);
}
