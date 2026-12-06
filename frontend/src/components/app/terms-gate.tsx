"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button, ButtonLink } from "@/components/shared/button";
import { Check } from "lucide-react";
import { GlassFooter } from "@/components/layout/glass-footer";
import { Logo } from "@/components/shared/logo";
import { hrefFor, isInfoPath } from "@/config/site";
import { footerContent } from "@/content/footer";
import { temanContent } from "@/content/teman";
import { acceptTerms, hasAcceptedTerms } from "@/lib/device";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { TermsText } from "./terms-text";

function subscribeNoop(): () => void {
  return () => undefined;
}

// First visit (after the splash): read the terms, tick the box, press "Ya, saya setuju".
// Nothing else in the app opens until then. Acceptance is remembered in this browser.
export function TermsGate({ locale, children }: { locale: Locale; children: ReactNode }) {
  const copy = temanContent[locale];
  const footer = footerContent[locale];
  const pathname = usePathname();
  const readingInfo = isInfoPath(pathname);
  // Read from this browser's storage; on the server nothing renders until the browser knows.
  const stored = useSyncExternalStore<boolean | null>(subscribeNoop, hasAcceptedTerms, () => null);
  const [justAccepted, setJustAccepted] = useState(false);
  const [checked, setChecked] = useState(false);

  if (readingInfo || stored || justAccepted) return <>{children}</>;
  if (stored === null) return null;

  return (
    <div className="bg-hero flex min-h-dvh flex-col">
      <main className="flex-1 px-5 py-8 md:py-14">
        <div className="mx-auto flex max-w-xl flex-col gap-8">
        <div className="flex items-center justify-between">
          <Logo height={30} />
          <ButtonLink href={`/${copy.languageSwitch.other}`} aria-label={copy.languageSwitch.label} size="sm">
            {copy.languageSwitch.otherName}
          </ButtonLink>
        </div>

        <header>
          <h1 className="text-h3 font-semibold text-navy">{copy.terms.title}</h1>
          <p className="mt-2 text-lg text-slate">{copy.terms.intro}</p>
        </header>

        <div className="card rounded-frame p-5 md:p-6">
          <TermsText terms={copy.terms} />
        </div>

        <p className="text-base text-slate">
          <Link href={hrefFor(locale, "privacy")} className="font-medium text-teal-dark underline">
            {footer.labels.privacy}
          </Link>
          {" · "}
          <Link href={hrefFor(locale, "faq")} className="font-medium text-teal-dark underline">
            {footer.labels.faq}
          </Link>
        </p>

        <label className="flex cursor-pointer items-start gap-4 text-lg">
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className={cn(
              "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border-2 transition-colors duration-200 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
              checked ? "border-teal bg-teal text-white" : "border-navy/30 bg-white",
            )}
          >
            {checked && <Check size={20} strokeWidth={3} />}
          </span>
          <span>{copy.terms.check}</span>
        </label>

        <Button
          tone="primary"
          size="lg"
          disabled={!checked}
          onClick={() => {
            acceptTerms();
            setJustAccepted(true);
          }}
          className="w-full"
        >
          {copy.terms.agree}
        </Button>
        </div>
      </main>
      <GlassFooter locale={locale} />
    </div>
  );
}
