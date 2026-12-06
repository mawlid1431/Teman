"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { reveal } from "@/lib/motion";

// Sections fade in from 10 px below as they appear, after Hoyga's Reveal. The starting state never
// depends on reduced motion (the server can't see it); MotionConfig reducedMotion="user" drops the
// movement for those visitors and keeps only the fade.
export function Reveal({ children, className, order = 0 }: { children: ReactNode; className?: string; order?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reveal.distance }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ ...reveal.transition, delay: order * reveal.stagger }}
    >
      {children}
    </motion.div>
  );
}
