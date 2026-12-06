"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { accordionTransition } from "@/lib/motion";
import { cn } from "@/lib/utils";

type FaqListProps = { items: readonly { question: string; answer: string }[] };

// One question at a time stays easy to scan. The answer opens under the question.
export function FaqList({ items }: FaqListProps) {
  const [open, setOpen] = useState<number | null>(0);
  const reduce = useReducedMotion();

  return (
    <div className="flex flex-col gap-3">
      {items.map((item, index) => (
        <FaqItem
          key={item.question}
          item={item}
          open={open === index}
          reduce={Boolean(reduce)}
          onToggle={() => setOpen((current) => (current === index ? null : index))}
        />
      ))}
    </div>
  );
}

function FaqItem({
  item,
  open,
  reduce,
  onToggle,
}: {
  item: { question: string; answer: string };
  open: boolean;
  reduce: boolean;
  onToggle: () => void;
}) {
  const answerId = useId();

  return (
    <div className="card rounded-frame">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={answerId}
        onClick={onToggle}
        className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left text-lg font-medium text-navy"
      >
        {item.question}
        <ChevronDown aria-hidden size={22} className={cn("shrink-0 transition-transform duration-300", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={answerId}
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduce ? undefined : { height: 0, opacity: 0 }}
            transition={accordionTransition}
            className="overflow-hidden"
          >
            <p className="px-5 pb-5 text-lg leading-relaxed text-slate">{item.answer}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
