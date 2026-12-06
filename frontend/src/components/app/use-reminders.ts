"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiClient } from "@/lib/api/client";
import type { NotificationSettings, Reminder, RemindersView } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n";
import { currentPushEndpoint, pushSupported, subscribeToPush, unsubscribeFromPush } from "@/lib/push";

const POLL_MS = 15_000;
const TELEGRAM_WAIT_MS = 3000;
const TELEGRAM_WAIT_TRIES = 40; // about 2 minutes

export type PushState = "unsupported" | "unavailable" | "off" | "on" | "blocked";

// Reminders in the app: the list, the channel switches, and a banner when one is sent.
// The server sends push and Telegram; this hook also shows each new reminder in the open app.
export function useReminders(api: ApiClient, locale: Locale, onArrive: (reminder: Reminder) => void) {
  const [view, setView] = useState<RemindersView>({ upcoming: [], recent: [] });
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [pushState, setPushState] = useState<PushState>("off");
  const [telegramWaiting, setTelegramWaiting] = useState(false);
  const [banner, setBanner] = useState<Reminder | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const onArriveRef = useRef(onArrive);

  useEffect(() => {
    onArriveRef.current = onArrive;
  }, [onArrive]);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const next = await api.reminders();
      setView(next);
      // First load: everything already sent counts as seen, so old reminders don't pop up.
      if (seen.current === null) {
        seen.current = new Set(next.recent.map((item) => item.id));
        return;
      }
      const fresh = next.recent.find((item) => !seen.current?.has(item.id));
      if (fresh) {
        for (const item of next.recent) seen.current.add(item.id);
        setBanner(fresh);
        onArriveRef.current(fresh);
      }
    } catch {
      // Offline: the coach already says so; try again on the next tick.
    }
  }, [api]);

  const refreshSettings = useCallback(async (): Promise<NotificationSettings | null> => {
    try {
      const next = await api.notificationSettings();
      setSettings(next);
      if (!pushSupported()) setPushState("unsupported");
      else if (!next.push.available) setPushState("unavailable");
      else if (Notification.permission === "denied") setPushState("blocked");
      else setPushState(next.push.subscribed > 0 && (await currentPushEndpoint()) ? "on" : "off");
      return next;
    } catch {
      return null;
    }
  }, [api]);

  useEffect(() => {
    const first = window.setTimeout(() => {
      void refresh();
      void refreshSettings();
    }, 0);
    const timer = window.setInterval(() => void refresh(), POLL_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [refresh, refreshSettings]);

  // A tap on a push notification opens /app?reminder=<id>&do=snooze|open.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("reminder");
    if (!id) return;
    const action = params.get("do");
    window.history.replaceState(null, "", window.location.pathname);
    if (action === "snooze") void api.snoozeReminder(id).then(refresh).catch(() => undefined);
  }, [api, refresh]);

  const snooze = useCallback(
    async (id: string) => {
      await api.snoozeReminder(id);
      setBanner((current) => (current?.id === id ? null : current));
      await refresh();
    },
    [api, refresh],
  );

  const stop = useCallback(
    async (id: string) => {
      await api.stopReminder(id);
      await refresh();
    },
    [api, refresh],
  );

  const sendTest = useCallback(async () => {
    await api.createReminder({ minutesFromNow: 1, locale });
    await refresh();
  }, [api, locale, refresh]);

  const togglePush = useCallback(async () => {
    if (!settings?.push.publicKey) return;
    if (pushState === "on") {
      const endpoint = await unsubscribeFromPush();
      await api.unsubscribePush(endpoint ?? undefined);
      setPushState("off");
      return;
    }
    const subscription = await subscribeToPush(settings.push.publicKey);
    if (!subscription) {
      setPushState(Notification.permission === "denied" ? "blocked" : "off");
      return;
    }
    await api.subscribePush(subscription);
    await refreshSettings();
  }, [api, pushState, refreshSettings, settings]);

  const connectTelegram = useCallback(async () => {
    const { url } = await api.linkTelegram();
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
    setTelegramWaiting(true);
    for (let attempt = 0; attempt < TELEGRAM_WAIT_TRIES; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, TELEGRAM_WAIT_MS));
      const next = await refreshSettings();
      if (next?.telegram.linked) break;
    }
    setTelegramWaiting(false);
  }, [api, refreshSettings]);

  const disconnectTelegram = useCallback(async () => {
    await api.unlinkTelegram();
    await refreshSettings();
  }, [api, refreshSettings]);

  return {
    view,
    settings,
    pushState,
    telegramWaiting,
    banner,
    dismissBanner: () => setBanner(null),
    refresh,
    snooze,
    stop,
    sendTest,
    togglePush,
    connectTelegram,
    disconnectTelegram,
  };
}

export type RemindersState = ReturnType<typeof useReminders>;
