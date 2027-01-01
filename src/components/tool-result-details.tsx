"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { outOfTen, toTen, type FaceReport } from "@/lib/face-analysis";
import { makeFrame } from "@/beauty-studio/lib/geom";
import { EMPTY_MAKEUP, renderMakeup, type MakeupState } from "@/beauty-studio/lib/makeup";
import type { FaceData } from "@/beauty-studio/lib/vision";
import { translateAttractivenessText } from "@/lib/attractiveness-copy";
import { translateFeatureTerm, translateTool, translateToolOption, translateToolName, type ToolCopyKey } from "@/lib/tool-copy";
import { useLocale } from "@/lib/use-locale";

const featureDetails: Record<string, { title: string; value: (report: FaceReport) => string; context: (report: FaceReport) => string; suggestions: (report: FaceReport) => string[] }> = {
  "face-shape": {
    title: "Your face-shape reading",
    value: (report) => report.shape,
    context: (report) => `Estimated from a face-length-to-width ratio of ${report.faceRatio.toFixed(2)} and a jaw-to-cheekbone ratio of ${report.jawRatio.toFixed(2)}.`,
    suggestions: (report) => report.hairstyles.map((style) => `Consider ${style.toLowerCase()} if it fits your hair texture and personal taste.`),
  },
  attractiveness: {
    title: "Photo proportion reading",
    value: (report) => outOfTen(report.score),
    context: (report) => `A weighted summary of the photo's measured symmetry (${toTen(report.symmetry)}), proportions (${toTen(report.golden)}), facial thirds (${toTen(report.thirds)}), fifths (${toTen(report.fifths)}), eyes (${toTen(report.eyes)}), and jaw (${toTen(report.jaw)}).`,
    suggestions: () => ["Use consistent lighting, distance, and camera angle if comparing two photos.", "This number is not a measure of attractiveness, identity, or worth."],
  },
  "pretty-scale": {
    title: "Photo proportion snapshot",
    value: (report) => outOfTen(report.score),
    context: (report) => `The same six photo measurements: symmetry ${toTen(report.symmetry)}, proportions ${toTen(report.golden)}, facial thirds ${toTen(report.thirds)}, fifths ${toTen(report.fifths)}, eyes ${toTen(report.eyes)}, and jaw ${toTen(report.jaw)}.`,
    suggestions: () => ["There is no objective pretty scale; this result is only a summary of selected photo measurements.", "Camera angle, lens, lighting, and expression can change the readings."],
  },
  symmetry: {
    title: "Facial alignment reading",
    value: (report) => outOfTen(report.symmetry),
    context: () => "This compares twelve pairs of visible facial landmarks across the center line in this photo.",
    suggestions: () => ["Small left-to-right differences are normal.", "For a more consistent comparison, face the camera straight on with relaxed expression and even light."],
  },
  "golden-ratio": {
    title: "Face length-to-width ratio",
    value: (report) => report.faceRatio.toFixed(2),
    context: () => "Visible forehead-to-chin length divided by cheekbone width. This measurement does not establish a beauty ideal.",
    suggestions: () => ["Treat the value as a description of this photo, not a target to change.", "Head angle and camera distance can affect the estimate."],
  },
  "jawline-score": {
    title: "Front-view jaw proportion",
    value: (report) => `${report.jawRatio.toFixed(2)} · ${outOfTen(report.jaw)}`,
    context: () => "Compares front-view jaw width with cheekbone width. It cannot measure a side-profile angle.",
    suggestions: () => ["This is a front-view proportion only; a selfie cannot reliably show jaw depth or gonial angle.", "If experimenting with styling, try hair length and framing that you personally enjoy."],
  },
  "canthal-tilt": {
    title: "Eye-corner angle",
    value: (report) => `${report.tilt > 0 ? "+" : ""}${report.tilt.toFixed(1)}°`,
    context: (report) => report.tilt > 2 ? "The outer eye corners appear slightly higher than the inner corners in this image." : report.tilt < -2 ? "The outer eye corners appear slightly lower than the inner corners in this image." : "The eye corners appear close to level in this image.",
    suggestions: () => ["The angle is a small photo-based estimate and can shift with expression, tilt, or camera position.", "Avoid treating one direction as better than another."],
  },
  "eye-shape": {
    title: "Visible eye-opening shape",
    value: (report) => report.eyeShape,
    context: () => "Estimated from the ratio of eye-opening width to height in this photo.",
    suggestions: () => ["This describes the visible eye opening, not a permanent or medical classification.", "Eyelid position, expression, and camera angle can affect the estimate."],
  },
  "facial-ratios": {
    title: "Facial measurements",
    value: () => "Photo ratios",
    context: () => "Relative distances measured between visible facial landmarks.",
    suggestions: () => ["Ratios are specific to this image; they do not represent real-world millimeters.", "Lighting, perspective, and head angle may affect the measurements."],
  },
  "hairstyle-finder": {
    title: "Hairline and hair coverage check",
    value: (report) => report.headHair?.appearance ?? "Hair detection unavailable",
    context: (report) => report.headHair?.length === "No hair"
      ? "No visible hair was detected above the forehead in this photo. This image estimate is not a diagnosis."
      : report.headHair
        ? `Hair density just above the hairline reads ${report.headHair.frontDensityPercent ?? "—"}%. ${report.headHair.lengthBasis} These image estimates are not a diagnosis.`
        : "Hair coverage could not be estimated from this photo.",
    suggestions: (report) => [
      ...(report.headHair?.hairline
        ? [`Your hairline sits about ${Math.round(report.headHair.hairline.foreheadRatio * 100)}% of the way from hairline to chin (common range 28–38%), with a ${report.headHair.hairline.shape?.toLowerCase() ?? "natural"} shape.`]
        : ["The front hairline was not clear enough to measure in this photo."]),
      "A front-facing photo cannot show the crown or confirm hair loss; lighting, pose, styling, and image quality can affect this estimate.",
    ],
  },
  "eyebrow-mapping": {
    title: "Brow alignment",
    value: (report) => outOfTen(report.brow),
    context: () => "Compares the vertical positions of the two brow landmarks after accounting for eye-line angle.",
    suggestions: () => ["Use the reading as a mapping reference, not a symmetry target.", "If shaping brows, keep their natural growth and your preferred style in mind."],
  },
};

