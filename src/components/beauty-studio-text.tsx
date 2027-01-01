"use client";

import { useCallback, type ReactNode } from "react";
import {
  translateBeautyStudio,
  translateBeautyStudioGuideCard,
  translateBeautyStudioGuideMinutes,
  type BeautyStudioCopyKey,
  type BeautyStudioGuideCardField,
} from "@/lib/beauty-studio-copy";
import { translateBeautyStudioUi } from "@/lib/beauty-studio-ui-copy";
import { useLocale } from "@/lib/use-locale";

export function useBeautyStudioUi() {
  const locale = useLocale();
  return useCallback((text: string) => translateBeautyStudioUi(locale, text), [locale]);
}

export function BeautyStudioText({ copyKey, children }: { copyKey: BeautyStudioCopyKey; children: ReactNode }) {
  const locale = useLocale();
  return <>{translateBeautyStudio(locale, copyKey) ?? children}</>;
}

export function BeautyStudioGuideCardText({
  slug,
  field,
  fallback,
}: {
  slug: string;
  field: BeautyStudioGuideCardField;
  fallback: string;
}) {
  const locale = useLocale();
  return <>{translateBeautyStudioGuideCard(locale, slug, field) ?? fallback}</>;
}

export function BeautyStudioGuideReadTime({ minutes }: { minutes: string }) {
  const locale = useLocale();
  return <>{translateBeautyStudioGuideMinutes(locale, minutes)}</>;
}
