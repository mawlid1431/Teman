"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlarmClock, BellRing } from "lucide-react";
import type { TemanContent } from "@/content/teman";
import type { Reminder } from "@/lib/api/types";
import { uiTransition } from "@/lib/motion";
import { Button } from "@/components/shared/button";

type ReminderBannerProps = {
  copy: TemanContent["reminders"];
  reminder: Reminder | null;
  onSnooze: (id: string) => void;
  onDismiss: () => void;
};

// The in-app reminder: slides in at the top while TEMAN is open. Snooze or dismiss in one tap
// (RULES.md 4.4).
export function ReminderBanner({ copy, reminder, onSnooze, onDismiss }: ReminderBannerProps) {
  const shouldReduceMotion = useReducedMotion();
  return (
    <AnimatePresence>
      {reminder && (
        <motion.div
          key={reminder.id}
          role="status"
          aria-live="polite"
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -24 }}
          transition={uiTransition}
          className="fixed inset-x-4 top-4 z-40 mx-auto flex max-w-xl items-start gap-3 card rounded-frame p-4 md:top-6"
        >
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-tile-orange text-white">
            <BellRing size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate">
              {copy.banner} · {copy.kinds[reminder.kind]}
            </p>
            <p className="mt-0.5 text-lg">{reminder.message}</p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => onSnooze(reminder.id)}>
                <AlarmClock aria-hidden size={18} />
                {copy.snooze}
              </Button>
              <Button size="sm" tone="primary" onClick={onDismiss}>
                {copy.dismiss}
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
