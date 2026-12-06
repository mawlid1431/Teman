import { notFound } from "next/navigation";
import { HomeScreen } from "@/components/app/home-screen";
import { ScreenShell } from "@/components/app/screen-shell";
import { isLocale } from "@/lib/i18n";

type PageProps = { params: Promise<{ locale: string }> };

export default async function HomePage({ params }: PageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <ScreenShell locale={locale}>
      <HomeScreen locale={locale} />
    </ScreenShell>
  );
}
