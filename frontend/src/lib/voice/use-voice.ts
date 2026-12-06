"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReplyLanguage } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n";
import { isLikelyEcho } from "./echo";
import { isTouchDevice } from "./device";
import { getSpeechRecognition, type SpeechRecognitionLike } from "./speech-types";

export type VoiceStatus = "idle" | "listening" | "speaking";

type UseVoiceOptions = {
  locale: Locale;
  /** When set (e.g. after an English turn), listening follows that language instead of the app locale. */
  listenLanguage?: ReplyLanguage;
  onUtterance: (text: string) => void;
  /** Natural speech from the backend (mp3). Without it, or when it fails, the browser voice speaks. */
  fetchSpeech?: (text: string, signal: AbortSignal) => Promise<Blob>;
};

const recognitionLang: Record<Locale, string> = { en: "en-US", ms: "ms-MY" };
const replyRecognitionLang: Record<ReplyLanguage, string> = {
  en: "en-US",
  ms: "ms-MY",
  mixed: "ms-MY",
};
const RESTART_DELAY_MS = 250;
/** A silent, zero-length clip. Playing it inside a tap unlocks audio on phones for later replies. */
const SILENT_CLIP = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

function subscribeNoop(): () => void {
  return () => undefined;
}

function pickVoice(language: ReplyLanguage, locale: Locale): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  const wantMalay = language === "ms" || (language === "mixed" && locale === "ms");
  const prefix = wantMalay ? "ms" : "en";
  return (
    voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix) && /natural|online/i.test(voice.name)) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix)) ??
    null
  );
}

// Hands-free, full-duplex-style voice on the Web Speech API:
// - recognition keeps running while TEMAN speaks (restarted when the browser ends it),
// - anything the user says that is not TEMAN's own echo cancels the speech (barge-in),
// - final transcripts go to onUtterance. Audio stays in the browser; nothing is recorded.
const SPEECH_POLL_MS = 500;
const SPEECH_QUIET_CHECKS = 3;

/** Voice cues like "[happy]" are for the natural voice only; never read them out or show them. */
function withoutCues(text: string): string {
  return text.replace(/\s*\[[^\]\n]{1,30}\]\s*/g, " ").replace(/\s+([.,!?])/g, "$1").trim();
}

