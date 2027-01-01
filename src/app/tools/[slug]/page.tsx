import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, ChevronRight, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { ScanExperience } from "@/components/scan-experience";
import { ToolGuide } from "@/components/tool-guide";
import { LocalizedToolName, LocalizedToolText } from "@/components/localized-tool-name";
import { LocalizedToolFaqs } from "@/components/localized-tool-faqs";
import { ToolPageHeading } from "@/components/tool-page-heading";
import { ToolText } from "@/components/tool-text";
import { HairstyleCopyText } from "@/components/hairstyle-copy-text";
import { FullDressExamples } from "@/components/full-dress-examples";
import { AppearanceChecker } from "@/components/appearance-checker";
import { SkinScan } from "@/components/skin-scan";
import { GlowUpScan } from "@/components/glow-up-scan";
import { HairstyleTryOn } from "@/components/hairstyle-try-on";
import { TrueMirror } from "@/components/true-mirror";
import MakeupSuggestions from "@/components/makeup-suggestions/components/MakeupSuggestions";
import { getTool, tools, type ToolDefinition } from "@/lib/site-data";
import { toolGuides } from "@/lib/tool-guides";
import { createSocialMetadata, siteUrl } from "@/lib/seo";

const fullTool: ToolDefinition = {
  slug: "full-analysis",
  title: "Your Complete Face Analysis",
  eyebrow: "Complete face analysis",
  description: "Review facial shape, symmetry, ratios, and styling suggestions side by side in a single browser-based report preview.",
  action: "Create my report",
  metric: "Complete face report",
  formula: "A weighted combination of symmetry (28%), face proportions (18%), thirds (14%), fifths (13%), eyes (14%), and jaw taper (13%).",
  detail: "Every measurement and styling suggestion is included at no cost. There are no paid features, subscriptions, or checkout.",
};

