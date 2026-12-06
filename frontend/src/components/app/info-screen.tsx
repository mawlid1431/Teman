import Link from "next/link";
import { hrefFor, type InfoPageKey } from "@/config/site";
import { footerContent } from "@/content/footer";
import { helpContent } from "@/content/help";
import { temanContent } from "@/content/teman";
import type { Locale } from "@/lib/i18n";
import { buttonClass } from "@/components/shared/button";
import { TermsText } from "./terms-text";
import { FaqList } from "./faq-list";

type InfoScreenProps = { locale: Locale; page: InfoPageKey };

// The body of every footer page. The top bar already shows the title.
export function InfoScreen({ locale, page }: InfoScreenProps) {
  if (page === "faq") return <FaqPage locale={locale} />;
  if (page === "help") return <HelpPage locale={locale} />;
  if (page === "terms") return <TermsPage locale={locale} />;
  if (page === "contact") return <ContactPage locale={locale} />;
  return <SectionsPage locale={locale} page={page} />;
}

function PageIntro({ intro }: { intro: string }) {
  return (
    <div className="flex w-full max-w-2xl min-w-0 flex-col gap-4 sm:gap-6 xl:max-w-3xl">
      <p className="text-lg leading-relaxed text-slate">{intro}</p>
    </div>
  );
}

function FaqPage({ locale }: { locale: Locale }) {
  const copy = footerContent[locale];
  return (
    <div className="flex w-full max-w-2xl min-w-0 flex-col gap-4 sm:gap-6 xl:max-w-3xl">
      <p className="text-lg leading-relaxed text-slate">{copy.pages.faq.intro}</p>
      <FaqList items={copy.faqItems} />
    </div>
  );
}

function SectionsPage({ locale, page }: { locale: Locale; page: "about" | "privacy" }) {
  const copy = footerContent[locale].pages[page];
  return (
    <article className="flex w-full max-w-2xl min-w-0 flex-col gap-4 sm:gap-6 xl:max-w-3xl">
      <PageIntro intro={copy.intro} />
      {copy.sections.map((section) => (
        <section key={section.title} className="card rounded-frame p-5">
          <h2 className="text-lg font-semibold text-navy">{section.title}</h2>
          <p className="mt-1 text-lg leading-relaxed text-slate">{section.text}</p>
        </section>
      ))}
      {page === "privacy" && footerContent[locale].pages.privacy.version && (
        <p className="text-sm text-slate/70">{footerContent[locale].pages.privacy.version}</p>
      )}
    </article>
  );
}

function TermsPage({ locale }: { locale: Locale }) {
  const terms = temanContent[locale].terms;
  return (
    <article className="flex w-full max-w-2xl min-w-0 flex-col gap-4 sm:gap-6 xl:max-w-3xl">
      <p className="text-lg leading-relaxed text-slate">{terms.intro}</p>
      <div className="card rounded-frame p-5 md:p-6">
        <TermsText terms={terms} />
      </div>
    </article>
  );
}

function HelpPage({ locale }: { locale: Locale }) {
  const copy = helpContent[locale];
  return (
    <article className="flex w-full max-w-2xl min-w-0 flex-col gap-4 sm:gap-6 xl:max-w-3xl">
      <p className="text-lg leading-relaxed text-slate">{copy.intro}</p>
      <section className="card rounded-frame border-danger/30 p-5">
        <h2 className="text-lg font-semibold text-navy">{copy.emergencyTitle}</h2>
        <p className="mt-1 text-lg leading-relaxed text-slate">{copy.emergencyText}</p>
        <a href="tel:999" className={buttonClass("danger", "md", "mt-4")}>
          {copy.emergencyCall}
        </a>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-navy">{copy.talkTitle}</h2>
        {copy.helplines.map((line) => (
          <article key={line.dial} className="card rounded-frame p-5">
            <h3 className="text-lg font-semibold text-navy">{line.name}</h3>
            <p className="mt-1 text-lg text-slate">{line.about}</p>
            <p className="mt-2 text-base text-slate">{line.hours}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href={`tel:${line.dial}`} className={buttonClass("primary", "md")}>
                {copy.call} {line.number}
              </a>
              <a href={line.source} className={buttonClass("soft", "md")} target="_blank" rel="noreferrer">
                {copy.officialSite}
              </a>
            </div>
          </article>
        ))}
        <p className="text-sm text-slate/70">{copy.checked}</p>
      </section>
      <section className="card rounded-frame p-5">
        <h2 className="text-lg font-semibold text-navy">{copy.limitsTitle}</h2>
        <ul className="mt-2 flex flex-col gap-2 text-lg text-slate">
          {copy.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </section>
    </article>
  );
}

function ContactPage({ locale }: { locale: Locale }) {
  const copy = footerContent[locale].pages.contact;
  return (
    <article className="flex w-full max-w-2xl min-w-0 flex-col gap-4 sm:gap-6 xl:max-w-3xl">
      <p className="text-lg leading-relaxed text-slate">{copy.intro}</p>
      {copy.sections.map((section) => (
        <section key={section.title} className="card rounded-frame p-5">
          <h2 className="text-lg font-semibold text-navy">{section.title}</h2>
          <p className="mt-1 text-lg leading-relaxed text-slate">{section.text}</p>
        </section>
      ))}
      <div className="flex flex-wrap gap-3">
        <a href="tel:999" className={buttonClass("danger", "md")}>
          {copy.emergency}
        </a>
        <Link href={hrefFor(locale, "help")} className={buttonClass("primary", "md")}>
          {copy.helpLink}
        </Link>
      </div>
    </article>
  );
}
