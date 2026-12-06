"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const BLOBS = [0, 1, 2, 3] as const;

// After Hoyga's gooey input: when the field inside gets focus, teal blobs swell out behind it one
// after another and a "goo" filter melts them together, so a soft brand-coloured edge wraps the
// field. The field's own white background covers their middles. Decoration only.
export function GooeyField({ children, className, active: forced }: { children: ReactNode; className?: string; active?: boolean }) {
  const filterId = `gooey-${useId().replace(/:/g, "")}`;
  const [focused, setFocused] = useState(false);
  const active = forced ?? focused;
  return (
    <div
      className={cn("relative isolate", className)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <svg aria-hidden className="pointer-events-none absolute size-0">
        <filter id={filterId}>
          <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur" />
          <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -11" />
        </filter>
      </svg>
      <div aria-hidden className="absolute -inset-3 -z-10 overflow-hidden" style={{ filter: `url(#${filterId})` }}>
        {BLOBS.map((index) => (
          <span
            key={index}
            className={cn(
              "absolute top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal transition-all duration-500 ease-out motion-reduce:transition-none",
              active ? "scale-100 opacity-100" : "scale-0 opacity-0",
            )}
            style={{ left: `${14 + index * 24}%`, transitionDelay: `${index * 70}ms` }}
          />
        ))}
      </div>
      {children}
    </div>
  );
}