export function useVoice({ locale, listenLanguage, onUtterance, fetchSpeech }: UseVoiceOptions) {
  const supported = useSyncExternalStore(
    subscribeNoop,
    () => getSpeechRecognition() !== null && "speechSynthesis" in window,
    () => false,
  );
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [interim, setInterim] = useState("");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const activeRef = useRef(false);
  const speakingTextRef = useRef("");
  const listenLangRef = useRef(listenLanguage ? replyRecognitionLang[listenLanguage] : recognitionLang[locale]);
  // Chrome can drop an utterance's onend (garbage collection, blocked audio). Keeping a reference
  // and polling speechSynthesis makes sure the coach never stays stuck on "Speaking…".
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const watchdogRef = useRef<number | null>(null);
  const onUtteranceRef = useRef(onUtterance);
  const fetchSpeechRef = useRef(fetchSpeech);
  // The natural voice: the playing clip, and the request for the next one (cancelled on barge-in).
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const speechRequestRef = useRef<AbortController | null>(null);
  // One player for every reply. Phones only allow audio from a tap; unlock() plays a silent clip on
  // it during the tap, and reusing the same element keeps later replies allowed.
  const playerRef = useRef<HTMLAudioElement | null>(null);
  // Phones: the mic can't listen and play TEMAN's voice well at once (volume drops, recognition
  // restarts). Listening pauses while TEMAN speaks and resumes after (pausedRef).
  const touchRef = useRef(false);
  const pausedRef = useRef(false);

  useEffect(() => {
    touchRef.current = isTouchDevice();
  }, []);

  useEffect(() => {
    onUtteranceRef.current = onUtterance;
    fetchSpeechRef.current = fetchSpeech;
  }, [onUtterance, fetchSpeech]);

  useEffect(() => {
    listenLangRef.current = listenLanguage ? replyRecognitionLang[listenLanguage] : recognitionLang[locale];
    const recognition = recognitionRef.current;
    if (recognition) recognition.lang = listenLangRef.current;
  }, [listenLanguage, locale]);

  const stopAudio = useCallback(() => {
    speechRequestRef.current?.abort();
    speechRequestRef.current = null;
    const audio = audioRef.current;
    audioRef.current = null;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
    }
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
  }, []);

  /** Phones: stop listening while TEMAN speaks. */
  const pauseListening = useCallback(() => {
    if (!touchRef.current || !activeRef.current || pausedRef.current) return;
    pausedRef.current = true;
    recognitionRef.current?.abort();
  }, []);

  /** Phones: listen again once TEMAN has finished speaking. */
  const resumeListening = useCallback(() => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    if (!activeRef.current) return;
    try {
      recognitionRef.current?.start();
    } catch {
      // Already listening; nothing to do.
    }
  }, []);

  /** Call inside a tap (before any await): lets TEMAN's voice play later on phones. */
  const unlock = useCallback(() => {
    if (typeof window === "undefined") return;
    const player = playerRef.current ?? new Audio();
    playerRef.current = player;
    if (!audioRef.current) {
      player.src = SILENT_CLIP;
      void player.play().catch(() => undefined);
    }
    if ("speechSynthesis" in window && !window.speechSynthesis.speaking) {
      const silent = new SpeechSynthesisUtterance(" ");
      silent.volume = 0;
      window.speechSynthesis.speak(silent);
    }
  }, []);

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current !== null) window.clearInterval(watchdogRef.current);
    watchdogRef.current = null;
  }, []);

  useEffect(() => clearWatchdog, [clearWatchdog]);

  const cancelSpeech = useCallback(() => {
    if (typeof window === "undefined") return;
    stopAudio();
    clearWatchdog();
    utteranceRef.current = null;
    speakingTextRef.current = "";
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setStatus(activeRef.current ? "listening" : "idle");
    resumeListening();
  }, [clearWatchdog, resumeListening, stopAudio]);

  // Fallback: the browser's built-in voice.
  const speakWithBrowser = useCallback(
    (text: string, language: ReplyLanguage) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = pickVoice(language, locale);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = language === "en" ? "en-US" : "ms-MY";
      }
      utterance.rate = 1;
      const finish = () => {
        if (utteranceRef.current !== utterance) return;
        clearWatchdog();
        utteranceRef.current = null;
        speakingTextRef.current = "";
        setStatus(activeRef.current ? "listening" : "idle");
        resumeListening();
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      utteranceRef.current = utterance;
      speakingTextRef.current = text;
      setStatus("speaking");
      pauseListening();
      window.speechSynthesis.speak(utterance);
      clearWatchdog();
      let quietChecks = 0;
      watchdogRef.current = window.setInterval(() => {
        const busy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
        quietChecks = busy ? 0 : quietChecks + 1;
        if (quietChecks >= SPEECH_QUIET_CHECKS) finish();
      }, SPEECH_POLL_MS);
    },
    [clearWatchdog, locale, pauseListening, resumeListening],
  );

  // TEMAN's natural voice when available; the browser voice if it isn't, or if it fails.
  // `text` may carry voice cues ("[happy] ..."): only the natural voice gets them.
  const speak = useCallback(
    (text: string, language: ReplyLanguage) => {
      if (typeof window === "undefined") return;
      const plain = withoutCues(text);
      stopAudio();
      clearWatchdog();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      const fetcher = fetchSpeechRef.current;
      if (!fetcher) {
        speakWithBrowser(plain, language);
        return;
      }
      speakingTextRef.current = plain;
      setStatus("speaking");
      pauseListening();
      const request = new AbortController();
      speechRequestRef.current = request;
      const release = (audio: HTMLAudioElement): boolean => {
        if (audioRef.current !== audio) return false;
        audio.onended = null;
        audio.onerror = null;
        audioRef.current = null;
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
        return true;
      };
      const finish = (audio: HTMLAudioElement) => {
        if (!release(audio)) return;
        speakingTextRef.current = "";
        setStatus(activeRef.current ? "listening" : "idle");
        resumeListening();
      };
      fetcher(text, request.signal)
        .then((blob) => {
          if (request.signal.aborted) return;
          speechRequestRef.current = null;
          const audio = playerRef.current ?? new Audio();
          playerRef.current = audio;
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          audio.src = url;
          audioRef.current = audio;
          audio.onended = () => finish(audio);
          audio.onerror = () => finish(audio);
          // Blocked (a phone without an unlocking tap): say it with the browser voice, not silence.
          return audio.play().catch(() => {
            if (release(audio)) speakWithBrowser(plain, language);
          });
        })
        .catch(() => {
          if (!request.signal.aborted) speakWithBrowser(plain, language);
        });
    },
    [clearWatchdog, pauseListening, resumeListening, speakWithBrowser, stopAudio],
  );

  const stop = useCallback(() => {
    activeRef.current = false;
    pausedRef.current = false;
    setActive(false);
    setInterim("");
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setStatus(speakingTextRef.current ? "speaking" : "idle");
  }, []);

  const start = useCallback(() => {
    const Recognition = getSpeechRecognition();
    if (!Recognition || activeRef.current) return;

    const recognition = new Recognition();
    recognition.lang = listenLangRef.current;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let interimText = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result?.[0]?.transcript.trim() ?? "";
        if (!result || !transcript) continue;

        const speaking = speakingTextRef.current;
        if (speaking && isLikelyEcho(transcript, speaking)) continue;
        // The user is talking over TEMAN: stop speaking at once (barge-in).
        if (speaking) cancelSpeech();

        if (result.isFinal) {
          setInterim("");
          onUtteranceRef.current(transcript);
        } else {
          interimText = transcript;
        }
      }
      if (interimText) setInterim(interimText);
    };

    recognition.onerror = (event) => {
      // "no-speech" and "aborted" are normal in hands-free use; permission errors end the session.
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        activeRef.current = false;
        setActive(false);
        setStatus("idle");
      }
    };

    recognition.onend = () => {
      // Paused on purpose while TEMAN speaks (phones): resumeListening() starts it again.
      if (!activeRef.current || pausedRef.current) return;
      // Browsers end recognition after silence; keep the conversation hands-free.
      window.setTimeout(() => {
        if (!activeRef.current) return;
        try {
          recognition.start();
        } catch {
          // Already started; nothing to do.
        }
      }, RESTART_DELAY_MS);
    };

    recognitionRef.current = recognition;
    activeRef.current = true;
    setActive(true);
    setStatus(speakingTextRef.current ? "speaking" : "listening");
    // Phones: don't open the mic while TEMAN is still talking; it starts when the reply ends.
    if (touchRef.current && speakingTextRef.current) {
      pausedRef.current = true;
      return;
    }
    pausedRef.current = false;
    recognition.start();
  }, [cancelSpeech]);

  useEffect(
    () => () => {
      activeRef.current = false;
      recognitionRef.current?.abort();
      stopAudio();
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    [stopAudio],
  );

  return { supported, active, status, interim, start, stop, speak, cancelSpeech, unlock };
}
