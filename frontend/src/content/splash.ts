import type { Locale } from "@/lib/i18n";

// Splash loader: the logo, a short tagline and a number. The label is for screen readers.
export const splashContent: Record<Locale, { label: string; tagline: string; note: string }> = {
  en: { label: "Loading TEMAN", tagline: "Your everyday companion", note: "Voice · Calls · Reminders" },
  ms: { label: "Memuatkan TEMAN", tagline: "Teman harian anda", note: "Suara · Panggilan · Peringatan" },
};
