"use client";

import { formatArea } from "@/ui/helpers/format-area";
import { useLocale, useT } from "@/ui/hooks/useT";

export function useFieldFormat() {
  const t = useT();
  const [locale] = useLocale();
  return { t, formatArea: (value: number) => formatArea(value, locale) };
}
