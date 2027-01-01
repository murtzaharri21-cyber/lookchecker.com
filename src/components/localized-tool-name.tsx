"use client";

import { useLocale } from "@/lib/use-locale";
import { translateOutfitCopy } from "@/lib/outfit-copy";
import { translateToolName } from "@/lib/tool-copy";

export function LocalizedToolName({ slug, fallback }: { slug: string; fallback: string }) {
  const locale = useLocale();
  return <>{translateToolName(locale, slug, fallback)}</>;
}

export function LocalizedToolText({ text, toolSlug }: { text: string; toolSlug: string }) {
  const locale = useLocale();
  return <>{toolSlug === "full-dress-check" ? translateOutfitCopy(locale, text) : text}</>;
}
