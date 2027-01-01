"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Clock, RotateCcw, Sparkles, Sun, Moon, CalendarDays, LockKeyhole } from "lucide-react";
import { PhotoCapture } from "@/components/photo-capture";
import { AppearanceChecker } from "@/components/appearance-checker";
import { scanFaceAndSkin, type FaceSkinScan } from "@/lib/face-skin-scan";
import { buildGlowPlan, type GlowFocus, type PlanArea, type PlanTask, type Swatch } from "@/lib/glow-up-plan";
import { toTen } from "@/lib/face-analysis";
import { scoreLabel } from "@/lib/skin-insights";
import type { ToolDefinition } from "@/lib/site-data";

const FOCUS_OPTIONS: [GlowFocus, string][] = [["all", "A bit of everything"], ["skin", "Skin"], ["hair", "Hair"], ["makeup", "Makeup and brows"], ["style", "Style and colour"]];
const TIME_OPTIONS = [5, 10, 20];
const AREA_COLORS: Record<PlanArea, string> = { Skin: "#0F766E", Hair: "#3A8F86", Brows: "#8DD1C8", Makeup: "#d98aa0", Style: "#b88a56" };
const TONE = { good: "bg-[#E4F3EE] text-[#1d6b4c]", fair: "bg-[#FFF3DC] text-[#8a5a10]", watch: "bg-[#FBE7E4] text-[#9a3a2c]" } as const;
const selectClass = "min-h-11 rounded-md border border-[#d7e2df] bg-white px-3 text-[13px] font-normal text-[#303432] outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15";

function PhotoView({ canvas }: { canvas: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = ref.current;
    const context = target?.getContext("2d");
    if (!target || !context) return;
    target.width = canvas.width;
    target.height = canvas.height;
    context.drawImage(canvas, 0, 0);
  }, [canvas]);
  return <canvas ref={ref} className="block h-auto w-full" role="img" aria-label="Your photo, shown on this device only" />;
}

function Swatches({ label, items }: { label: string; items: Swatch[] }) {
  return (
    <div>
      <p className="text-[11px] font-semibold text-[#3e373d]">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2.5">
        {items.map((item) => <div key={item.name} className="flex items-center gap-2 text-[11px] text-[#514a50]"><span className="h-6 w-6 rounded-full border border-black/10" style={{ background: item.hex }} aria-hidden="true" />{item.name}</div>)}
      </div>
    </div>
  );
}

