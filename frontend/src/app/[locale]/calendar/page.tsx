import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarView } from "@/components/app/calendar-view";
import { ScreenShell } from "@/components/app/screen-shell";
import { temanContent } from "@/content/teman";
import { isLocale } from "@/lib/i18n";

type PageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: `${temanContent[locale].calendar.title} · TEMAN`, robots: { index: false } };
}

export default async function CalendarPage({ params }: PageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <ScreenShell locale={locale} title={temanContent[locale].calendar.title}>
      <CalendarView locale={locale} />
    </ScreenShell>
  );
}
