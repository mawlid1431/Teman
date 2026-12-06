"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useReducedMotion } from "motion/react";
import { voiceBars } from "@/lib/motion";
import { cn } from "@/lib/utils";

// Each bar reacts a little differently, so the bars look like a voice and not a single meter.
const BAR_SHAPE = [0.55, 0.9, 1, 0.75, 0.5] as const;
const MIN_HEIGHT = 0.18;
const REST_HEIGHT = 0.5;

/**
 * Live sound bars that follow how loud the user is speaking (levelRef: 0 to 1, or null when there
 * is no live level, as on phones). The bars are moved straight on each animation frame, so React
 * never re-renders for them and the page stays smooth on small screens.
 */
export function VoiceLevel({ levelRef, className }: { levelRef: RefObject<number | null>; className?: string }) {
  const shouldReduceMotion = useReducedMotion();
  const bars = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (shouldReduceMotion) return;
    const heights = BAR_SHAPE.map(() => REST_HEIGHT);
    let frame = 0;
    const draw = (time: number) => {
      const live = levelRef.current;
      BAR_SHAPE.forEach((shape, index) => {
        const target =
          live === null
            ? voiceBars.waveBase + voiceBars.waveDepth * shape * Math.sin(time / voiceBars.waveMs + index * 1.3)
            : live * shape * 1.4;
        const clamped = Math.max(MIN_HEIGHT, Math.min(1, target));
        const previous = heights[index] ?? REST_HEIGHT;
        const next = previous + (clamped - previous) * voiceBars.follow;
        heights[index] = next;
        const bar = bars.current[index];
        if (bar) bar.style.transform = `scaleY(${next.toFixed(3)})`;
      });
      frame = window.requestAnimationFrame(draw);
    };
    frame = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(frame);
  }, [levelRef, shouldReduceMotion]);

  return (
    <span aria-hidden className={cn("flex h-7 items-center gap-1", className)}>
      {BAR_SHAPE.map((_, index) => (
        <span
          key={index}
          ref={(element) => {
            bars.current[index] = element;
          }}
          className="h-full w-1.5 origin-center rounded-full bg-current will-change-transform"
          style={{ transform: `scaleY(${REST_HEIGHT})` }}
        />
      ))}
    </span>
  );
}
