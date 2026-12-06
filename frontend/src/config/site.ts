import type { Locale } from "@/lib/i18n";

export const siteConfig = {
  name: "TEMAN",
  url: "https://teman.example", // TODO(decision): replace with the deployed URL
  logo: {
    horizontalColor: "/brand/logo-horizontal_color.svg",
    horizontalWhite: "/brand/logo-horizontal_white.svg",
    iconColor: "/brand/icon_color.svg",
    iconWhite: "/brand/icon_white.svg",
    // Horizontal logo viewBox is 917 × 280
    ratio: 917 / 280,
  },
  event: "ATOX x TAMAPUSC Malaysia AI Hackathon 2026",
} as const;

// Info pages linked from the footer. The slug follows the language of the URL.
export const pageSlugs = {
  faq: { ms: "soalan", en: "faq" },
  about: { ms: "perihal", en: "about" },
  help: { ms: "bantuan", en: "help" },
  contact: { ms: "hubungi", en: "contact" },
  privacy: { ms: "privasi", en: "privacy" },
  terms: { ms: "terma", en: "terms" },
} as const;

export type InfoPageKey = keyof typeof pageSlugs;
export type FooterLinkKey = "home" | "calendar" | "profile" | InfoPageKey;

const infoSlugList: readonly string[] = Object.values(pageSlugs).flatMap((pair) => [pair.ms, pair.en]);

export function pageKeyFromSlug(slug: string): InfoPageKey | null {
  for (const key of Object.keys(pageSlugs) as InfoPageKey[]) {
    if (pageSlugs[key].ms === slug || pageSlugs[key].en === slug) return key;
  }
  return null;
}

/** True for the footer info pages, so they can be read before the terms are accepted. */
export function isInfoPath(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  return parts.length === 2 && (parts[0] === "ms" || parts[0] === "en") && infoSlugList.includes(parts[1] ?? "");
}

export function hrefFor(locale: Locale, key: FooterLinkKey): string {
  if (key === "home") return `/${locale}`;
  if (key === "calendar") return `/${locale}/calendar`;
  if (key === "profile") return `/${locale}/profile`;
  return `/${locale}/${pageSlugs[key][locale]}`;
}

/** Keep the same screen when the language changes, including info pages whose slug differs. */
export function swapLocalePath(pathname: string, next: Locale): string {
  const parts = pathname.split("/").filter(Boolean);
  const current = parts[0];
  if (current !== "ms" && current !== "en") return `/${next}`;
  const slug = parts[1];
  if (slug && parts.length === 2) {
    const key = pageKeyFromSlug(slug);
    if (key) return hrefFor(next, key);
  }
  const rest = parts.slice(1).join("/");
  return rest ? `/${next}/${rest}` : `/${next}`;
}
