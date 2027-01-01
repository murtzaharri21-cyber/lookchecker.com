import { useState } from "react";
import { Check, Glasses } from "lucide-react";
import type { StudioState } from "../lib/compose";
import type { FaceShape } from "../lib/geom";
import { FRAME_COLORS, FRAMES, LENS_TINTS } from "../lib/glasses";
import { cn } from "../utils/cn";
import { Chip, Section } from "./ui";

type Upd = (partial: Partial<StudioState>) => void;
type FrameGroup = "all" | "sun";

const RECOMMENDED_FRAMES: Record<FaceShape, string[]> = {
  Oval: ["rounded-acetate", "panto", "wayfarer", "aviator", "round-metal"],
  Round: ["wayfarer", "soft-square", "slim-rectangle", "browline", "navigator"],
  Square: ["rounded-acetate", "panto", "round-metal", "oval-wire", "aviator"],
  Heart: ["panto", "round-metal", "oval-wire", "browline", "cat-eye"],
  Oblong: ["oversized", "round-metal", "aviator", "butterfly", "panto"],
  Diamond: ["cat-eye", "oval-wire", "browline", "panto", "butterfly"],
};

function titleCase(value: string) {
  return value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function colorValue(rgb: readonly number[] | null) {
  return rgb ? `rgb(${rgb.join(",")})` : "linear-gradient(135deg, #c8a47a, #523c35)";
}

export function GlassesPanel({ st, upd, shape }: { st: StudioState; upd: Upd; shape: FaceShape }) {
  const [group, setGroup] = useState<FrameGroup>("all");
  const frames = Object.keys(FRAMES).filter((id) => group === "all" || id.startsWith("sun-"));
  const recommended = new Set(RECOMMENDED_FRAMES[shape]);

  return (
    <div className="space-y-4">
      <Section title="Frames">
        <p className="mb-3 text-[12px] leading-relaxed text-stone-400">Choose a frame to place it over your eyes. Optical and sun styles are fitted to your detected eye line.</p>
        <div className="mb-3 flex flex-wrap gap-2">
          {(
            [
              ["all", "All frames"],
              ["sun", "Sunglasses"],
            ] as const
          ).map(([key, label]) => (
            <Chip key={key} active={group === key} onClick={() => setGroup(key)}>{label}</Chip>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <button
            type="button"
            aria-pressed={!st.glassesId}
            onClick={() => upd({ glassesId: null })}
            className={cn("flex min-h-[76px] items-center gap-2 rounded-xl border p-2.5 text-left transition", !st.glassesId ? "border-[#f3c3a3] bg-[#f3c3a3]/10 text-white" : "border-white/10 text-stone-400 hover:border-white/25")}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5"><Check size={17} /></span>
            <span className="text-[12px] font-medium">No glasses</span>
          </button>
          {frames.map((id) => {
            const active = st.glassesId === id;
            const frame = FRAMES[id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => upd({ glassesId: id })}
                className={cn("flex min-h-[76px] items-center gap-2 rounded-xl border p-2.5 text-left transition", active ? "border-[#f3c3a3] bg-[#f3c3a3]/10 text-white" : "border-white/10 text-stone-300 hover:border-white/25")}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-[#f3c3a3]"><Glasses size={20} strokeWidth={1.6} /></span>
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-medium">{titleCase(id.replace(/^sun-/, ""))}</span>
                  <span className="mt-0.5 block text-[10px] capitalize text-stone-500">{frame.material} · {id.startsWith("sun-") ? "sun" : "optical"}</span>
                  {recommended.has(id.replace(/^sun-/, "")) && <span className="mt-1 inline-block rounded-full bg-[#f3c3a3]/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#f3c3a3]">For {shape}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Frame colour">
        <div className="flex flex-wrap gap-2.5">
          {FRAME_COLORS.map((color) => (
            <button
              key={color.id}
              type="button"
              aria-label={color.name}
              aria-pressed={st.frameColor === color.id}
              title={color.name}
              onClick={() => upd({ frameColor: color.id })}
              className={cn("group flex items-center gap-1.5 rounded-full border px-2 py-1 text-[11px] transition", st.frameColor === color.id ? "border-[#f3c3a3] text-white" : "border-white/10 text-stone-400 hover:border-white/25")}
            >
              <span className="h-4 w-4 rounded-full border border-white/20" style={{ background: colorValue(color.rgb) }} />
              {color.name}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Lens tint">
        <div className="flex flex-wrap gap-2">
          {LENS_TINTS.map((tint) => (
            <button
              key={tint.id}
              type="button"
              aria-pressed={st.lensTint === tint.id}
              onClick={() => upd({ lensTint: tint.id })}
              className={cn("rounded-full border px-3 py-1.5 text-[11px] transition", st.lensTint === tint.id ? "border-[#f3c3a3] bg-[#f3c3a3]/10 text-white" : "border-white/10 text-stone-400 hover:border-white/25")}
            >
              {tint.name}
            </button>
          ))}
        </div>
      </Section>
    </div>
  );
}
