"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";

// One switch for the whole app: people who ask their device for less motion get fades only.
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
