import type { HairlineShape, HeadHairAssessment } from "@/lib/hair-analysis";

const SHAPE_NOTES: Record<HairlineShape, string> = {
  Rounded: "The temples sit lower than the centre, a common curved shape.",
  Straight: "The hairline runs fairly flat across the forehead.",
  "M-shaped": "The temples sit higher than the centre. This is a common natural variation.",
  "Widow's peak": "The centre dips lower than the sides, forming a gentle peak.",
};

const BADGE = { High: "bg-[#E4F3EE] text-[#1d6b4c]", Medium: "bg-[#FFF3DC] text-[#8a5a10]", Low: "bg-[#FBE7E4] text-[#9a3a2c]" } as const;

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-md border border-[#E2E9E6] bg-white px-3 py-3">
      <p className="text-[10px] text-[#716a71]">{label}</p>
      <p className="mt-1 text-[20px] font-semibold leading-tight text-[#1b1b1e]">{value}</p>
      {note && <p className="mt-1 text-[10px] leading-relaxed text-[#716a71]">{note}</p>}
    </div>
  );
}

function ProfileChart({ profile }: { profile: { x: number; height: number }[] }) {
  const W = 320;
  const H = 120;
  const maxHeight = Math.max(0.5, ...profile.map((point) => point.height + 0.06));
  const px = (x: number) => 20 + ((x + 1) / 2) * (W - 40);
  const py = (height: number) => H - 18 - (height / maxHeight) * (H - 34);
  const path = profile.map((point, index) => `${index ? "L" : "M"}${px(point.x).toFixed(1)},${py(point.height).toFixed(1)}`).join(" ");
  const label = profile.map((point) => `${Math.round(point.height * 100)}`).join(", ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Hairline height above the brows across the face, left to right, as a percent of face height: ${label}`}>
      <line x1="20" x2={W - 20} y1={py(0)} y2={py(0)} stroke="#cbdad6" strokeDasharray="3 3" />
      <text x="20" y={py(0) + 12} fontSize="9" fill="#716a71">brows</text>
      <path d={path} fill="none" stroke="#d18a37" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {profile.map((point) => <circle key={point.x} cx={px(point.x)} cy={py(point.height)} r="2.4" fill="#d18a37" />)}
      <text x="20" y="11" fontSize="9" fill="#716a71">left temple</text>
      <text x={W - 20} y="11" fontSize="9" fill="#716a71" textAnchor="end">right temple</text>
    </svg>
  );
}

function ForeheadGauge({ ratio }: { ratio: number }) {
  const min = 0.2;
  const max = 0.46;
  const pos = (value: number) => Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div>
      <div className="flex justify-between text-[10px] text-[#716a71]"><span>Shorter forehead</span><span>Taller forehead</span></div>
      <div className="relative mt-2 h-2 rounded-full bg-[#f0ece9]" role="img" aria-label={`Forehead is ${Math.round(ratio * 100)} percent of the hairline-to-chin height; the common range is 28 to 38 percent`}>
        <div className="absolute inset-y-0 rounded-full bg-[#BFE3DE]" style={{ left: `${pos(0.28)}%`, width: `${pos(0.38) - pos(0.28)}%` }} />
        <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#d18a37] shadow" style={{ left: `${pos(ratio)}%` }} />
      </div>
      <p className="mt-1.5 text-[10px] text-[#716a71]">Shaded band: common range (28–38%). It is a reference, not a target.</p>
    </div>
  );
}

export function HairlineReport({ hair }: { hair: HeadHairAssessment }) {
  const line = hair.hairline;
  const asymmetry = line?.templeAsymmetryPercent ?? null;
  return (
    <div className="mt-5 rounded-lg border border-[#E2E9E6] bg-[#fbfaf8] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] font-semibold text-[#1b1b1e]">Hairline and hair coverage</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {line && <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${BADGE[line.confidence]}`}>{line.confidence} confidence</span>}
          <span className="rounded-full bg-[#EAF5F3] px-2.5 py-1 text-[10px] font-semibold text-[#286D68]">{hair.appearance}</span>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Tile label="Forehead share (hairline to brows)" value={line ? `${Math.round(line.foreheadRatio * 100)}%` : "Not measured"} note={line ? "of hairline-to-chin height" : "No clear hairline in this photo."} />
        <Tile label="Hairline shape" value={line?.shape ?? "Not measured"} note={line?.shape ? SHAPE_NOTES[line.shape] : undefined} />
        <Tile label="Hair density · front" value={hair.frontDensityPercent === null ? "Not measured" : `${hair.frontDensityPercent}%`} note="Just above the hairline" />
        <Tile label="Temple balance" value={asymmetry === null ? "Not measured" : asymmetry < 3 ? "Even" : `${asymmetry}% apart`} note={asymmetry === null ? undefined : asymmetry < 3 ? "Left and right temples sit at a similar height." : "One temple sits higher than the other, as a share of face height."} />
      </div>

      {line && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><p className="mb-1 text-[10px] font-semibold uppercase tracking-[.1em] text-[#0F766E]">Hairline profile</p><ProfileChart profile={line.profile} /></div>
          <div className="self-center"><ForeheadGauge ratio={line.foreheadRatio} /></div>
        </div>
      )}

      <div className="mt-3 flex items-center gap-2 text-[10px] text-[#625b62]">
        <span className="h-0.5 w-6 border-t-2 border-dashed border-[#d18a37]" />
        {line ? "Estimated hairline is drawn on your photo." : "No hairline could be drawn on this photo."}
      </div>

      <p className="mt-3 text-[11px] leading-[1.7] text-[#514a50]"><strong className="font-semibold text-[#273330]">Length:</strong> {hair.length}. {hair.lengthBasis}</p>
      {hair.notes.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] leading-[1.7] text-[#58635f]">{hair.notes.map((note) => <li key={note}>{note}</li>)}</ul>}
      <p className="mt-3 text-[10px] leading-relaxed text-[#716a71]">These are approximate measurements from one front photo, not a diagnosis. Styling, partings, lighting and head angle change them, and a front view cannot show the crown or confirm hair loss. See a qualified professional about concerns.</p>
    </div>
  );
}
