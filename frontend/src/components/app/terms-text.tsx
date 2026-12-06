import type { TemanContent } from "@/content/teman";

// The terms, in plain words. Shown on first visit and again from My profile.
export function TermsText({ terms }: { terms: TemanContent["terms"] }) {
  return (
    <div className="flex flex-col gap-5">
      {terms.sections.map((section) => (
        <section key={section.title}>
          <h2 className="text-lg font-semibold text-navy">{section.title}</h2>
          <p className="mt-1 text-lg leading-relaxed text-slate">{section.text}</p>
        </section>
      ))}
      <p className="text-sm text-slate/70">{terms.version}</p>
    </div>
  );
}
