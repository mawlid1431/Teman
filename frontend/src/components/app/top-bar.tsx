"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { ArrowLeft, CalendarDays, UserRound, type LucideIcon } from "lucide-react";
import { ButtonLink } from "@/components/shared/button";
import { Logo } from "@/components/shared/logo";
import { QrNavButton } from "./qr-nav-button";
import { temanContent } from "@/content/teman";
import type { Locale } from "@/lib/i18n";
import { header } from "@/lib/motion";
import { cn } from "@/lib/utils";

type TopBarProps = { locale: Locale; title?: string };

/** A nav item after the Hoyga header: icon + a label that rolls up on hover; mint when current. */
function NavItem({ href, label, icon: Icon, current, compact }: { href: string; label: string; icon: LucideIcon; current: boolean; compact?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      aria-label={compact ? label : undefined}
      className="btn btn-ghost group min-h-11 gap-2 px-3 text-base"
    >
      <Icon aria-hidden size={22} strokeWidth={2} />
      <span data-label={label} className={cn("nav-roll", compact && "max-sm:sr-only")}>
        <span>{label}</span>
      </span>
    </Link>
  );
}

// Home: logo + the only two links, Calendar and My profile. Other screens: back + title, with the
// same two links. Once the page scrolls, the bar turns solid and slides down into place.
export function TopBar({ locale, title }: TopBarProps) {
  const copy = temanContent[locale].nav;
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();
  const [fixed, setFixed] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => setFixed(y > header.fixAfter));

  const calendarHref = `/${locale}/calendar`;
  const profileHref = `/${locale}/profile`;

  return (
    <>
      <div aria-hidden className="h-16 shrink-0 sm:h-20" />
      <motion.header
        initial={false}
        animate={fixed && !shouldReduceMotion ? { y: ["-100%", "0%"] } : { y: "0%" }}
        transition={fixed ? header.slide : { duration: 0 }}
        className={cn(
          "inset-x-0 top-0 z-40 transition-[background-color,box-shadow] duration-300",
          fixed ? "fixed bg-white/90 shadow-panel backdrop-blur-md" : "absolute",
        )}
      >
        <nav aria-label={copy.home} className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-2 px-4 sm:h-20 sm:gap-3 sm:px-5 md:px-8">
          {title ? (
            <div className="flex min-w-0 items-center gap-2">
              <ButtonLink href={`/${locale}`} aria-label={copy.back} tone="ghost" size="icon">
                <ArrowLeft aria-hidden size={24} />
              </ButtonLink>
              <h1 className="truncate text-xl font-semibold text-navy sm:text-2xl">{title}</h1>
            </div>
          ) : (
            <Link href={`/${locale}`} aria-label={copy.home} className="min-w-0 shrink">
              <Logo height={28} />
            </Link>
          )}
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <QrNavButton locale={locale} />
            <NavItem href={calendarHref} label={copy.calendar} icon={CalendarDays} current={pathname === calendarHref} compact={Boolean(title)} />
            <NavItem href={profileHref} label={copy.profile} icon={UserRound} current={pathname === profileHref} compact />
          </div>
        </nav>
      </motion.header>
    </>
  );
}
