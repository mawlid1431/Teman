import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

// Every button in TEMAN, after the Hoyga project: solid and calm, a soft glow on hover, a small
// press-in. The main action is teal and its little dot stretches into a dash on hover.
type Tone = "primary" | "soft" | "danger" | "selected" | "ghost";
type Size = "sm" | "md" | "lg" | "icon";

const toneClass: Record<Tone, string> = {
  primary: "btn-primary",
  soft: "btn-soft",
  danger: "btn-danger",
  selected: "btn-selected",
  ghost: "btn-ghost",
};

const sizeClass: Record<Size, string> = {
  sm: "min-h-11 gap-2 px-4 text-base",
  md: "min-h-14 gap-2.5 px-5 text-lg",
  lg: "min-h-16 gap-3 px-7 text-xl",
  icon: "size-12 shrink-0",
};

/** Class list for a TEMAN button, for elements that can't use <Button> (e.g. a tel: link). */
export function buttonClass(tone: Tone = "soft", size: Size = "md", className?: string): string {
  return cn("btn group", toneClass[tone], sizeClass[size], className);
}

/** The stretching dot after a main action's label. */
function withDot(tone: Tone, size: Size, children: ReactNode): ReactNode {
  if (tone !== "primary" || size === "icon") return children;
  return (
    <>
      {children}
      <span aria-hidden className="action-dot" />
    </>
  );
}

type ButtonProps = ComponentProps<"button"> & { tone?: Tone; size?: Size };

export function Button({ tone = "soft", size = "md", className, type = "button", children, ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(tone, size, className)} {...props}>
      {withDot(tone, size, children)}
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & { tone?: Tone; size?: Size };

export function ButtonLink({ tone = "soft", size = "md", className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={buttonClass(tone, size, className)} {...props}>
      {withDot(tone, size, children)}
    </Link>
  );
}
