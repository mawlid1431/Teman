import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { InfoScreen } from "@/components/app/info-screen";
import { ScreenShell } from "@/components/app/screen-shell";
import { hrefFor, pageKeyFromSlug, pageSlugs, type InfoPageKey } from "@/config/site";
import { footerContent } from "@/content/footer";
import { isLocale, locales } from "@/lib/i18n";

type PageProps = { params: Promise<{ locale: string; slug: string }> };

export function generateStaticParams(): { locale: string; slug: string }[] {
  return locales.flatMap((locale) =>
    (Object.keys(pageSlugs) as InfoPageKey[]).map((key) => ({ locale, slug: pageSlugs[key][locale] })),
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const key = pageKeyFromSlug(slug);
  if (!key) return {};
  const title = footerContent[locale].labels[key];
  return { title: `${title} · TEMAN` };
}

export default async function InfoPage({ params }: PageProps) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const key = pageKeyFromSlug(slug);
  if (!key) notFound();
  if (slug !== pageSlugs[key][locale]) redirect(hrefFor(locale, key));

  return (
    <ScreenShell locale={locale} title={footerContent[locale].labels[key]}>
      <InfoScreen locale={locale} page={key} />
    </ScreenShell>
  );
}
