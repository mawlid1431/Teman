import Link from "next/link";
import { BellRing, ChevronRight } from "lucide-react";
import type { TemanContent } from "@/content/teman";
import type { UpcomingItem } from "@/lib/calendar";
import { formatReminderTime } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type TodayListProps = {
  copy: TemanContent["home"];
  locale: Locale;
  items: readonly UpcomingItem[] | null;
};

// "Coming up" on the home screen: the next few things, soonest first. The first one is the
// current item (coral dot, brand accent); tasks show their next small step.
export function TodayList({ copy, locale, items }: TodayListProps) {
  return (
    <section aria-labelledby="teman-upcoming" className="card rounded-panel p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="teman-upcoming" className="text-sm font-semibold tracking-[0.08em] text-slate uppercase">
          {copy.upcoming}
        </h2>
        <Link
          href={`/${locale}/calendar`}
          className="flex items-center gap-1 rounded-full px-2 py-1 text-base font-medium text-teal-dark hover:bg-mint"
        >
          {copy.seeAll}
          <ChevronRight aria-hidden size={18} />
        </Link>
      </div>

      {items === null ? (
        <div aria-hidden className="mt-4 flex flex-col gap-3">
          {[0, 1].map((row) => (
            <div key={row} className="h-14 animate-pulse rounded-item bg-cloud" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-4 rounded-item bg-mint px-4 py-5">
          <p className="text-lg font-medium text-navy">{copy.nothingNext}</p>
          <p className="mt-1 text-base text-slate">{copy.emptyHint}</p>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col">
          {items.map((item, index) => (
            // Hoyga hover halo: a mint glow fades in behind the row, in place.
            <li key={item.id} className={cn("group/row relative isolate flex items-start gap-4 py-3", index > 0 && "border-t border-cloud")}>
              <span aria-hidden className="pointer-events-none absolute -inset-x-3 inset-y-0.5 -z-10 rounded-item bg-mint/70 opacity-0 transition-opacity duration-200 group-hover/row:opacity-100" />
              <span
                aria-hidden
                className={cn(
                  "mt-1.5 grid size-5 shrink-0 place-items-center rounded-full",
                  index === 0 ? "bg-coral ring-4 ring-coral/20" : "border-2 border-teal/40",
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  {item.kind === "reminder" && <BellRing aria-label={copy.reminderTag} size={16} className="shrink-0 text-teal" />}
                  <span className="line-clamp-2 text-lg font-medium text-navy">{item.title}</span>
                </span>
                {item.nextStep && (
                  <span className="mt-0.5 line-clamp-2 text-base text-slate">{copy.nextStep(item.nextStep.title, item.nextStep.minutes)}</span>
                )}
                {item.total > 0 && item.done > 0 && (
                  <span className="mt-0.5 block text-sm text-teal-dark">{copy.stepsDone(item.done, item.total)}</span>
                )}
                {/* On phones the time sits under the title, so long titles keep their room. */}
                <span className="mt-2 inline-block rounded-full bg-mint px-3 py-0.5 text-sm font-medium text-teal-dark sm:hidden">
                  {item.at ? formatReminderTime(item.at, locale) : copy.noDate}
                </span>
              </span>
              <span className="hidden shrink-0 rounded-full bg-mint px-3 py-1 text-sm font-medium whitespace-nowrap text-teal-dark sm:inline-block">
                {item.at ? formatReminderTime(item.at, locale) : copy.noDate}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
