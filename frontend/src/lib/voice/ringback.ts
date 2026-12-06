"use client";

// The ringing tone you hear while a phone call connects, as used in Malaysia: 425 Hz,
// "ring-ring" (0.4 s on, 0.2 s off, 0.4 s on) then 2 s of quiet. Made with Web Audio, no file.
const TONE_HZ = 425;
const VOLUME = 0.12;
const FIRST_RING: readonly [on: number, off: number] = [0.4, 0.2];
const SECOND_RING: readonly [on: number, off: number] = [0.4, 2];
const PATTERN = [FIRST_RING, SECOND_RING] as const;
const CYCLE_S = PATTERN.reduce((total, [on, off]) => total + on + off, 0);
const RAMP_S = 0.02;

/** The first "ring-ring" (without the quiet after it): the shortest a call rings before it's answered. */
export const RING_MIN_MS = (FIRST_RING[0] + FIRST_RING[1] + SECOND_RING[0]) * 1000;

/** Starts ringing; call the returned function to stop. Call it from a click so audio may play. */
export function startRingback(): () => void {
  if (typeof window === "undefined" || !("AudioContext" in window)) return () => undefined;
  const context = new AudioContext();
  const gain = context.createGain();
  gain.gain.value = 0;
  gain.connect(context.destination);
  const tone = context.createOscillator();
  tone.frequency.value = TONE_HZ;
  tone.connect(gain);
  tone.start();

  // Schedule a few cycles ahead, topping up as time passes.
  let scheduledUntil = context.currentTime + 0.05;
  const schedule = () => {
    while (scheduledUntil < context.currentTime + CYCLE_S * 2) {
      let at = scheduledUntil;
      for (const [on, off] of PATTERN) {
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(VOLUME, at + RAMP_S);
        gain.gain.setValueAtTime(VOLUME, at + on - RAMP_S);
        gain.gain.linearRampToValueAtTime(0, at + on);
        at += on + off;
      }
      scheduledUntil = at;
    }
  };
  schedule();
  const timer = window.setInterval(schedule, 1000);
  void context.resume().catch(() => undefined);

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(timer);
    gain.gain.cancelScheduledValues(context.currentTime);
    gain.gain.setValueAtTime(0, context.currentTime);
    tone.stop();
    void context.close().catch(() => undefined);
  };
}
