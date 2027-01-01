"use client";

import { useLocale } from "@/lib/use-locale";
import { translateOutfitCopy } from "@/lib/outfit-copy";

export function LocalizedToolFaqs({ faqs, toolSlug }: { faqs: [string, string][]; toolSlug: string }) {
  const locale = useLocale();
  const t = (text: string) => toolSlug === "full-dress-check" ? translateOutfitCopy(locale, text) : text;

  return <div className="mt-7 max-w-[820px] divide-y divide-[#E2E9E6] border-y border-[#E2E9E6]">
    {faqs.map(([question, answer]) => <details key={question} className="group py-5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14px] font-medium text-[#393139]">
        <span>{t(question)}</span>
        <span className="text-[22px] font-light leading-none text-[#0F766E] group-open:rotate-45">+</span>
      </summary>
      <p className="max-w-[690px] pb-1 pt-3 text-[12px] leading-[1.9] text-[#514a50]">{t(answer)}</p>
    </details>)}
  </div>;
}
