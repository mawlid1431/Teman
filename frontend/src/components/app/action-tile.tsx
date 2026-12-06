"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { tile } from "@/lib/motion";
import { cn } from "@/lib/utils";

type ActionTileProps = {
  label: string;
  hint: string;
  icon: ReactNode;
  /** teal = Suara, navy = Panggil (brand colours). */
  tone: "teal" | "navy";
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
};

const toneClass = {
  teal: "bg-teal hover:bg-teal-dark",
  navy: "bg-navy hover:bg-navy-soft",
} as const;

// The two big home buttons, side by side: a square brand-colour tile with its icon in a soft
// circle, a big label and a short hint. Suara keeps the same tile while it listens.
export function ActionTile({ label, hint, icon, tone, pressed, disabled, onClick }: ActionTileProps) {
  const shouldReduceMotion = useReducedMotion();
  const still = disabled || shouldReduceMotion;
  return (
    // Listening: Hoyga's animated brand ring runs round the tile (drawn by this wrapper, under it).
    <div className={cn("flex rounded-panel", pressed && "noise-ring")}>
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      initial="rest"
      animate="rest"
      whileHover={still ? undefined : "hover"}
      whileTap={still ? undefined : "press"}
      variants={{ rest: { y: 0, scale: 1 }, hover: tile.hover, press: tile.press }}
      transition={tile.spring}
      className={cn(
        "flex min-h-32 w-full min-w-0 flex-col justify-between rounded-panel p-3.5 text-left text-white shadow-tile transition-colors duration-200 disabled:opacity-40 sm:min-h-44 sm:p-5 md:min-h-56 md:p-6",
        toneClass[tone],
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span aria-hidden className="grid size-12 place-items-center rounded-full bg-white/15 ring-1 ring-white/25 sm:size-16">
          {icon}
        </span>
        <motion.span aria-hidden variants={{ rest: { x: 0, y: 0 }, hover: tile.arrowHover }} transition={tile.spring} className="shrink-0">
          <ArrowUpRight size={26} strokeWidth={2} className="text-white/80" />
        </motion.span>
      </span>
      <span className="min-w-0">
        <span className="block text-xl font-semibold tracking-[-0.015em] sm:text-2xl md:text-3xl">{label}</span>
        <span className="mt-1 block text-sm text-white/80 sm:text-base">{hint}</span>
      </span>
    </motion.button>
    </div>
  );
}
