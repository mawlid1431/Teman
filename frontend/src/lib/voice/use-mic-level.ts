"use client";

import { useEffect, useState } from "react";

const FRAME_MS = 50;

/**
 * How loud the microphone is right now (0 to 1), for the live sound bars while the user speaks.
 * The audio is only measured in the browser: nothing is recorded or sent anywhere.
 */
export function useMicLevel(active: boolean): number {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    let timer: number | null = null;

    void navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then((media) => {
        if (stopped) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        context = new AudioContext();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaStreamSource(media).connect(analyser);
        const samples = new Uint8Array(analyser.fftSize);
        timer = window.setInterval(() => {
          analyser.getByteTimeDomainData(samples);
          let sum = 0;
          for (const sample of samples) sum += ((sample - 128) / 128) ** 2;
          // Speech sits around 0.02–0.2 RMS; stretch it so normal talking fills the bars.
          setLevel(Math.min(1, Math.sqrt(sum / samples.length) * 6));
        }, FRAME_MS);
      })
      .catch(() => undefined);

    return () => {
      stopped = true;
      if (timer !== null) window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close().catch(() => undefined);
      setLevel(0);
    };
  }, [active]);

  return level;
}