const makeupByShape: Record<string, string> = {
  Oval: "If you want balance, keep your natural proportions in focus; choose one feature—eyes or lips—to emphasize.",
  Round: "If you like a lifted effect, try softly blending blush outward across the cheek and keep the placement comfortable for you.",
  Square: "If you prefer a softer finish, diffuse blush edges rather than drawing sharp lines; defined looks work too if that is your style.",
  Heart: "If you want balance between upper and lower face, try a soft cheek color and choose either a defined eye or lip as your focal point.",
  Oblong: "If you want a more horizontal look, try blush placed across the cheek rather than extending it sharply upward.",
  Diamond: "If you want to emphasize the cheek area, use a light touch there and keep edges softly blended.",
};

type MakeupPalette = "personal" | "warm" | "cool" | "bright";
type MakeupColorChoice = { blushColor: string; shadowColor: string; lipColor: string };
type MakeupSwatch = { name: string; color: string };

const makeupPalettes: Record<MakeupPalette, {
  label: string;
  blush: MakeupSwatch[];
  eyes: MakeupSwatch[];
  lips: MakeupSwatch[];
}> = {
  personal: {
    label: "Soft neutrals",
    blush: [{ name: "Dusty rose", color: "#c98687" }, { name: "Soft pink", color: "#d99b9d" }, { name: "Apricot", color: "#d99374" }],
    eyes: [{ name: "Soft taupe", color: "#a58b7a" }, { name: "Rose beige", color: "#b28d88" }, { name: "Light bronze", color: "#b18a62" }],
    lips: [{ name: "Rose nude", color: "#b87376" }, { name: "Soft berry", color: "#a95f70" }, { name: "Warm nude", color: "#b77a62" }],
  },
  warm: {
    label: "Warm peach",
    blush: [{ name: "Peach", color: "#d78367" }, { name: "Terracotta", color: "#be7258" }, { name: "Coral", color: "#df826e" }],
    eyes: [{ name: "Soft bronze", color: "#a57a51" }, { name: "Warm taupe", color: "#90715e" }, { name: "Olive", color: "#827b54" }],
    lips: [{ name: "Peach nude", color: "#c87961" }, { name: "Terracotta rose", color: "#af6252" }, { name: "Warm coral", color: "#d77661" }],
  },
  cool: {
    label: "Cool rose",
    blush: [{ name: "Mauve pink", color: "#bd8194" }, { name: "Cool rose", color: "#cc899a" }, { name: "Berry blush", color: "#ad6d83" }],
    eyes: [{ name: "Mauve taupe", color: "#91808f" }, { name: "Soft plum", color: "#866b82" }, { name: "Cool brown", color: "#81716d" }],
    lips: [{ name: "Mauve rose", color: "#a85f7b" }, { name: "Berry", color: "#984c6a" }, { name: "Cool pink", color: "#c16e88" }],
  },
  bright: {
    label: "Berry & vivid",
    blush: [{ name: "Berry pink", color: "#ce6d86" }, { name: "Bright rose", color: "#df7892" }, { name: "Soft plum", color: "#ad6b8c" }],
    eyes: [{ name: "Plum", color: "#815779" }, { name: "Deep rose", color: "#945969" }, { name: "Blue slate", color: "#596d83" }],
    lips: [{ name: "Berry", color: "#a83f64" }, { name: "Vivid rose", color: "#c83e69" }, { name: "Red", color: "#b7464d" }],
  },
};

