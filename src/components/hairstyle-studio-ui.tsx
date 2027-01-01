"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import { ArrowUpRight, Camera, Heart, ScanFace, Scissors, ShieldCheck, Sparkles, WandSparkles, X } from "lucide-react";
import { FRAMES, glassesSprite } from "@/lib/hairstyle-engine/glasses";
import { FRAME_COLORS, LENS_TINTS, type Style } from "@/lib/hairstyle-engine/styles";

type IconProps = { size?: number; className?: string };
export function BeardIcon({ size = 20, ...props }: IconProps) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d="M5 5v7c0 5 4 8 7 9 3-1 7-4 7-9V5M5 9c2 0 3 3 7 3s5-3 7-3M8 15l4 3 4-3M9 8l3 1 3-1" /></svg>;
}
export function LipsIcon({ size = 20, ...props }: IconProps) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d="M2.5 12c3-4 5.5-5.5 7.3-4.6.9.4 1.5.9 2.2.9s1.300-.5 2.200-.9C16 6.500 18.500 8 21.500 12c-3 4.500-6 6-9.500 6s-6.500-1.500-9.500-6Z" /><path d="M2.500 12h19" /></svg>;
}
export function Brand({ small = false }: { small?: boolean }) {
  return <span className={`brand ${small ? "brand-small" : ""}`}><span className="brand-mark"><Sparkles size={small ? 19 : 23} strokeWidth={1.8} /></span><span>looksy<span className="brand-dot">.</span></span>{!small && <span className="ai-label">AI</span>}</span>;
}

/** Catalogue and hero artwork drawn with the same sprite the try-on engine uses, so thumbnails match the result. */
export function GlassesThumb({ id, colorId, lensId, className = "" }: { id: string; colorId?: string; lensId?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const frame = FRAMES[id] ?? FRAMES["rounded-acetate"];
    const chosen = colorId && colorId !== "auto" ? colorId : frame.color;
    const rgb = FRAME_COLORS.find((c) => c.id === chosen)?.rgb ?? [31, 28, 28];
    const lens = LENS_TINTS.find((t) => t.id === lensId);
    const sprite = glassesSprite(id, rgb, lens?.rgb ? { rgb: lens.rgb, alpha: lens.alpha ?? 0.6 } : null, chosen === "crystal");
    canvas.width = sprite.width / 2; canvas.height = sprite.height / 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(sprite, 0, 0, canvas.width, canvas.height);
  }, [id, colorId, lensId]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

export function StyleThumbnail({ style, children }: { style: Style; children?: ReactNode }) {
  if (style.category === "glasses") return <div className="style-thumbnail glasses-thumbnail"><GlassesThumb id={style.id} lensId={style.defaultLens} />{children}</div>;
  if (style.category === "lips") {
    return (
      <div className="style-thumbnail lips-thumbnail">
        <svg viewBox="0 0 120 64" aria-hidden="true">
          <path d="M8 32Q30 10 48 17Q60 24 72 17Q90 10 112 32Q86 36 60 33Q34 36 8 32Z" fill={style.color} />
          <path d="M8 32Q34 37 60 34Q86 37 112 32Q94 58 60 58Q26 58 8 32Z" fill={style.color} opacity=".86" />
          <path d="M40 43Q60 49 82 42" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
        {children}
      </div>
    );
  }
  if (!style.thumb) return <div className="style-thumbnail plain-thumbnail"><WandSparkles size={24} strokeWidth={1.5} /><span>AI HAIR REMOVAL</span>{children}</div>;
  return <div className={`style-thumbnail photo-thumbnail ${style.category === "beard" ? "beard-thumbnail" : ""}`}><Image src={`/images/thumbs/${style.thumb}.jpg`} alt="" aria-hidden="true" width={68} height={68} loading="lazy" decoding="async" />{children}</div>;
}

export function Modal({ title, children, onClose, wide = false, eyebrow }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean; eyebrow?: string }) {
  const dialog = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.focus();
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
      if (event.key === "Tab") {
        const items = dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select, [tabindex="0"]');
        if (!items?.length) return;
        const first = items[0], last = items[items.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", handler);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", handler); previous?.focus(); };
  }, []);
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={`modal ${wide ? "modal-wide" : ""}`} ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2>{title}</h2></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={21} /></button></div>
        {children}
      </div>
    </div>
  );
}

export function HowItWorks({ onClose, onStart }: { onClose: () => void; onStart: () => void }) {
  const steps = [
    { icon: Camera, title: "Start with any photo", text: "Upload a picture or open your camera. Turned heads, full-body shots and tight close-ups all work — the scanner zooms, pads, brightens, rotates and re-checks until it locks onto your face." },
    { icon: ScanFace, title: "Smart scan maps you in 3D", text: "478 landmarks measure your proportions and head angle, while hair segmentation finds every strand and your skin tone sets a personal colour palette." },
    { icon: WandSparkles, title: "Your hair is cleared, then restyled", text: "Before a new cut goes on, your current hair is removed and the scalp and background are rebuilt, so nothing peeks out underneath." },
    { icon: Heart, title: "Mix, tweak and keep", text: "Try different cuts and colours, compare with your original, then save or download a preview to discuss with your stylist." },
  ];
  return (
    <Modal title="A smarter mirror, in four steps." eyebrow="HOW LOOKSY WORKS" onClose={onClose}>
      <div className="how-steps">{steps.map((item, index) => <div className="how-step" key={item.title}><span className="how-icon"><item.icon size={23} /></span><div><span className="step-label">STEP 0{index + 1}</span><h3>{item.title}</h3><p>{item.text}</p></div></div>)}</div>
      <div className="privacy-note"><ShieldCheck size={18} /><p>Everything runs in your browser. Previews are an illustrative style guide rather than a photorealistic transformation, and work best on faces turned less than about 45°.</p></div>
      <button className="button button-primary modal-cta" onClick={() => { onClose(); onStart(); }}><Sparkles size={18} /> Let’s find my look <ArrowUpRight size={18} /></button>
    </Modal>
  );
}

export function PrivacyDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Your face. Your photo. Your choice." eyebrow="A PRIVATE LITTLE GLOW-UP" onClose={onClose}>
      <div className="text-content">
        <ShieldCheck className="large-purple-icon" size={40} />
        <h3>All analysis happens on your device.</h3>
        <p>Face landmarks, hair segmentation and hair removal run on locally hosted models inside your browser. Your photo is never sent to an external AI provider. Only a few anonymous proportions and an average skin colour are sent to our recommendation service.</p>
        <h3>Saving is always your choice.</h3>
        <p>When you tap the heart, the displayed preview and your style choices are stored in this app’s database, linked to a private browser cookie. No account is needed, and you can delete a saved look at any time.</p>
        <h3>A guide, not a judgment.</h3>
        <p>Face shape, skin tone and pose are estimates, and there is no single “best” way to look. Hair removal rebuilds what is behind your hair by estimation, so treat results as inspiration and talk to a professional before a big change. The men’s and women’s studios are simply two catalogues — use whichever you like.</p>
      </div>
    </Modal>
  );
}

export function EmptyLooks({ onClose }: { onClose: () => void }) {
  return <div className="empty-looks"><span className="empty-heart"><Heart size={35} strokeWidth={1.4} /></span><h3>A little collection of possibilities.</h3><p>Try a style and tap the heart to keep it here.<br />Your next favourite look is waiting.</p><button className="button button-primary" onClick={onClose}><Scissors size={17} /> Explore the studio</button></div>;
}
