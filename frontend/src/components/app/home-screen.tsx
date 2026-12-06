"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUp, Check, Mic, PenLine, Phone, X } from "lucide-react";
import { Button } from "@/components/shared/button";
import { GooeyField } from "@/components/shared/gooey-field";
import { Reveal } from "@/components/motion/reveal";
import { ActionTile } from "./action-tile";
import { TodayList } from "./today-list";
import { useApi } from "@/lib/api/use-api";
import { temanContent, type CoachMood } from "@/content/teman";
import { ApiRequestError } from "@/lib/api/client";
import type { AgentAction, CalendarView, ReplyLanguage } from "@/lib/api/types";
import { upcomingItems } from "@/lib/calendar";
import { formatLongDay, formatReminderTime } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { getVoiceChoice } from "@/lib/voice/voice-choice";
import type { EndReason } from "@fishaudio/agent-client";
import { canUseFreeCall, callFailure, useFishCall, type CallFailure, type CallLine, type CallSaved } from "@/lib/voice/use-fish-call";
import { checkMicrophone, NoMicError } from "@/lib/voice/mic";
import { RING_MIN_MS, startRingback } from "@/lib/voice/ringback";
import { useMicLevel } from "@/lib/voice/use-mic-level";
import { useVoice } from "@/lib/voice/use-voice";
import { VoiceLevel } from "./voice-level";
import { CallScreen, type ChatMessage } from "./call-screen";
import { ReminderBanner } from "./reminder-banner";
import { useReminders } from "./use-reminders";

type Mode = "idle" | "add" | "call";
/** Fish = paid/hosted agent; free = browser mic + free LLM + free Fish TTS. */
type CallPath = "none" | "fish" | "free";

const TIME_ZONE = "Asia/Kuala_Lumpur";
// Suara saves on its own once the user has said something and then paused this long.
const DICTATION_PAUSE_MS = 2500;
// How many "Coming up" rows the home screen shows; the calendar has the rest.
const UPCOMING_LIMIT = 4;

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

function message(from: ChatMessage["from"], text: string): ChatMessage {
  return { id: crypto.randomUUID(), from, text };
}

function greetingFor(locale: Locale): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TIME_ZONE }).format(new Date()));
  const greeting = temanContent[locale].home.greeting;
  if (hour >= 5 && hour < 12) return greeting.morning;
  if (hour >= 12 && hour < 15) return greeting.afternoon;
  if (hour >= 15 && hour < 19) return greeting.evening;
  return greeting.night;
}