function getMakeupColorDefaults(palette: MakeupPalette): MakeupColorChoice {
  const colors = makeupPalettes[palette];
  return {
    blushColor: colors.blush[0].color,
    shadowColor: colors.eyes[0].color,
    lipColor: colors.lips[0].color,
  };
}

function makeAiPreviewImage(source: HTMLCanvasElement): Promise<Blob> {
  const scale = Math.min(480 / source.width, 480 / source.height, 1);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the AI preview image.");
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not prepare the AI preview image."));
    }, "image/jpeg", 0.88);
  });
}

function VirtualMakeupPreview({ source, face, finish, palette, colors }: { source: HTMLCanvasElement | null; face: FaceData | null; finish: "everyday" | "defined" | "playful"; palette: MakeupPalette; colors: MakeupColorChoice }) {
  const locale = useLocale();
  const copy = (key: ToolCopyKey, fallback: string) => translateTool(locale, key) === key ? fallback : translateTool(locale, key);
  const [preview, setPreview] = useState<{ url: string | null; error: string | null; loading: boolean }>(() => ({ url: null, error: null, loading: Boolean(source && face) }));
  const [aiPreview, setAiPreview] = useState<{ url: string | null; error: string | null; loading: boolean }>({ url: null, error: null, loading: false });
  const [aiConsent, setAiConsent] = useState(false);
  const aiWorkerUrl = process.env.NEXT_PUBLIC_MAKEUP_AI_WORKER_URL?.trim();

  useEffect(() => {
    if (!source || !face) return;
    let cancelled = false;
    let generatedUrl: string | null = null;
    const renderPreview = async () => {
      try {
        const makeupStrength = finish === "everyday"
          ? { blush: 0.2, shadow: 0.035, liner: 0.025, lip: 0.24, highlight: 0.12 }
          : finish === "defined"
            ? { blush: 0.24, shadow: 0.075, liner: 0.055, lip: 0.34, highlight: 0.16 }
            : { blush: 0.28, shadow: 0.12, liner: 0.025, lip: 0.4, highlight: 0.12 };
        const makeup: MakeupState = {
          ...EMPTY_MAKEUP,
          ...makeupStrength,
          ...colors,
          foundation: 0,
          brow: 0,
          lashes: 0,
          wing: 0,
          contour: 0,
          lipFinish: "satin",
        };
        const canvas = document.createElement("canvas");
        canvas.width = source.width;
        canvas.height = source.height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Could not prepare the makeup preview.");
        context.drawImage(source, 0, 0);
        renderMakeup(context, face, makeFrame(face.lm), makeup);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
        if (!blob) throw new Error("Could not create the makeup preview image.");
        generatedUrl = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(generatedUrl);
          generatedUrl = null;
          return;
        }
        setPreview({ url: generatedUrl, error: null, loading: false });
      } catch (error) {
        console.error("Virtual makeup preview failed:", error);
        if (!cancelled) {
          setPreview({ url: null, error: error instanceof Error ? error.message : "The virtual makeup preview could not be created.", loading: false });
        }
      }
    };

    void renderPreview();
    return () => {
      cancelled = true;
      if (generatedUrl) URL.revokeObjectURL(generatedUrl);
    };
  }, [colors, face, finish, palette, source]);

  useEffect(() => {
    const url = aiPreview.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [aiPreview.url]);

  async function generateAiPreview() {
    if (!source || !aiWorkerUrl || !aiConsent || aiPreview.loading) return;
    setAiConsent(false);
    setAiPreview({ url: null, error: null, loading: true });
    try {
      const photo = await makeAiPreviewImage(source);
      const form = new FormData();
      form.set("photo", photo, "portrait.jpg");
      form.set("finish", finish);
      form.set("palette", palette);
      form.set("blushColor", colors.blushColor);
      form.set("eyesColor", colors.shadowColor);
      form.set("lipColor", colors.lipColor);
      const endpoint = `${aiWorkerUrl.replace(/\/+$/, "")}/try-on`;
      const response = await fetch(endpoint, { method: "POST", body: form });
      if (!response.ok) {
        if (response.status === 503) {
          throw new Error(copy("makeupAiQuotaError", "The free AI allowance may be exhausted. Try again after the daily reset."));
        }
        let errorMessage = `AI preview failed (${response.status}).`;
        try {
          const payload: unknown = await response.json();
          if (payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string") {
            errorMessage = payload.error;
          }
        } catch {
          // Keep the HTTP status visible if the endpoint did not return JSON.
        }
        throw new Error(errorMessage);
      }
      const result = await response.blob();
      if (!result.type.startsWith("image/")) throw new Error("The AI service returned an invalid image.");
      setAiPreview({ url: URL.createObjectURL(result), error: null, loading: false });
    } catch (error) {
      console.error("AI makeup preview failed:", error);
      setAiPreview({
        url: null,
        error: error instanceof TypeError
          ? copy("makeupAiConnectionError", "No response from the AI service. The request may still have reached it; check the status before retrying.")
          : error instanceof Error
            ? error.message
            : copy("makeupAiConnectionError", "The AI preview did not return a response; check its status before retrying."),
        loading: false,
      });
    }
  }

  const displayUrl = aiPreview.url ?? preview.url;

  return <section aria-label="Virtual makeup preview" className="overflow-hidden rounded-xl border border-[#E2E9E6] bg-white">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E9E6] bg-[#F0F6F4] px-4 py-3">
      <div><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#0F766E]">Virtual makeup preview</p><p className="mt-1 text-[12px] font-medium text-[#1b1b1e]">See the selected look on your photo</p></div>
      <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-medium text-[#286D68]">{aiPreview.url ? "AI-generated" : "On-device"}</span>
    </div>
    {displayUrl && source
      ? <Image src={displayUrl} alt={aiPreview.url ? "AI makeup preview applied to your photo" : "On-device virtual makeup preview applied to your photo"} width={source.width} height={source.height} unoptimized className="block h-auto max-h-[460px] w-full bg-[#252026] object-contain" />
      : <div className="grid min-h-48 place-items-center bg-[#252026] px-5 py-8 text-center text-[12px] leading-relaxed text-white/80">
        {preview.loading ? "Preparing your private makeup preview…" : preview.error ? "Preview unavailable. See the message below." : "Choose a photo to create a virtual makeup preview."}
      </div>}
    {preview.error && <p role="alert" className="border-t border-rose-200 bg-rose-50 px-4 py-2 text-[11px] text-rose-800">{preview.error}</p>}
    {aiWorkerUrl
      ? <div className="border-t border-[#E2E9E6] bg-[#fbfaf8] px-4 py-4">
        <p className="text-[12px] font-semibold text-[#1b1b1e]">{copy("makeupAiTitle", "Optional AI makeup try-on")}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-[#596360]">{copy("makeupAiNotice", "Your resized photo leaves this browser only if you agree below and press Generate. Cloudflare lists zero data retention for this model. AI may change facial details. Use a Cloudflare Free account: its daily allowance is limited, and previews pause when it runs out.")}</p>
        <label className="mt-3 flex items-start gap-2.5 text-[11px] leading-relaxed text-[#4b514e]">
          <input type="checkbox" checked={aiConsent} onChange={(event) => setAiConsent(event.currentTarget.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#0F766E]" />
          <span>{copy("makeupAiConsent", "I agree to send this resized photo to Cloudflare Workers AI for this preview.")}</span>
        </label>
        <button type="button" onClick={() => void generateAiPreview()} disabled={!source || !aiConsent || aiPreview.loading} className="mt-3 min-h-10 rounded-md bg-[#0F766E] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-50">
          {aiPreview.loading ? copy("makeupAiGenerating", "Generating AI preview…") : copy("makeupAiGenerate", "Generate AI makeup preview")}
        </button>
        {aiPreview.error && <p role="alert" className="mt-2 text-[11px] text-rose-700">{aiPreview.error}</p>}
      </div>
      : <p className="border-t border-[#E2E9E6] bg-[#fbfaf8] px-4 py-3 text-[11px] leading-relaxed text-[#596360]">{copy("makeupAiUnavailable", "AI try-on is not configured for this site yet. Your on-device preview remains available.")}</p>}
    <p className="px-4 py-3 text-[11px] leading-relaxed text-[#596360]">This is a digital preview, not a makeup score. It uses your selected style and color direction; no foundation shade is guessed. The local preview stays in this browser.</p>
  </section>;
}

function MakeupSuggestions({ report, previewSource, previewFace }: { report: FaceReport; previewSource: HTMLCanvasElement | null; previewFace: FaceData | null }) {
  const locale = useLocale();
  const copy = (key: ToolCopyKey, fallback: string) => translateTool(locale, key) === key ? fallback : translateTool(locale, key);
  const [finish, setFinish] = useState<"everyday" | "defined" | "playful">("everyday");
  const [palette, setPalette] = useState<MakeupPalette>("personal");
  const [colors, setColors] = useState<MakeupColorChoice>(() => getMakeupColorDefaults("personal"));
  const foundationTip = finish === "defined"
    ? "Apply your preferred coverage in thin layers and blend from the center of the face outward. Check the shade along your jaw and neck in daylight."
    : finish === "playful"
      ? "Keep your usual base, or use a light layer so you can focus color wherever you like. Match any foundation along your jaw and neck in daylight."
      : "For a light everyday base, use a small amount and blend where you want coverage. Match the shade along your jaw and neck in daylight.";
  const blushTip = makeupByShape[report.shape] ?? makeupByShape.Oval;
  const eyeTip = report.eyeShape === "Round"
    ? "Your photo reads as a round eye opening. If you want added length, softly extend shadow or liner outward."
    : report.eyeShape === "Elongated"
      ? "Your photo reads as an elongated eye opening. You can follow the natural lash line or experiment with a softly blended shape."
      : "Your photo reads as an almond eye opening. A fine line along the lash line or a softly blended shadow can follow its natural shape.";
  const tiltTip = report.tilt > 2
    ? "The eye-corner estimate angles slightly upward; follow the lash line or soften the outer edge as you prefer."
    : report.tilt < -2
      ? "The eye-corner estimate angles slightly downward; a softly lifted outer shadow is one optional way to vary the look."
      : "The eye-corner estimate is close to level; many liner and shadow placements can work—choose what you enjoy.";
  const lipColorTip = palette === "warm"
    ? "For your warm-tone preference, you could try peach, warm rose, or terracotta."
    : palette === "cool"
      ? "For your cool-tone preference, you could try mauve, berry, or cool rose."
      : palette === "bright"
        ? "For your bright-color preference, choose one vivid shade you enjoy and let it be the focus."
        : "Choose a lip color you already enjoy; the scan does not identify a best shade for you.";
  const lipFinishTip = finish === "defined"
    ? "For more definition, lightly line the lips and fill with lipstick."
    : finish === "playful"
      ? "For a playful finish, try a sheer tint or gloss in a color you like."
      : "For an easy everyday finish, try balm or a sheer tint.";

  return <div className="space-y-5">
    <div className="grid gap-4 rounded-xl border border-[#E2E9E6] bg-white p-5 sm:grid-cols-2 sm:p-6">
      <label className="grid gap-2 text-[12px] font-medium text-[#4b514e]">{copy("makeupFinish", "Makeup finish")}
        <select value={finish} onChange={(event) => { const value = event.currentTarget.value; if (value === "everyday" || value === "defined" || value === "playful") setFinish(value); }} className="min-h-10 rounded-md border border-[#d7e2df] bg-white px-3 font-normal">
          <option value="everyday">{translateToolOption(locale, "Everyday and light")}</option><option value="defined">{translateToolOption(locale, "More defined")}</option><option value="playful">{translateToolOption(locale, "Playful and colorful")}</option>
        </select>
      </label>
      <fieldset className="grid content-start gap-2 text-[12px] font-medium text-[#4b514e] sm:col-span-2">
        <legend>{copy("colorPreference", "Choose a color family to try")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.entries(makeupPalettes) as [MakeupPalette, (typeof makeupPalettes)[MakeupPalette]][]).map(([key, option]) => (
            <button key={key} type="button" aria-pressed={palette === key} onClick={() => { setPalette(key); setColors(getMakeupColorDefaults(key)); }} className={`min-h-14 rounded-lg border px-3 py-2 text-left transition ${palette === key ? "border-[#0F766E] bg-[#F0F6F4] ring-1 ring-[#0F766E]" : "border-[#d7e2df] bg-white hover:border-[#9CCBC6]"}`}>
              <span className="block text-[11px] font-semibold">{option.label}</span>
              <span className="mt-1.5 flex gap-1.5" aria-hidden="true">
                {[option.blush[0].color, option.eyes[0].color, option.lips[0].color].map((color) => <span key={color} className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ backgroundColor: color }} />)}
              </span>
            </button>
          ))}
        </div>
      </fieldset>
    </div>
    <VirtualMakeupPreview key={`${finish}-${palette}-${colors.blushColor}-${colors.shadowColor}-${colors.lipColor}`} source={previewSource} face={previewFace} finish={finish} palette={palette} colors={colors} />
    <section aria-label="Makeup suggestions by area">
      <h3 className="font-heading text-[25px] text-[#1b1b1e]">Suggestions by makeup step</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <MakeupAdviceCard title={copy("makeupFoundation", "Foundation")} text={`${foundationTip} The scan cannot determine your skin tone or undertone.`} />
        <MakeupAdviceCard title={copy("makeupBlush", "Blush")} text={`${blushTip} The face-shape estimate is a styling prompt, not a rule.`} swatches={makeupPalettes[palette].blush} selectedColor={colors.blushColor} onSelectColor={(color) => setColors((current) => ({ ...current, blushColor: color }))} />
        <MakeupAdviceCard title={copy("makeupEyes", "Eyes")} text={`${eyeTip} ${tiltTip} Brows are left in their natural state in this preview.`} swatches={makeupPalettes[palette].eyes} selectedColor={colors.shadowColor} onSelectColor={(color) => setColors((current) => ({ ...current, shadowColor: color }))} />
        <MakeupAdviceCard title={copy("makeupLips", "Lips")} text={`${lipColorTip} ${lipFinishTip}`} swatches={makeupPalettes[palette].lips} selectedColor={colors.lipColor} onSelectColor={(color) => setColors((current) => ({ ...current, lipColor: color }))} />
      </div>
    </section>
    <p className="rounded-md bg-[#F0F6F4] px-4 py-3 text-[11px] leading-relaxed text-[#596360]">Try the swatches on your photo and check them in natural light. Color families are starting points, not a complexion match; the scan does not infer skin tone, undertone, skin condition, or product suitability.</p>
  </div>;
}

function MakeupAdviceCard({ title, text, swatches, selectedColor, onSelectColor }: { title: string; text: string; swatches?: MakeupSwatch[]; selectedColor?: string; onSelectColor?: (color: string) => void }) {
  return <section className="rounded-xl border border-[#dce7e4] bg-white p-5">
    <h4 className="font-heading text-[22px] text-[#1b1b1e]">{title}</h4>
    <p className="mt-2 text-[12px] leading-[1.8] text-[#646d69]">{text}</p>
    {swatches && onSelectColor && <div className="mt-4 flex flex-wrap gap-2">
      {swatches.map((swatch) => <button key={swatch.name} type="button" aria-label={`Try ${swatch.name} ${title.toLowerCase()}`} aria-pressed={selectedColor === swatch.color} onClick={() => onSelectColor(swatch.color)} className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-medium transition ${selectedColor === swatch.color ? "border-[#0F766E] bg-[#F0F6F4] ring-1 ring-[#0F766E]" : "border-[#d7e2df] bg-white hover:border-[#9CCBC6]"}`}>
        <span aria-hidden="true" className="h-4 w-4 rounded-full border border-black/10" style={{ backgroundColor: swatch.color }} />{swatch.name}
      </button>)}
    </div>}
  </section>;
}

export function ToolResultDetails({ report, toolSlug, makeupPreviewSource = null, makeupPreviewFace = null }: { report: FaceReport; toolSlug: string; makeupPreviewSource?: HTMLCanvasElement | null; makeupPreviewFace?: FaceData | null }) {
  const locale = useLocale();
  const t = (text: string, values?: Record<string, string>) => translateAttractivenessText(locale, text, values);
  const details = featureDetails[toolSlug];
  const attractivenessContext = "A weighted summary of the photo's measured symmetry ({symmetry}), proportions ({proportions}), facial thirds ({thirds}), fifths ({fifths}), eyes ({eyes}), and jaw ({jaw}).";
  const focusedResult = toolSlug === "makeup-suggestions"
    ? <MakeupSuggestions report={report} previewSource={makeupPreviewSource} previewFace={makeupPreviewFace} />
    : details
      ? <section className="space-y-4 rounded-xl border border-[#dce7e4] bg-[#EAF5F3] p-5 sm:p-7">
        <div><p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#0F766E]">{translateToolName(locale, toolSlug, details.title)}</p><h3 className="mt-2 font-heading text-[32px] leading-tight text-[#1b1b1e]">{translateFeatureTerm(locale, details.value(report))}</h3><p className="mt-2 text-[12px] leading-[1.8] text-[#596360]">{toolSlug === "attractiveness" ? t(attractivenessContext, {
          symmetry: toTen(report.symmetry),
          proportions: toTen(report.golden),
          thirds: toTen(report.thirds),
          fifths: toTen(report.fifths),
          eyes: toTen(report.eyes),
          jaw: toTen(report.jaw),
        }) : details.context(report)}</p></div>
        <ul className="space-y-2 border-t border-[#cbdad6] pt-4">{details.suggestions(report).map((item) => <li key={item} className="flex gap-2.5 text-[12px] leading-[1.8] text-[#4f5b58]"><span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />{toolSlug === "attractiveness" ? t(item) : item}</li>)}</ul>
      </section>
      : null;
  if (!focusedResult) return null;
  return <section className="space-y-4">{focusedResult}</section>;
}
