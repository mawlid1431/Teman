import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { temanContent } from "@/content/teman";
import { lexend } from "@/lib/fonts";
import { isLocale, locales } from "@/lib/i18n";
import { MotionProvider } from "@/components/motion/motion-provider";
import { TermsGate } from "@/components/app/terms-gate";
import { SplashLoader } from "@/components/motion/splash-loader";
import { splash } from "@/lib/motion";
import "../globals.css";

type LocaleLayoutProps = { children: ReactNode; params: Promise<{ locale: string }> };

export function generateStaticParams(): { locale: string }[] {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Omit<LocaleLayoutProps, "children">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { meta } = temanContent[locale];
  return {
    title: meta.title,
    description: meta.description,
    alternates: { languages: { en: "/en", ms: "/ms" } },
  };
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <html lang={locale} className={lexend.variable} suppressHydrationWarning>
      <body>
        {/* Hide the splash before first paint if it already played this session */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(sessionStorage.getItem("${splash.storageKey}"))document.documentElement.dataset.splash="seen"}catch(e){}`,
          }}
        />
        <SplashLoader locale={locale} />
        <MotionProvider>
          <TermsGate locale={locale}>{children}</TermsGate>
        </MotionProvider>
      </body>
    </html>
  );
}
