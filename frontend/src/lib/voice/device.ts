/**
 * Phones and tablets (touch screen as the main pointer). Their browsers handle the microphone and
 * audio more strictly than desktops: only one thing may use the mic at a time, and audio may only
 * start from a tap. The voice code takes the safer path on them.
 */
export function isTouchDevice(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(pointer: coarse)").matches;
}
