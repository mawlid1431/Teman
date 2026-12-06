import type { Transition } from "motion/react";

// All timings live here. Values come from the reference's Webflow interactions (IX2):
// "slideInBottom" on scroll into view, 5% offset, delays 0–460 ms; a 30 s logo loop;
// a 22 s floating-heading loop; a 400 ms "ease" accordion.
export const ease = {
  // Webflow's slide preset easing (outQuart)
  outQuart: [0.25, 1, 0.5, 1],
  // CSS "ease", used by the reference accordion
  css: [0.25, 0.1, 0.25, 1],
} as const;

export const duration = {
  slideIn: 1,
  accordion: 0.4,
  ui: 0.2,
} as const;

// Delays (seconds) used across the reference's scroll-in sequence
export const delay = {
  none: 0,
  xs: 0.1,
  sm: 0.2,
  md: 0.3,
  lg: 0.34,
  xl: 0.4,
  xxl: 0.46,
} as const;

export const slideIn = {
  distance: 100, // px, Webflow "slide from bottom"
  sideDistance: 100,
  viewport: { once: true, amount: 0.05 },
} as const;

export const loop = {
  logos: "30s",
  headings: "22s",
} as const;

// App coach avatar: calm, slow loops (brand: no flashing; reduced motion turns them off)
export const avatar = {
  pulseDuration: 1.8,
  thinkingDuration: 1.2,
  speakingDuration: 0.6,
  celebrateDuration: 0.6,
  // The handset shake on the call screen while it rings, then a pause between shakes
  ringShake: 0.6,
  ringShakePause: 0.9,
} as const;

// Voice sound bars. Drawn every animation frame without React re-renders (smooth on phones).
export const voiceBars = {
  /** How far each frame moves toward the target height (0..1): higher follows the voice faster. */
  follow: 0.3,
  /** Phones: no live mic level (it would fight speech recognition), so the bars breathe gently. */
  waveMs: 260,
  waveBase: 0.4,
  waveDepth: 0.3,
} as const;

export const uiTransition: Transition = { duration: duration.ui, ease: ease.css };
export const accordionTransition: Transition = { duration: duration.accordion, ease: ease.css };

export function slideInTransition(wait: number = 0): Transition {
  return { duration: duration.slideIn, ease: ease.outQuart, delay: wait };
}

// Splash loader: name blurs in, a line draws across while a 0→100% counter runs, then the
// panel lifts off with a curved edge. Shown once per browser session; reduced motion skips it.
export const splash = {
  // After the Hoyga splash: count to 100, hold, then the panel shrinks into a sliver at the bottom
  countDuration: 2.5,
  countEase: [0.12, 0.23, 0.5, 1],
  letterStagger: 0.04,
  letterDelay: 0.15,
  noteDelay: 0.6,
  letterSpring: { type: "spring", damping: 40, stiffness: 200, mass: 1 },
  holdAfterCount: 0.35,
  exitDuration: 1,
  exitEase: [0.83, 0.05, 0.25, 0.98],
  storageKey: "teman-splash-seen",
} as const;

// Round icon buttons (call screen, voice bars): lift on hover, a soft squash on press.
export const pressable = {
  hover: { y: -0.65 },
  press: { scaleX: 0.991, scaleY: 0.974, y: 1.8 },
  spring: { type: "spring", stiffness: 420, damping: 32, mass: 0.6 },
} as const;

// Hoyga's movement curve: an even ease-in-out used for the header slide and entrances.
export const hoygaEase = [0.44, 0, 0.56, 1] as const;

// Top bar: turns fixed after this much scroll, then slides down into place.
export const header = {
  fixAfter: 80,
  slide: { duration: 0.35, ease: hoygaEase },
} as const;

// Entrances (Hoyga Reveal): fade in from 10 px below, one after another.
export const reveal = {
  distance: 10,
  transition: { duration: 0.4, ease: hoygaEase },
  stagger: 0.07,
} as const;

// Home tiles (Suara, Panggil): lift a little on hover, settle on press; the arrow nudges out.
export const tile = {
  hover: { y: -3 },
  press: { y: 0, scale: 0.98 },
  arrowHover: { x: 3, y: -3 },
  spring: { type: "spring", duration: 0.35, bounce: 0.15 },
} as const;