// The home screen: two big buttons. Voice = say something once and TEMAN saves it to the
// calendar. Call = a hands-free conversation with the TEMAN agent, which asks follow-ups,
// organises tasks and sets reminders. Typing is there for browsers without voice.
export function HomeScreen({ locale }: { locale: Locale }) {
  const copy = temanContent[locale];
  const api = useApi();

  const [mode, setMode] = useState<Mode>("idle");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [calendar, setCalendar] = useState<CalendarView | null>(null);
  const [name, setName] = useState<string | null>(null);
  const modeRef = useRef<Mode>("idle");
  const busyRef = useRef(false);
  const speakRef = useRef<(text: string, language: ReplyLanguage) => void>(() => undefined);

  const setModeBoth = useCallback((next: Mode) => {
    modeRef.current = next;
    setMode(next);
  }, []);

  const addMessage = useCallback((from: ChatMessage["from"], value: string) => {
    setMessages((current) => [...current, message(from, value)].slice(-20));
  }, []);

  const refreshCalendar = useCallback(async () => {
    try {
      setCalendar(await api.calendar());
    } catch {
      // The home screen still works without it; the calendar page shows the error.
    }
  }, [api]);

  useEffect(() => {
    api
      .calendar()
      .then(setCalendar)
      .catch(() => undefined);
    api
      .profile()
      .then((view) => setName(view.profile?.name ?? null))
      .catch(() => undefined);
  }, [api]);

  // Keep home in sync when returning to the tab (call tools / another device write).
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void refreshCalendar();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [refreshCalendar]);

  const reminders = useReminders(
    api,
    locale,
    useCallback((reminder) => speakRef.current(reminder.message, reminder.locale), []),
  );

  const savedLabels = useCallback(
    (actions: readonly AgentAction[]): string[] =>
      actions.flatMap((action) => {
        if (action.type === "task.created" || action.type === "task.rescheduled" || action.type === "task.completed") return [action.title];
        if (action.type === "reminder.scheduled") return [`${copy.calendar.reminder} · ${formatReminderTime(action.at, locale)}`];
        return [];
      }),
    [copy.calendar.reminder, locale],
  );

  const syncLiveData = useCallback(() => {
    void refreshCalendar();
    void reminders.refresh();
  }, [refreshCalendar, reminders]);

  // Follow the user's talk language for listening (BM by default; English after an English turn).
  // Locale route changes remount this screen, so useState(locale) resets cleanly.
  const [listenLanguage, setListenLanguage] = useState<ReplyLanguage>(locale);

  const send = useCallback(
    async (value: string) => {
      const said = value.trim();
      if (!said || busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      if (modeRef.current !== "call") setSaved([]);
      addMessage("user", said);
      try {
        const channel = modeRef.current === "call" ? "call" : "voice";
        const reply = await api.sendMessage(said, locale, channel);
        setListenLanguage(reply.language);
        addMessage("coach", reply.reply);
        speakRef.current(reply.spoken ?? reply.reply, reply.language);
        const labels = savedLabels(reply.actions);
        const mutated = reply.actions.some(
          (action) =>
            action.type === "task.created" ||
            action.type === "task.rescheduled" ||
            action.type === "task.completed" ||
            action.type === "step.completed" ||
            action.type === "reminder.scheduled" ||
            action.type === "checkin.logged",
        );
        if (labels.length > 0) setSaved((current) => [...new Set([...current, ...labels])]);
        // Always pull calendar/reminders right after a write so "Coming up" stays live.
        if (mutated) syncLiveData();
      } catch (error) {
        const tooMany = error instanceof ApiRequestError && error.status === 429;
        addMessage("coach", tooMany ? copy.home.tooMany : copy.home.offline);
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [addMessage, api, copy.home.offline, copy.home.tooMany, locale, savedLabels, syncLiveData],
  );
  // Suara works like dictation: the words appear live in the text box while the user talks, and
  // TEMAN saves them when the user taps, or after a short pause. In a call, every sentence goes
  // to the agent.
  const [dictation, setDictation] = useState("");
  const dictationRef = useRef("");
  const pauseTimerRef = useRef<number | null>(null);
  const finishRef = useRef<(save: boolean) => void>(() => undefined);
  const clearPauseTimer = useCallback(() => {
    if (pauseTimerRef.current !== null) window.clearTimeout(pauseTimerRef.current);
    pauseTimerRef.current = null;
  }, []);
  const setDictationBoth = useCallback((value: string) => {
    dictationRef.current = value;
    setDictation(value);
  }, []);

  const fetchSpeech = useCallback((value: string, signal: AbortSignal) => api.speak(value, getVoiceChoice(), signal), [api]);
  const voice = useVoice({
    locale,
    listenLanguage,
    fetchSpeech,
    onUtterance: (said) => {
      if (modeRef.current === "add") {
        setDictationBoth(`${dictationRef.current} ${said}`.trim());
        clearPauseTimer();
        pauseTimerRef.current = window.setTimeout(() => finishRef.current(true), DICTATION_PAUSE_MS);
        return;
      }
      void send(said);
    },
  });

  // Speaking again before the pause ends keeps the box open.
  useEffect(() => {
    if (voice.interim) clearPauseTimer();
  }, [clearPauseTimer, voice.interim]);

  /** Ends Suara: saves what was said (save = true) or throws it away. */
  const finishDictation = (save: boolean) => {
    clearPauseTimer();
    const said = `${dictationRef.current} ${save ? voice.interim : ""}`.trim();
    voice.stop();
    setModeBoth("idle");
    setDictationBoth("");
    if (save && said) void send(said);
  };
  useEffect(() => {
    finishRef.current = finishDictation;
  });

  useEffect(() => {
    speakRef.current = (value, language) => {
      if (voice.supported) voice.speak(value, language);
    };
  }, [voice]);

  const toggleVoice = () => {
    if (mode === "add") {
      finishDictation(true);
      return;
    }
    voice.cancelSpeech();
    voice.unlock();
    setDictationBoth("");
    setModeBoth("add");
    voice.start();
  };

  // Panggil: prefer Fish Audio's hosted agent; if that isn't available (no Agent scopes / credit),
  // fall back to a free companion call (browser listening + OpenRouter free models + Fish free TTS).
  const [callPath, setCallPath] = useState<CallPath>("none");
  const [freeMicOn, setFreeMicOn] = useState(true);
  const callPathRef = useRef<CallPath>("none");
  const setCallPathBoth = useCallback((next: CallPath) => {
    callPathRef.current = next;
    setCallPath(next);
  }, []);
  const onCallSaved = useCallback(
    (item: CallSaved) => {
      const label = item.kind === "task" ? item.title : `${copy.calendar.reminder} · ${item.at}`;
      setSaved((current) => [...new Set([...current, label])]);
      syncLiveData();
    },
    [copy.calendar.reminder, syncLiveData],
  );
  // Like a real phone: it rings at least once, keeps ringing while connecting, then picks up and
  // the call timer starts.
  const [connecting, setConnecting] = useState(false);
  const [connectedAt, setConnectedAt] = useState<number | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const fishLinesRef = useRef<CallLine[]>([]);
  const fishCall = useFishCall({
    api,
    locale,
    voice: getVoiceChoice(),
    onSaved: onCallSaved,
    onEnded: useCallback(
      (reason?: EndReason) => {
        const turns = fishLinesRef.current
          .filter((line) => line.final && line.text.trim())
          .slice(-12)
          .map((line) => ({ role: line.from === "user" ? ("user" as const) : ("assistant" as const), content: line.text }));
        if (turns.length > 0) void api.callMemory(turns).catch(() => undefined);
        // A hang-up (either side) closes the screen; a dropped line says so instead of vanishing.
        if (!reason || reason === "user_hangup" || reason === "agent_hangup" || modeRef.current !== "call") {
          setReconnecting(false);
          setModeBoth("idle");
          return;
        }
        setConnectedAt(null);
        setReconnecting(reason === "connection_lost");
        setMessages([message("coach", reason === "conversation_timeout" ? copy.coach.call.timeUp : copy.coach.call.dropped)]);
      },
      [api, copy.coach.call.dropped, copy.coach.call.timeUp, setModeBoth],
    ),
  });
  useEffect(() => {
    fishLinesRef.current = fishCall.lines;
  }, [fishCall.lines]);
  const stopRingRef = useRef<() => void>(() => undefined);

  const startFreeCall = useCallback(async () => {
    if (!voice.supported) {
      setMessages([message("coach", copy.coach.call.notReady)]);
      return;
    }
    try {
      await checkMicrophone();
    } catch (error) {
      const failure = callFailure(error instanceof NoMicError ? error : error);
      setMessages([message("coach", copy.coach.call[failure === "micBlocked" || failure === "noMic" ? failure : "micBlocked"])]);
      return;
    }
    setCallPathBoth("free");
    setFreeMicOn(true);
    setConnectedAt(Date.now());
    setMessages([]);
    setListenLanguage(locale);
    voice.start();
    try {
      const reply = await api.callOpen(locale);
      if (modeRef.current !== "call" || callPathRef.current !== "free") return;
      setListenLanguage(reply.language);
      addMessage("coach", reply.reply);
      speakRef.current(reply.spoken ?? reply.reply, reply.language);
    } catch {
      if (modeRef.current !== "call" || callPathRef.current !== "free") return;
      const fallback = locale === "ms"
        ? `[warm] Hai! Saya ${copy.coach.name}. Macam mana perasaan awak hari ni?`
        : `[warm] Hey! I'm ${copy.coach.name}. How are you feeling today?`;
      setListenLanguage(locale);
      addMessage("coach", fallback.replace(/\s*\[[^\]]+\]\s*/g, " ").trim());
      speakRef.current(fallback, locale);
    }
  }, [addMessage, api, copy.coach.call, copy.coach.name, locale, setCallPathBoth, voice]);

  const startCall = async () => {
    clearPauseTimer();
    setDictationBoth("");
    voice.stop();
    voice.cancelSpeech();
    // Still inside the tap: unlock audio now so TEMAN's voice can play on phones after the awaits.
    voice.unlock();
    setModeBoth("call");
    setCallPathBoth("none");
    setFreeMicOn(true);
    setSaved([]);
    setMessages([]);
    setConnectedAt(null);
    setConnecting(true);
    stopRingRef.current = startRingback();
    // Connect while it rings: Fish first; free companion call if Fish can't pick up.
    let failure: CallFailure | null = null;
    await Promise.all([
      fishCall.start().catch((error: unknown) => {
        failure = callFailure(error);
      }),
      wait(RING_MIN_MS),
    ]);
    stopRingRef.current();
    setConnecting(false);
    if (modeRef.current !== "call") {
      if (!failure) void fishCall.end();
      return;
    }
    if (!failure) {
      setCallPathBoth("fish");
      setConnectedAt(Date.now());
      return;
    }
    if (canUseFreeCall(failure)) {
      await startFreeCall();
      return;
    }
    setMessages([message("coach", copy.coach.call[failure])]);
  };

  const endCall = useCallback(() => {
    stopRingRef.current();
    if (callPathRef.current === "fish") {
      const turns = fishCall.lines
        .filter((line) => line.final && line.text.trim())
        .slice(-12)
        .map((line) => ({ role: line.from === "user" ? ("user" as const) : ("assistant" as const), content: line.text }));
      if (turns.length > 0) void api.callMemory(turns).catch(() => undefined);
    } else if (callPathRef.current === "free") {
      // Free-call turns already live in AgentService history via /agent/message + /call/open.
    }
    void fishCall.end();
    voice.stop();
    voice.cancelSpeech();
    setConnecting(false);
    setConnectedAt(null);
    setReconnecting(false);
    setCallPathBoth("none");
    setFreeMicOn(true);
    // The call's captions belong to the call screen; the home card starts clean.
    setMessages([]);
    setModeBoth("idle");
  }, [api, fishCall, setCallPathBoth, setModeBoth, voice]);

  const toggleCallMic = () => {
    if (callPath === "fish") {
      void fishCall.toggleMic();
      return;
    }
    if (callPath !== "free") return;
    if (freeMicOn) {
      voice.stop();
      setFreeMicOn(false);
    } else {
      voice.start();
      setFreeMicOn(true);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = text;
    setText("");
    void send(value);
  };

  const fishMood: CoachMood =
    fishCall.mode === "speaking" || fishCall.mode === "thinking" || fishCall.mode === "listening" ? fishCall.mode : "listening";
  const mood: CoachMood =
    reconnecting
      ? "reconnecting"
      : callPath === "fish" && fishCall.live
        ? fishMood
        : connecting
          ? "thinking"
          : busy
            ? "thinking"
            : voice.status === "speaking"
              ? "speaking"
            : callPath === "free" && freeMicOn
              ? "listening"
              : voice.active
                ? "listening"
                : "idle";
  const callMessages: ChatMessage[] =
    callPath === "fish" && fishCall.live
      ? fishCall.lines.filter((line) => line.from === "coach" || line.final).map(({ id, from, text: said }) => ({ id, from, text: said }))
      : messages;
  const callInterim =
    callPath === "fish" && fishCall.live
      ? (fishCall.lines.findLast((line) => line.from === "user" && !line.final)?.text ?? "")
      : voice.interim;
  const upcoming = calendar ? upcomingItems(calendar, UPCOMING_LIMIT) : null;
  const lastUser = [...messages].reverse().find((item) => item.from === "user");
  const lastCoach = [...messages].reverse().find((item) => item.from === "coach");
  const listening = mode === "add" && voice.active;
  const micLevel = useMicLevel(listening);
  const liveText = `${dictation} ${voice.interim}`.trim();

  return (
    <>
      <ReminderBanner
        copy={copy.reminders}
        reminder={reminders.banner}
        onSnooze={(id) => void reminders.snooze(id)}
        onDismiss={reminders.dismissBanner}
      />
      {mode === "call" && (
        <CallScreen
          copy={copy.coach}
          agentName={fishCall.agentName ?? copy.coach.name}
          savedLabel={copy.home.saved}
          mood={mood}
          ringing={connecting}
          connectedAt={connectedAt}
          messages={callMessages}
          interim={callInterim}
          micOn={callPath === "fish" ? !fishCall.micMuted : callPath === "free" ? freeMicOn : connecting}
          saved={saved}
          onToggleMic={toggleCallMic}
          onEnd={endCall}
        />
      )}

      <div className="flex w-full max-w-2xl min-w-0 flex-col gap-4 sm:gap-6 xl:max-w-3xl">
        <Reveal>
          <p className="text-sm font-medium tracking-[0.08em] text-slate uppercase">{formatLongDay(new Date(), locale)}</p>
          <h1 className="mt-2 text-3xl font-semibold break-words text-navy sm:text-4xl md:text-5xl">
            {greetingFor(locale)}
            {name ? `, ${name}` : ""}
          </h1>
          <p className="mt-2 text-base text-slate sm:text-lg">{copy.home.question(null)}</p>
        </Reveal>

        <Reveal order={1}>
          <TodayList copy={copy.home} locale={locale} items={upcoming} />
        </Reveal>

        <Reveal order={2} className="grid grid-cols-2 gap-3 sm:gap-4">
          <ActionTile
            label={listening ? copy.home.voice.stop : copy.home.voice.label}
            hint={listening ? copy.home.voice.stopHint : copy.home.voice.hint}
            tone="teal"
            pressed={listening}
            disabled={!voice.supported || busy}
            onClick={toggleVoice}
            icon={listening ? <VoiceLevel levelRef={micLevel} /> : <Mic aria-hidden size={30} strokeWidth={2.2} />}
          />
          <ActionTile
            label={copy.home.call.label}
            hint={copy.home.call.hint}
            tone="navy"
            onClick={() => void startCall()}
            icon={<Phone aria-hidden size={28} strokeWidth={2.2} />}
          />
        </Reveal>

        <p aria-live="polite" className="-my-2 min-h-7 text-center text-lg text-slate">
          {!voice.supported ? copy.home.voiceUnsupported : busy ? copy.home.thinking : ""}
        </p>

        <Reveal order={3}>
        <GooeyField active={listening ? true : undefined}>
        {listening ? (
          // Suara: the words appear here live while the user talks (like dictation).
          <div className="field flex min-h-16 items-center gap-3 rounded-frame py-2 pr-2 pl-5">
            <VoiceLevel levelRef={micLevel} className="shrink-0 text-teal" />
            <p aria-live="polite" className={cn("min-w-0 flex-1 py-2 text-lg", !liveText && "text-slate/70")}>
              {liveText || copy.home.voice.listening}
            </p>
            <Button type="button" size="icon" onClick={() => finishDictation(false)} aria-label={copy.home.voice.cancel} className="size-12">
              <X aria-hidden size={22} strokeWidth={2.4} />
            </Button>
            <Button
              type="button"
              tone="primary"
              size="icon"
              onClick={() => finishDictation(true)}
              disabled={!liveText}
              aria-label={copy.home.voice.save}
              className="size-12"
            >
              <Check aria-hidden size={22} strokeWidth={2.4} />
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="field flex min-h-16 items-center gap-2 rounded-frame py-2 pr-2 pl-5">
            <label htmlFor="teman-type" className="sr-only">
              {copy.home.typeLabel}
            </label>
            <PenLine aria-hidden size={22} className="shrink-0 text-slate/70" />
            <input
              id="teman-type"
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={1000}
              autoComplete="off"
              placeholder={copy.home.typePlaceholder}
              className="min-w-0 flex-1 bg-transparent py-2 text-lg outline-none placeholder:text-slate/70"
            />
            <Button
              type="submit"
              tone="primary"
              size="icon"
              disabled={!text.trim() || busy}
              aria-label={copy.home.add}
              className="size-12"
            >
              <ArrowUp aria-hidden size={22} strokeWidth={2.4} />
            </Button>
          </form>
        )}
        </GooeyField>
        </Reveal>

        {mode !== "call" && lastCoach && (
          <div aria-live="polite" className="card flex flex-col gap-3 rounded-panel p-5">
            {lastUser && (
              <p className="text-base text-slate">
                {copy.home.you}: “{lastUser.text}”
              </p>
            )}
            <p className="rounded-frame rounded-tl-md bg-mint px-4 py-3 text-lg text-navy">{lastCoach.text}</p>
            {saved.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-cloud pt-3">
                <p className="text-base font-medium text-teal-dark">{copy.home.saved}</p>
                <ul className="flex flex-wrap gap-2">
                  {saved.map((label) => (
                    <li key={label} className="rounded-full bg-mint px-3 py-1 text-base text-teal-dark">
                      {label}
                    </li>
                  ))}
                </ul>
                <Link href={`/${locale}/calendar`} className="self-start text-base font-medium text-teal-dark underline underline-offset-4">
                  {copy.home.openCalendar}
                </Link>
              </div>
            )}
          </div>
        )}

        <p className="text-center text-sm text-slate">{copy.home.safetyNote}</p>
      </div>
    </>
  );
}
