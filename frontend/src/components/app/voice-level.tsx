"use client";

import { motion, useReducedMotion } from "motion/react";
import { pressable } from "@/lib/motion";
import { cn } from "@/lib/utils";

// Each bar reacts a little differently, so the bars look like a voice and not a single meter.
const BAR_SHAPE = [0.55, 0.9, 1, 0.75, 0.5] as const;
const MIN_HEIGHT = 0.18;

/** Live sound bars that follow how loud the user is speaking (level 0 to 1). */
export function VoiceLevel({ level, className }: { level: number; className?: string }) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <span aria-hidden className={cn("flex h-7 items-center gap-1", className)}>
      {BAR_SHAPE.map((shape, index) => (
        <motion.span
          key={index}
          className="h-full w-1.5 origin-center rounded-full bg-current"
          animate={{ scaleY: shouldReduceMotion ? 0.5 : Math.max(MIN_HEIGHT, Math.min(1, level * shape * 1.4)) }}
          transition={pressable.spring}
        />
      ))}
    </span>
  );
}
