import type { Locale } from "@/ui/helpers/i18n";

const INTL_LOCALE: Record<Locale, string> = { uk: "uk-UA", en: "en-US" };

export function formatArea(value: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}
