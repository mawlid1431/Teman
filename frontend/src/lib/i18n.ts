export const locales = ["en", "ms"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ms";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