export function generateStaticParams() {
  return [...tools.map(({ slug }) => ({ slug })), { slug: "full-analysis" }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = slug === "full-analysis" ? fullTool : getTool(slug);
  const guide = toolGuides[slug];
  const thumbnail = slug === "full-dress-check"
    ? { image: "/images/full-dress-check-example-woman.webp", alt: "Full Dress Check example outfit with a black blazer and blue jeans" }
    : slug === "true-mirror"
    ? { image: "/images/true-mirror.webp", alt: "Portrait seen through a curved glass mirror, illustrating the True Mirror tool" }
    : slug === "skin-analysis"
    ? { image: "/images/skin-analysis-concept.webp", alt: "Illustrative skin analysis concept" }
    : slug === "attractiveness" || slug === "full-analysis"
      ? { image: "/images/face-report-concept.webp", alt: "Illustrative face report concept" }
      : undefined;
  return {
    title: tool?.title ?? "Face analysis tool",
    description: guide?.description ?? tool?.description,
    keywords: guide?.keywords,
    alternates: { canonical: `/tools/${slug}` },
    ...createSocialMetadata(
      tool?.title ?? "Face analysis tool",
      guide?.description ?? tool?.description ?? "",
      `/tools/${slug}`,
      "website",
      thumbnail,
    ),
  };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const full = slug === "full-analysis";
  const tool = full ? fullTool : getTool(slug);
  if (!tool) notFound();
  const guide = toolGuides[slug];
  if (!guide) notFound();
  const mirror = slug === "true-mirror";
  const related = tools.filter((item) => item.slug !== slug).slice(slug === "attractiveness" ? 0 : 1, slug === "attractiveness" ? 3 : 4);
  const faqs: [string, string][] = slug === "makeup-suggestions"
    ? [
      ["Does my photo leave my device?", "No. Face analysis and the makeup preview run in your browser. Your photo is not uploaded; only saved shade settings are stored locally if you choose Save."],
      ["How accurate are the face and color suggestions?", "Face shape, skin tone, undertone, and shade matches are estimates from one photo. Lighting, filters, makeup, and camera white balance can change the result, so test foundation shades in natural light."],
      ["Is the makeup preview an exact product try-on?", "No. It uses facial landmarks to blend illustrative colors onto your photo. It cannot guarantee how a specific product or shade will look in person."],
      ["Do I need an account?", "No. The tool works without signing up. Saved looks stay in this browser, and your photo is not saved by the tool."],
    ]
    : slug === "hairstyle-finder"
    ? [
      ["What does the Hair & Hairline Check measure?", "It estimates visible hair coverage in head and crown regions and traces the front hairline when visible. The percentages describe pixels in this photo; they do not count individual hairs or diagnose hair loss."],
      ["Can one photo tell me if I am going bald?", "No. A single front-facing photo cannot confirm hair loss or show the full crown. Lighting, hairstyle, angle, and image quality can affect the estimate. If you are concerned about persistent changes, consult a qualified healthcare professional."],
      ["How can I get a clearer hairline estimate?", "Use an evenly lit, unfiltered photo with your forehead and front hairline visible. Keep the camera at eye level and avoid hats, shadows, and hair covering the hairline."],
      ["Does my photo leave my device?", "No. Image analysis runs locally in your browser. Your photo is not uploaded or saved by Look Checker."],
      ["Do I need an account?", "No. The check works in your browser without signing up."],
    ]
    : slug === "hairstyle-try-on"
    ? [
      ["Does the hairstyle preview change my photo?", "It overlays the selected hairstyle asset onto your photo using locally detected face and head landmarks. The preview is rendered in your browser and your image is not uploaded."],
      ["Does my photo leave my device?", "No. The face scan and hairstyle preview run locally in your browser. Your photo is not uploaded or saved by Look Checker."],
      ["Can I adjust the fit to match my hairline?", "Yes. Choose a hairstyle and adjust hairline position, horizontal alignment, scale, crown volume, length, shade, and texture. You can compare the result with your original photo."],
      ["Do I need an account?", "No. The hairstyle try-on works completely free in your browser with no account or signup required."],
    ]
    : tool.mode === "skin"
    ? [
      ["What happens after I upload a photo?", "The photo appears as a private visual reference, followed by a brief check-in reply based on your selected answers. The image itself is not automatically analyzed or used to diagnose skin."],
        ["Does the photo leave my device?", "No. The selected image is displayed locally in your browser and is not uploaded."],
        ["Is this medical advice?", "No. This is general cosmetic information, not diagnosis or treatment. Ask a qualified professional about persistent or concerning skin changes."],
        ["Do I need an account?", "No. The check-in works without signing up, and your selections stay in your browser."],
      ]
    : tool.mode === "outfit"
      ? [
        ["Do I need to add an outfit photo?", "A photo or selfie is optional. If you add one, a local clothing model identifies broad garment regions and visible colors in your browser."],
        ["What happens after I add a photo?", "The on-device scan identifies broad clothing regions and averages their colours, then scores six areas: colour harmony, contrast, proportion, completeness, cohesion and occasion match. Your occasion, focus, weather and optional undertone change the score and the suggestions. The scores are image-based heuristics, not an expert fashion judgment or rating of your body."],
        ["Does my photo leave my device?", "No. The photo and clothing analysis stay in your browser; the image is not uploaded."],
        ["How are the scores and suggestions chosen?", "Colour harmony compares the hues found, contrast compares how light the top and bottom are, proportion compares how tall each piece appears, completeness checks which garments and accessories are visible, cohesion looks at patterns and colour count, and occasion match estimates how formal the outfit reads against what your occasion calls for. Fabric, fit, exact shoe type and comfort cannot be judged from a photo, so a fit checklist and dress guide are included."],
          ["Do I need an account?", "No. Your checklist runs in your browser without signing up."],
        ]
      : tool.mode === "glow-up"
        ? [
            ["Do I need a photo?", "A photo or selfie gives the most personal plan, but it is optional. Without one, choose the quick planner and answer two questions."],
            ["What does the photo scan read?", "On your device, it reads your skin (tone, texture, shine, redness, spots), face shape, eye shape, undertone and photo quality, then builds a routine, looks and a 4-week plan fitted to your focus and daily time."],
            ["Does my photo leave my device?", "No. The scan runs in your browser and the photo is not uploaded."],
            ["Are procedures or purchases recommended?", "No. The ideas are optional everyday styling and grooming. Keep only what feels comfortable, and use products you already own first."],
            ["Do I need an account?", "No. The planner works in your browser without signing up."],
          ]
        : mirror
          ? [
              ["Is my camera feed recorded or uploaded?", "No. The live camera preview stays in your browser and stops when you close the tool or click Stop."],
              ["What does the true-view toggle do?", "It flips the live preview between mirrored and unmirrored orientation. It does not change or assess your appearance."],
              ["Do I need an account?", "No. The live mirror works without signing up."],
            ]
          : [
              ["Does my photo leave my device?", "No. The face scan runs in your browser. Your photo and measurements stay in the current tab and are not uploaded or saved by Look Checker."],
              [slug === "attractiveness" || slug === "pretty-scale" ? "Is this a beauty rating?" : `What does ${tool.title.toLowerCase()} measure?`, slug === "attractiveness" || slug === "pretty-scale" ? "No. The number summarizes selected photo measurements; it is not a rating of attractiveness or personal worth." : `${tool.detail} Results are estimates from one photo, not a judgement of you.`],
              ["Do I need an account?", "No. Every free tool works without signing up. Scan results are not saved and are cleared when you reset the scan or leave the page."],
              ["Is this medical advice?", "No. This tool provides general photo-based measurements or styling ideas and does not diagnose health conditions."],
            ];
  const toolStructuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "@id": new URL(`/tools/${slug}#application`, siteUrl).toString(),
        name: tool.title,
        description: slug === "makeup-suggestions" ? guide.description : tool.description,
        url: new URL(`/tools/${slug}`, siteUrl).toString(),
        ...(slug === "full-dress-check"
          ? { image: new URL("/images/full-dress-check-example-woman.webp", siteUrl).toString() }
          : {}),
        applicationCategory: "LifestyleApplication",
        operatingSystem: "Any",
        isAccessibleForFree: true,
        provider: { "@id": new URL("/#organization", siteUrl).toString() },
      },
      {
        "@type": "FAQPage",
        "@id": new URL(`/tools/${slug}#faq`, siteUrl).toString(),
        mainEntity: faqs.map(([question, answer]) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
    ],
  };

  return <main>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(toolStructuredData).replace(/</g, "\\u003c") }} />
    <section className="border-b border-[#E2E9E6] bg-[#f7f3f1]">
      <div className="mx-auto max-w-[1160px] px-5 pb-11 pt-11 sm:px-8 sm:pb-15 sm:pt-14">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[11px] text-[#514a50]">
          <Link href="/" className="hover:text-[#0F766E]"><ToolText copyKey="home">Home</ToolText></Link>
          <ChevronRight size={12} />
          <Link href="/tools" className="hover:text-[#0F766E]"><ToolText copyKey="tools">Free tools</ToolText></Link>
          <ChevronRight size={12} />
          <span className="text-[#4c444a]"><LocalizedToolName slug={slug} fallback={tool.title} /></span>
        </nav>
        <div className="mt-9 flex flex-wrap items-end justify-between gap-5">
          <ToolPageHeading slug={slug} title={tool.title} eyebrow={tool.eyebrow} description={tool.description} mode={tool.mode} full={full} />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e7d5da] bg-white px-3 py-2 text-[11px] font-medium text-[#286D68]">
            <LockKeyhole size={13} />
            <ToolText copyKey={mirror ? "privateCamera" : "freeDevice"}>
              {mirror ? "Private live camera" : "Free · on your device"}
            </ToolText>
          </span>
        </div>
      </div>
    </section>
    <section id="tool" className="bg-[#fbfaf8] pt-10 sm:pt-13">
      {slug === "makeup-suggestions" ? (
        <MakeupSuggestions showHero={false} />
      ) : slug === "hairstyle-try-on" ? (
        <div className="mx-auto max-w-[1100px] px-5 pb-16 sm:px-8 sm:pb-20">
          <HairstyleTryOn />
        </div>
      ) : slug === "glow-up" ? (
        <GlowUpScan tool={tool} />
      ) : slug === "skin-analysis" ? (
        <SkinScan />
      ) : tool.mode ? (
        <div className="mx-auto max-w-[1000px] px-5 pb-16 sm:px-8 sm:pb-20">
          {slug === "full-dress-check" && <FullDressExamples />}
          <AppearanceChecker tool={tool} />
        </div>
      ) : mirror ? (
        <TrueMirror />
      ) : (
        <ScanExperience tool={tool} full={full} />
      )}
    </section>
    {!tool.mode && (
      <section className="border-t border-[#E2E9E6] bg-white">
        <div className="mx-auto grid max-w-[1160px] gap-10 px-5 py-17 sm:px-8 sm:py-20 lg:grid-cols-[.85fr_1.15fr] lg:gap-20">
          <div>
            <p className="section-kicker"><ToolText copyKey="method">The method</ToolText></p>
            <h2 className="section-title mt-2"><ToolText copyKey="methodTitle">The measure behind the meaning.</ToolText></h2>
            <p className="section-copy mt-4 max-w-[425px]"><ToolText copyKey="methodIntro">No secret formula or mysterious upload. We believe you should know exactly what your result is based on.</ToolText></p>
            <div className="mt-7 flex items-start gap-3 rounded-lg border border-[#e4d8da] bg-[#F0F8F7] p-4">
              <ShieldCheck size={19} className="mt-0.5 shrink-0 text-[#0F766E]" />
              <p className="text-[12px] leading-[1.75] text-[#665b63]">
                {mirror
                  ? "The mirror runs entirely in your browser. Camera frames are not recorded, uploaded, or saved."
                  : slug === "hairstyle-try-on"
                    ? <HairstyleCopyText text="Your photo stays on your device. Face landmarks align the supplied hairstyle overlays to your head locally in your browser, with no external API calls." />
                    : slug === "makeup-suggestions"
                      ? "Face landmarks, color estimates, and the makeup preview run in your browser. Your photo is not uploaded or saved. Only saved shade settings are stored locally when you choose Save."
                      : <ToolText copyKey="photoPrivacy">The free scan maps facial landmarks in your browser. Your photo never goes to our server. Saving measurements is always optional.</ToolText>}
              </p>
            </div>
          </div>
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E2E9E6] bg-[#fbfaf8] p-6">
              <span className="font-mono text-[11px] text-[#0F766E]">01 / <ToolText copyKey="measurement">THE MEASUREMENT</ToolText></span>
              <h3 className="mt-3 font-heading text-[25px]">{slug === "hairstyle-try-on" ? <HairstyleCopyText text={tool.metric} /> : tool.metric}</h3>
              <p className="mt-2 text-[13px] leading-[1.8] text-[#6e666d]">{slug === "hairstyle-try-on" ? <HairstyleCopyText text={tool.formula} /> : tool.formula}</p>
            </div>
            <div className="rounded-xl border border-[#E2E9E6] bg-[#fbfaf8] p-6">
              <span className="font-mono text-[11px] text-[#0F766E]">02 / <ToolText copyKey="howToRead">HOW TO READ IT</ToolText></span>
              <h3 className="mt-3 font-heading text-[25px]"><ToolText copyKey="contextMatters">Context is everything.</ToolText></h3>
              <p className="mt-2 text-[13px] leading-[1.8] text-[#6e666d]">{slug === "hairstyle-try-on" ? <HairstyleCopyText text={tool.detail} /> : tool.detail}</p>
            </div>
            <div className="rounded-xl border border-[#E2E9E6] bg-[#fbfaf8] p-6">
              <span className="font-mono text-[11px] text-[#0F766E]">03 / <ToolText copyKey="betterPhoto">A BETTER PHOTO</ToolText></span>
              <h3 className="mt-3 font-heading text-[25px]"><ToolText copyKey="consistentConditions">Keep conditions consistent.</ToolText></h3>
              <p className="mt-2 text-[13px] leading-[1.8] text-[#6e666d]">
                {slug === "hairstyle-try-on"
                  ? <HairstyleCopyText text="A front-facing portrait in even lighting, with your forehead and hairline visible, gives the landmark detector the clearest view for fitting the hairstyles." />
                  : slug === "makeup-suggestions"
                    ? "Use a straight-on photo in soft daylight, without filters or heavy foundation when possible. Shadows, angle, and camera white balance can shift the estimates."
                    : "Face the camera, use soft daylight, hold a neutral expression, and leave a little room around your face. Results can change when your angle or lighting changes."}
              </p>
            </div>
          </div>
        </div>
      </section>
    )}
    <ToolGuide guide={guide} toolSlug={slug} />
    <section className="border-t border-[#E2E9E6] bg-[#f8f5f3]"><div className="mx-auto max-w-[1160px] px-5 py-15 sm:px-8 sm:py-18"><p className="section-kicker"><ToolText copyKey="goodToKnow">Good to know</ToolText></p><h2 className="mt-2 font-heading text-[34px] leading-tight"><ToolText copyKey="faqTitle">Frequently asked questions.</ToolText></h2><LocalizedToolFaqs faqs={faqs} toolSlug={slug} /></div></section>
    <section className="border-t border-[#E2E9E6] bg-white"><div className="mx-auto max-w-[1160px] px-5 py-15 sm:px-8 sm:py-18"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="section-kicker"><ToolText copyKey="stayCurious">Stay curious</ToolText></p><h2 className="mt-2 font-heading text-[34px] leading-tight"><ToolText copyKey="exploreAngle">Explore another angle.</ToolText></h2></div>    <Link href="/tools" className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0F766E] hover:underline"><ToolText copyKey="allTools">See all tools</ToolText> <ArrowUpRight size={14} /></Link></div><div className="mt-7 grid gap-4 sm:grid-cols-3">{related.map((item) => <Link href={`/tools/${item.slug}`} key={item.slug} className="group rounded-lg border border-[#E8EFEC] bg-[#fbfaf8] p-5 transition-colors hover:border-[#9CCBC6]"><Sparkles size={17} className="text-[#0F766E}" /><h3 className="mt-3 font-heading text-[23px]"><LocalizedToolName slug={item.slug} fallback={item.title} /></h3><p className="mt-1 text-[11px] leading-relaxed text-[#514a50]"><LocalizedToolText text={item.description} toolSlug={slug} /></p><span className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E]"><LocalizedToolText text="Try it" toolSlug={slug} /> <ArrowRight size={12} className="group-hover:translate-x-0.5" /></span></Link>)}</div></div></section>
  </main>;
}
