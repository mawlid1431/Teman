"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReplyLanguage } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n";
import { isLikelyEcho } from "./echo";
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
  const speechRequestRef = useRef<AbortController | null>(null);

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
    if (audio) {
      audio.pause();
      URL.revokeObjectURL(audio.src);
      audioRef.current = null;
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
  }, [clearWatchdog, stopAudio]);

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
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      utteranceRef.current = utterance;
      speakingTextRef.current = text;
      setStatus("speaking");
      window.speechSynthesis.speak(utterance);
      clearWatchdog();
      let quietChecks = 0;
      watchdogRef.current = window.setInterval(() => {
        const busy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
        quietChecks = busy ? 0 : quietChecks + 1;
        if (quietChecks >= SPEECH_QUIET_CHECKS) finish();
      }, SPEECH_POLL_MS);
    },
    [clearWatchdog, locale],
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
      const request = new AbortController();
      speechRequestRef.current = request;
      const finish = (audio: HTMLAudioElement) => {
        if (audioRef.current !== audio) return;
        URL.revokeObjectURL(audio.src);
        audioRef.current = null;
        speakingTextRef.current = "";
        setStatus(activeRef.current ? "listening" : "idle");
      };
      fetcher(text, request.signal)
        .then((blob) => {
          if (request.signal.aborted) return;
          speechRequestRef.current = null;
          const audio = new Audio(URL.createObjectURL(blob));
          audioRef.current = audio;
          audio.onended = () => finish(audio);
          audio.onerror = () => finish(audio);
          return audio.play().catch(() => finish(audio));
        })
        .catch(() => {
          if (!request.signal.aborted) speakWithBrowser(plain, language);
        });
    },
    [clearWatchdog, speakWithBrowser, stopAudio],
  );

  const stop = useCallback(() => {
    activeRef.current = false;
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
      if (!activeRef.current) return;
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

  return { supported, active, status, interim, start, stop, speak, cancelSpeech };
}
