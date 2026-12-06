"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import { Logo } from "@/components/shared/logo";
import { splashContent } from "@/content/splash";
import type { Locale } from "@/lib/i18n";
import { splash } from "@/lib/motion";

function subscribeNoop(): () => void {
  return () => undefined;
}

function readSeen(): boolean {
  try {
    return sessionStorage.getItem(splash.storageKey) !== null;
  } catch {
    return false;
  }
}

const blurIn = { initial: { opacity: 0, filter: "blur(10px)", y: 10 }, animate: { opacity: 1, filter: "blur(0px)", y: 0 } };

// The opening screen, after the Hoyga splash: a teal panel with the white logo, the tagline
// blurring in letter by letter, a thin bar and a counter running to 100%. Then the panel is
// clipped down into a thin rounded sliver at the bottom, revealing the app underneath.
// Plays once per visit; skipped for reduced motion.
export function SplashLoader({ locale }: { locale: Locale }) {
  const copy = splashContent[locale];
  const shouldReduceMotion = useReducedMotion();
  // Already played this session (the server always renders it; CSS hides it before paint).
  const seen = useSyncExternalStore(subscribeNoop, readSeen, () => false);
  const skip = Boolean(shouldReduceMotion) || seen;
  const [done, setDone] = useState(false);

  const progress = useMotionValue(0);
  const collapse = useMotionValue(0);
  const barWidth = useTransform(progress, (value) => `${value}%`);
  // Both ends share one inset() shape, so every frame is a valid clip.
  const clipPath = useTransform(collapse, (value) => `inset(${value * 99.6}% ${value * 8}% ${value * 0.4}% ${value * 8}% round ${value * 999}px)`);
  const contentOpacity = useTransform(collapse, [0, 0.5], [1, 0]);
  const contentY = useTransform(collapse, [0, 0.5], [0, 24]);
  const counter = useRef<HTMLSpanElement>(null);
  // Written straight to the DOM so the server's "0" and the first client render always match.
  useMotionValueEvent(progress, "change", (value) => {
    if (counter.current) counter.current.textContent = String(Math.round(value));
  });

  useEffect(() => {
    if (skip) return;
    document.documentElement.style.overflow = "hidden";
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      try {
        sessionStorage.setItem(splash.storageKey, "1");
      } catch {
        // It may simply play again next load.
      }
      document.documentElement.style.overflow = "";
      setDone(true);
    };
    const counting = animate(progress, 100, { duration: splash.countDuration, ease: splash.countEase });
    let collapsing: ReturnType<typeof animate> | undefined;
    const exitTimer = window.setTimeout(
      () => {
        collapsing = animate(collapse, 1, { duration: splash.exitDuration, ease: splash.exitEase, onComplete: finish });
      },
      (splash.countDuration + splash.holdAfterCount) * 1000,
    );
    // Never leave the app covered, even if animation frames are throttled.
    const safetyTimer = window.setTimeout(finish, (splash.countDuration + splash.holdAfterCount + splash.exitDuration + 0.5) * 1000);
    return () => {
      counting.stop();
      collapsing?.stop();
      window.clearTimeout(exitTimer);
      window.clearTimeout(safetyTimer);
      document.documentElement.style.overflow = "";
    };
  }, [collapse, progress, skip]);

  if (skip || done) return null;

  return (
    <motion.div
      role="status"
      aria-label={copy.label}
      className="splash fixed inset-0 z-[100] bg-teal text-white"
      style={{ clipPath }}
    >
      <motion.div className="mx-auto flex h-full w-full max-w-5xl flex-col justify-between px-5 py-6 sm:py-10" style={{ opacity: contentOpacity, y: contentY }}>
        <div className="flex items-center justify-between gap-6">
          <motion.div {...blurIn} transition={splash.letterSpring}>
            <Logo tone="white" height={32} />
          </motion.div>
          <p aria-hidden className="hidden text-sm font-medium tracking-[0.08em] text-white/80 uppercase sm:flex">
            {Array.from(copy.tagline).map((char, i) => (
              <motion.span
                key={i}
                {...blurIn}
                transition={{ ...splash.letterSpring, delay: splash.letterDelay + i * splash.letterStagger }}
              >
                {char === " " ? " " : char}
              </motion.span>
            ))}
          </p>
        </div>

        <div aria-hidden className="h-[3px] w-full overflow-hidden rounded-full bg-white/15">
          <motion.div className="h-full rounded-full bg-sun" style={{ width: barWidth }} />
        </div>

        <div className="flex items-end justify-between gap-6">
          <motion.p
            aria-hidden
            {...blurIn}
            transition={{ ...splash.letterSpring, delay: splash.noteDelay }}
            className="hidden pb-2 text-sm font-medium tracking-[0.08em] text-white/70 uppercase sm:block"
          >
            {copy.note}
          </motion.p>
          <p aria-hidden className="ms-auto flex items-baseline text-[clamp(3.5rem,11vw,9rem)] leading-[0.8] font-normal tracking-[-0.06em] tabular-nums">
            <span ref={counter}>0</span>
            <span className="text-[0.4em] font-light">%</span>
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}
