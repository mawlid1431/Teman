"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { hrefFor, siteConfig, swapLocalePath, type FooterLinkKey } from "@/config/site";
import { footerContent } from "@/content/footer";
import type { Locale } from "@/lib/i18n";
import { Logo } from "@/components/shared/logo";

type GlassFooterProps = { locale: Locale };

// Liquid-glass footer: silver rim, frosted panel, three columns. Every link opens a real page.
export function GlassFooter({ locale }: GlassFooterProps) {
  const copy = footerContent[locale];
  const other: Locale = locale === "ms" ? "en" : "ms";
  const pathname = usePathname();

  return (
    <div className="relative min-w-0 px-3 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-5">
      <div aria-hidden className="glass-wash pointer-events-none absolute inset-x-4 top-0 bottom-10 rounded-full sm:inset-x-6" />
      <footer aria-label={copy.label} className="glass-frame relative mx-auto w-full max-w-[1140px] min-w-0">
        <div className="glass-panel px-4 py-8 sm:px-10 sm:pt-10 sm:pb-8">
          <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-xs min-w-0">
              <Link href={`/${locale}`} aria-label={copy.labels.home}>
                <Logo height={32} />
              </Link>
              <p className="mt-4 text-lg text-navy">{copy.tagline}</p>
              <p className="mt-3 text-sm text-slate">
                <span className="font-medium text-navy">{copy.eventLabel}</span>
                <br />
                {siteConfig.event}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-12">
              {copy.columns.map((column) => (
                <nav key={column.title} aria-label={column.title}>
                  <h2 className="text-sm font-semibold tracking-[0.08em] text-navy uppercase">{column.title}</h2>
                  <ul className="mt-2">
                    {column.links.map((key) => (
                      <li key={key}>
                        <FooterLink locale={locale} linkKey={key} label={copy.labels[key]} current={pathname} />
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>

          <div className="mt-8 h-px bg-navy/10" />

          <div className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-xl text-sm text-slate">
              <p>{copy.rights}</p>
              <p className="mt-2">{copy.disclaimer}</p>
            </div>
            <Link
              href={swapLocalePath(pathname, other)}
              hrefLang={other}
              lang={other}
              aria-label={copy.languageLabel}
              className="glass-pill inline-flex min-h-11 items-center px-4 text-base font-medium text-navy"
            >
              {copy.otherLanguage}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterLink({ locale, linkKey, label, current }: { locale: Locale; linkKey: FooterLinkKey; label: string; current: string }) {
  const href = hrefFor(locale, linkKey);
  const active = current === href;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="flex min-h-11 items-center text-base text-navy hover:text-teal-dark aria-[current=page]:font-semibold aria-[current=page]:text-teal-dark"
    >
      {label}
    </Link>
  );
}
