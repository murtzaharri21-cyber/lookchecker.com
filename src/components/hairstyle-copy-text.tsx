"use client";

import { useLocale } from "@/lib/use-locale";
import { translateHairstyleCopy } from "@/lib/hairstyle-copy";

export function HairstyleCopyText({ text }: { text: string }) {
  const locale = useLocale();
  return <>{translateHairstyleCopy(locale, text)}</>;
}
