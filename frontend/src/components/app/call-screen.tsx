"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CalendarCheck, Mic, MicOff, Phone, PhoneOff } from "lucide-react";
import type { CoachMood, TemanContent } from "@/content/teman";
import { avatar, pressable } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type ChatMessage = { id: string; from: "user" | "coach"; text: string };

type CallScreenProps = {
  copy: TemanContent["coach"];
  /** The name the agent introduces itself with. */
  agentName: string;
  savedLabel: string;
  mood: CoachMood;
  /** Still ringing / connecting: no timer yet. */
  ringing: boolean;
  /** When the call was picked up (ms), for the call timer. */
  connectedAt: number | null;
  messages: readonly ChatMessage[];
  interim: string;
  micOn: boolean;
  saved: readonly string[];
  onToggleMic: () => void;
  onEnd: () => void;
};

/** "0:07", "12:30", "1:02:05": like a phone's call timer. */
function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

/** Seconds since the call was picked up, ticking every second. */
function useCallSeconds(connectedAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (connectedAt === null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [connectedAt]);
  return connectedAt === null ? 0 : Math.max(0, Math.floor((now - connectedAt) / 1000));
}

// Full-screen phone call: header + scrollable captions, controls pinned above the home indicator.
export function CallScreen({ copy, agentName, savedLabel, mood, ringing, connectedAt, messages, interim, micOn, saved, onToggleMic, onEnd }: CallScreenProps) {
  const seconds = useCallSeconds(connectedAt);
  const answered = connectedAt !== null;
  const endRef = useRef<HTMLButtonElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const lastCoach = [...messages].reverse().find((item) => item.from === "coach");
  const lastUser = [...messages].reverse().find((item) => item.from === "user");
  const userLine = interim || lastUser?.text;
  const live = (ringing || micOn) && !shouldReduceMotion;

  useEffect(() => {
    endRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onEnd();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEnd]);

  const press = shouldReduceMotion ? undefined : pressable.press;
  const hover = shouldReduceMotion ? undefined : pressable.hover;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.call.label}
      className="bg-hero fixed inset-0 z-50 flex min-h-dvh min-w-0 flex-col overflow-x-clip"
      style={{
        paddingTop: "max(1rem, env(safe-area-inset-top))",
        paddingLeft: "max(1rem, env(safe-area-inset-left))",
        paddingRight: "max(1rem, env(safe-area-inset-right))",
      }}
    >
      <div className="mx-auto flex w-full min-w-0 max-w-lg flex-1 flex-col overflow-hidden px-1 sm:px-2">
        <p className="shrink-0 text-center text-sm font-medium text-slate">{copy.call.label}</p>

        <div className="mt-4 flex shrink-0 flex-col items-center text-center sm:mt-6">
          <div className="relative grid size-28 place-items-center sm:size-40 md:size-52">
            {live &&
              [0, 1].map((ring) => (
                <motion.span
                  key={ring}
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-teal/25"
                  animate={{ scale: [1, 1.35], opacity: [0.6, 0] }}
                  transition={{ duration: avatar.pulseDuration, repeat: Infinity, delay: ring * (avatar.pulseDuration / 2) }}
                />
              ))}
            <span className="relative grid size-24 place-items-center rounded-full border border-white/40 bg-teal text-white shadow-tile sm:size-32 md:size-36">
              <motion.span
                className="grid place-items-center"
                animate={ringing && !shouldReduceMotion ? { rotate: [0, -12, 12, -12, 12, 0] } : { rotate: 0 }}
                transition={ringing ? { duration: avatar.ringShake, repeat: Infinity, repeatDelay: avatar.ringShakePause } : pressable.spring}
              >
                <Phone aria-hidden className="size-10 sm:size-[52px]" strokeWidth={2} />
              </motion.span>
            </span>
          </div>
          <p className="mt-3 max-w-full text-lg font-semibold break-words sm:mt-5 sm:text-2xl">
            {agentName} <span className="text-sm font-medium text-slate/70 sm:text-base">({copy.aiTag})</span>
          </p>
          <p className="mt-1 font-medium text-slate tabular-nums" aria-live="off">
            {ringing ? copy.call.ringing : answered && <span aria-label={copy.call.connected}>{formatDuration(seconds)}</span>}
          </p>
          {answered && (
            <p aria-live="polite" className="px-2 text-sm text-slate sm:text-base">
              {micOn ? copy.moods[mood] : copy.call.muted}
            </p>
          )}
        </div>

        <div aria-live="polite" className="mt-4 min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="flex flex-col gap-3 pb-3">
            {lastCoach && (
              <p className="card max-w-[90%] break-words rounded-frame rounded-bl-md px-4 py-3 text-base sm:text-lg">
                <span className="sr-only">{agentName}: </span>
                {lastCoach.text}
              </p>
            )}
            {userLine && (
              <p
                className={cn(
                  "ml-auto max-w-[90%] break-words rounded-frame rounded-br-md px-4 py-3 text-base text-white sm:text-lg",
                  interim ? "bg-navy/60 italic" : "bg-navy",
                )}
              >
                <span className="sr-only">{copy.you}: </span>
                {userLine}
              </p>
            )}
            {saved.length > 0 && (
              <div className="card w-full min-w-0 rounded-frame px-4 py-3">
                <p className="flex items-center gap-2 text-base font-medium text-teal-dark">
                  <CalendarCheck aria-hidden size={18} />
                  {savedLabel}
                </p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {saved.map((label) => (
                    <li key={label} className="max-w-full break-words rounded-full bg-mint px-3 py-1 text-sm sm:text-base">
                      {label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        className="shrink-0 border-t border-navy/10 bg-cloud/80 px-4 pt-4 backdrop-blur-sm sm:px-5"
        style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
      >
        <div className="mx-auto flex max-w-lg items-start justify-center gap-8 sm:gap-10">
          <button
            type="button"
            onClick={onToggleMic}
            hidden={!ringing && !answered}
            aria-pressed={!micOn}
            className="group flex min-h-11 flex-col items-center gap-2 text-sm font-medium"
          >
            <motion.span
              whileHover={hover}
              whileTap={press}
              transition={pressable.spring}
              className={cn("btn-soft grid size-16 place-items-center rounded-full sm:size-[4.5rem]", !micOn && "border-navy bg-navy text-white")}
            >
              {micOn ? <Mic aria-hidden size={28} strokeWidth={2} /> : <MicOff aria-hidden size={28} strokeWidth={2} />}
            </motion.span>
            {micOn ? copy.call.mute : copy.call.unmute}
          </button>
          <button ref={endRef} type="button" onClick={onEnd} className="flex min-h-11 flex-col items-center gap-2 text-sm font-medium">
            <motion.span
              whileHover={hover}
              whileTap={press}
              transition={pressable.spring}
              className="grid size-16 place-items-center rounded-full bg-chip-end text-white shadow-button sm:size-[4.5rem]"
            >
              <PhoneOff aria-hidden size={28} strokeWidth={2} />
            </motion.span>
            {copy.call.end}
          </button>
        </div>
      </div>
    </div>
  );
}