function TaskList({ tasks, icon, title }: { tasks: PlanTask[]; icon: React.ReactNode; title: string }) {
  const total = tasks.reduce((sum, task) => sum + task.minutes, 0);
  return (
    <div className="rounded-xl border border-[#E2E9E6] bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between"><h4 className="flex items-center gap-2 font-heading text-[24px] leading-tight">{icon}{title}</h4><span className="font-mono text-[11px] text-[#0F766E]">{total} min</span></div>
      {tasks.length === 0 ? <p className="mt-4 text-[12px] text-[#514a50]">Nothing scheduled. Rest is a valid choice.</p> : (
        <ol className="mt-4 space-y-3">
          {tasks.map((task) => (
            <li key={task.id} className="flex gap-3 rounded-lg border border-[#e0e9e6] bg-[#fbfcfb] p-3.5">
              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: AREA_COLORS[task.area] }} aria-hidden="true" />
              <div className="min-w-0"><p className="flex flex-wrap items-baseline gap-x-2 text-[12px] font-semibold text-[#273330]">{task.title}<span className="font-mono text-[10px] font-normal text-[#6b7773]">{task.minutes} min · {task.area}</span></p><p className="mt-1 text-[11px] leading-[1.7] text-[#514a50]">{task.detail}</p></div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function GlowUpScan({ tool }: { tool: ToolDefinition }) {
  const [phase, setPhase] = useState<"idle" | "processing" | "done">("idle");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [scan, setScan] = useState<FaceSkinScan | null>(null);
  const [focus, setFocus] = useState<GlowFocus>("all");
  const [minutes, setMinutes] = useState(10);
  const [quick, setQuick] = useState(false);

  const plan = useMemo(() => (scan ? buildGlowPlan(scan.face, scan.skin, focus, minutes) : null), [scan, focus, minutes]);

  async function handleFile(file: File) {
    setError("");
    setPhase("processing");
    try {
      setScan(await scanFaceAndSkin(file, setProgress));
      setPhase("done");
    } catch (caught) {
      console.error("Glow-up scan failed:", caught);
      setError(caught instanceof Error ? caught.message : "We couldn’t analyze that photo. Please try another one.");
      setPhase("idle");
    } finally {
      setProgress("");
    }
  }

  if (quick) {
    return (
      <div className="mx-auto max-w-[1000px] px-5 pb-16 sm:px-8 sm:pb-20">
        <button type="button" onClick={() => setQuick(false)} className="mb-5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0F766E] hover:underline"><RotateCcw size={14} /> Back to the photo-based plan</button>
        <AppearanceChecker tool={tool} />
      </div>
    );
  }

  if (phase === "done" && scan && plan) {
    const { face, skin, quality } = scan;
    const qualityStyle = quality.level === "Good" ? TONE.good : quality.level === "Fair" ? TONE.fair : TONE.watch;
    const maxMetric = 100;
    return (
      <div className="mx-auto max-w-[1160px] px-5 pb-20 sm:px-8">
        <div className="space-y-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="section-kicker !text-[10px]">Your private glow-up plan</p><h2 className="mt-1 font-heading text-[36px] leading-tight">Built from your photo.</h2></div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="grid gap-1 text-[11px] font-medium text-[#393d3b]">Focus<select className={selectClass} value={focus} onChange={(event) => setFocus(event.target.value as GlowFocus)}>{FOCUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label className="grid gap-1 text-[11px] font-medium text-[#393d3b]">Daily time<select className={selectClass} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>{TIME_OPTIONS.map((value) => <option key={value} value={value}>About {value} minutes</option>)}</select></label>
              <button type="button" onClick={() => { setPhase("idle"); setScan(null); }} className="inline-flex min-h-11 items-center gap-1.5 text-[12px] font-medium text-[#695e65] hover:text-[#0F766E]"><RotateCcw size={14} /> Scan another photo</button>
            </div>
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[.8fr_1.2fr]">
            <div data-clarity-mask="True" className="overflow-hidden rounded-xl border border-[#E2E9E6] bg-white lg:sticky lg:top-20">
              <div className="bg-[#252026]"><PhotoView canvas={scan.canvas} /></div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-4 text-[11px]">
                {[["Face shape", face.shape], ["Eye shape", face.eyeShape], ["Skin type", skin.skinType], ["Tone", `${skin.depth} · ${skin.undertone}`]].map(([label, value]) => <div key={label}><dt className="text-[#6b7773]">{label}</dt><dd className="mt-0.5 text-[13px] font-semibold text-[#273330]">{value}</dd></div>)}
              </dl>
              <p className="flex items-center gap-1.5 border-t border-[#eef2f0] px-4 py-3 text-[11px] text-[#514a50]"><LockKeyhole size={13} className="text-[#0F766E]" /> Photo stays on your device</p>
            </div>

            <div className="space-y-5">
              <div className="rounded-xl border border-[#E2E9E6] bg-white p-6 sm:p-8">
                <div className="flex items-center justify-between gap-2"><span className="section-kicker !text-[10px]">Your top 3 focus areas</span><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${qualityStyle}`}>Photo reliability: {quality.level}</span></div>
                <ol className="mt-5 space-y-4">
                  {plan.priorities.map((item, index) => (
                    <li key={item.title} className="flex gap-4">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#EAF5F3] font-heading text-[18px] text-[#0F766E]">{index + 1}</span>
                      <div><p className="text-[14px] font-semibold text-[#1b1b1e]">{item.title}</p><p className="mt-1 text-[11px] leading-[1.7] text-[#716a71]">{item.reason}</p><p className="mt-1.5 text-[12px] leading-[1.75] text-[#4f5b58]">{item.action}</p></div>
                    </li>
                  ))}
                </ol>
                <div className="mt-6 rounded-md bg-[#EAF5F3] px-4 py-3 text-[11px] leading-[1.8] text-[#245e58]"><strong className="font-semibold">Worth keeping:</strong> {plan.strengths.join(" · ")}.</div>
                {quality.notes.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-[11px] leading-[1.7] text-[#58635f]">{quality.notes.map((note) => <li key={note}>{note}</li>)}</ul>}
                {plan.sensitive && <p className="mt-3 rounded-md bg-[#FBE7E4] px-3 py-2 text-[11px] leading-relaxed text-[#9a3a2c]">Your photo shows noticeable redness, so the plan keeps actives gentle. Introduce one product at a time.</p>}
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E2E9E6] bg-white p-6">
                  <span className="section-kicker !text-[10px]">Where your skin stands</span>
                  <div className="mt-4 space-y-2.5" role="img" aria-label={`Skin readings out of 10: ${skin.metrics.map((metric) => `${metric.label} ${toTen(metric.score)}`).join(", ")}`}>
                    {skin.metrics.map((metric) => {
                      const tone = scoreLabel(metric.score).tone;
                      const color = tone === "good" ? "#16877D" : tone === "fair" ? "#d9a441" : "#d9695a";
                      return (
                        <div key={metric.key} className="grid grid-cols-[104px_1fr_28px] items-center gap-2 text-[10px]">
                          <span className="truncate text-[#3e373d]">{metric.label.split(" (")[0]}</span>
                          <div className="h-2 overflow-hidden rounded-full bg-[#f0ece9]"><div className="h-full rounded-full" style={{ width: `${(metric.score / maxMetric) * 100}%`, background: color }} /></div>
                          <span className="text-right font-mono text-[#0F766E]">{toTen(metric.score)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E2E9E6] bg-white p-6">
                  <div className="flex items-center justify-between"><span className="section-kicker !text-[10px]">Your daily time</span><span className="flex items-center gap-1 font-mono text-[11px] text-[#0F766E]"><Clock size={12} /> {plan.dailyMinutes}/{plan.budget} min</span></div>
                  <div className="mt-4 flex h-7 overflow-hidden rounded-md" role="img" aria-label={`Daily minutes by area: ${plan.minutesByArea.map((entry) => `${entry.area} ${entry.minutes}`).join(", ")}`}>
                    {plan.minutesByArea.map((entry) => <div key={entry.area} className="flex items-center justify-center text-[10px] font-semibold text-white" style={{ width: `${(entry.minutes / plan.dailyMinutes) * 100}%`, background: AREA_COLORS[entry.area], color: entry.area === "Brows" ? "#0b3f3b" : "#fff" }}>{entry.minutes}</div>)}
                  </div>
                  <ul className="mt-4 space-y-1.5 text-[11px] text-[#514a50]">{plan.minutesByArea.map((entry) => <li key={entry.area} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: AREA_COLORS[entry.area] }} aria-hidden="true" />{entry.area} · {entry.minutes} min</li>)}</ul>
                  <p className="mt-4 text-[10px] leading-relaxed text-[#6b7773]">Tasks are chosen by need, then fitted to your time. Pick a longer time to add more.</p>
                </div>
              </div>
            </div>
          </div>

          <section aria-labelledby="glow-routine-title" className="space-y-4">
            <h3 id="glow-routine-title" className="font-heading text-[30px] leading-tight">Your daily routine</h3>
            <div className="grid gap-5 md:grid-cols-2">
              <TaskList title="Morning" icon={<Sun size={18} className="text-[#0F766E]" />} tasks={plan.daily.filter((task) => task.when === "Morning")} />
              <TaskList title="Evening" icon={<Moon size={18} className="text-[#0F766E]" />} tasks={plan.daily.filter((task) => task.when === "Evening")} />
            </div>
            {plan.weekly.length > 0 && <TaskList title="This week" icon={<CalendarDays size={18} className="text-[#0F766E]" />} tasks={plan.weekly} />}
          </section>

          <section aria-labelledby="glow-looks-title" className="rounded-2xl border border-[#cbdad6] bg-white p-5 sm:p-8">
            <h3 id="glow-looks-title" className="font-heading text-[30px] leading-tight">Looks to explore</h3>
            <div className="mt-5 grid gap-5 lg:grid-cols-3">
              <div className="rounded-lg border border-[#e0e9e6] p-5">
                <h4 className="font-heading text-[22px]">Hair</h4>
                {plan.hair.skip ? null : <ul className="mt-3 space-y-1.5 text-[12px] text-[#3e373d]">{plan.hair.styles.map((style, index) => <li key={style} className="flex gap-2"><span className="font-mono text-[10px] text-[#0F766E]">0{index + 1}</span>{style}</li>)}</ul>}
                <p className="mt-3 text-[11px] leading-[1.75] text-[#514a50]">{plan.hair.skip ? "" : `Ideas for your ${face.shape.toLowerCase()} face shape. `}{plan.hair.note}</p>
                {!plan.hair.skip && <Link href="/tools/hairstyle-try-on" className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline">Try styles on your photo <ArrowUpRight size={12} /></Link>}
              </div>
              <div className="space-y-4 rounded-lg border border-[#e0e9e6] p-5">
                <h4 className="font-heading text-[22px]">Makeup palette</h4>
                <Swatches label={`Base · ${plan.makeup.foundation.name}`} items={[plan.makeup.foundation]} />
                <Swatches label="Lips" items={plan.makeup.lips} />
                <Swatches label="Blush" items={plan.makeup.blush} />
                <Swatches label="Eyes" items={plan.makeup.eyes} />
                <p className="text-[11px] leading-[1.75] text-[#514a50]">{plan.makeup.eyeTip}</p>
                <Link href="/tools/makeup-suggestions" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline">Preview makeup on your photo <ArrowUpRight size={12} /></Link>
              </div>
              <div className="space-y-4 rounded-lg border border-[#e0e9e6] p-5">
                <h4 className="font-heading text-[22px]">Colours for you</h4>
                <Swatches label="Starting palette" items={plan.style.palette} />
                <p className="text-[11px] leading-[1.75] text-[#514a50]">{plan.style.metals}</p>
                <ul className="space-y-1.5 text-[11px] leading-[1.75] text-[#514a50]">{plan.style.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
              </div>
            </div>
            <p className="mt-4 text-[10px] leading-relaxed text-[#6b7773]">Shade names are starting points from one photo. Match foundation and colours in person, in daylight.</p>
          </section>

          <section aria-labelledby="glow-weeks-title" className="rounded-2xl border border-[#cbdad6] bg-[#EAF5F3] p-5 sm:p-8">
            <h3 id="glow-weeks-title" className="flex items-center gap-2 font-heading text-[30px] leading-tight"><Sparkles size={20} className="text-[#0F766E]" /> Your 4-week plan</h3>
            <ol className="mt-5 grid gap-3 md:grid-cols-4">
              {plan.weeks.map((week) => <li key={week.title} className="rounded-lg bg-white p-4"><p className="font-mono text-[10px] text-[#0F766E]">{week.title}</p><p className="mt-2 text-[11px] leading-[1.75] text-[#4f5b58]">{week.text}</p></li>)}
            </ol>
            <p className="mt-5 border-t border-[#cbdad6] pt-4 text-[11px] leading-[1.8] text-[#4f5b58]">This is optional, cosmetic guidance from one photo, not a medical diagnosis or a judgement of you. Skip anything that doesn’t feel right, introduce products one at a time, and see a qualified professional for persistent, painful or changing skin concerns.</p>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1160px] px-5 pb-20 sm:px-8">
      <PhotoCapture
        title="Plan your glow-up."
        description="Upload a clear, front-facing photo or take a selfie. We read your skin, face shape and colouring, then build a plan around your time."
        processingTitle="Building your plan."
        processing={phase === "processing"}
        progress={progress}
        error={error}
        onFile={(file) => void handleFile(file)}
        sideKicker="The private glow-up planner"
        sideTitle="A plan that fits your face and your day."
        sideCopy="Your skin readings, face shape, undertone and photo quality decide what to try first. You choose the focus and how many minutes you have."
        tips={["Bare skin, no filters or beauty mode", "Soft, even daylight facing a window", "Face straight on, hair off the forehead"]}
        privacyNote="Everything runs on this device. Optional cosmetic guidance only, never a rule or a diagnosis."
      >
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-[12px] font-medium text-[#393d3b]">What would you like to explore?
            <select className={selectClass} value={focus} onChange={(event) => setFocus(event.target.value as GlowFocus)}>{FOCUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </label>
          <label className="grid gap-2 text-[12px] font-medium text-[#393d3b]">How much time feels realistic each day?
            <select className={selectClass} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>{TIME_OPTIONS.map((value) => <option key={value} value={value}>About {value} minutes</option>)}</select>
          </label>
        </div>
        <button type="button" onClick={() => setQuick(true)} className="mt-5 border-b border-[#759E99] pb-0.5 text-[12px] font-medium text-[#286D68] hover:text-[#0F766E]">Prefer no photo? Use the quick planner</button>
      </PhotoCapture>
    </div>
  );
}
