"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentMode, AgentSession, ClientToolHandler, EndReason, SessionToken } from "@fishaudio/agent-client";
import { ApiRequestError, type ApiClient } from "@/lib/api/client";
import { env } from "@/lib/env";
import type { Locale } from "@/lib/i18n";
import { checkMicrophone, NoMicError } from "./mic";

// The live call ("Panggil") on TEMAN's Fish Audio voice agent. Fish hosts listening, the model and
// the human voice; the agent's tools (save a task, a reminder, ...) run here and go to our backend,
// so everything said in a call lands in this user's calendar.

const CALL_TOOLS = [
  "create_task",
  "complete_current_step",
  "list_tasks",
  "reschedule_task",
  "complete_task",
  "schedule_reminder",
  "log_checkin",
] as const;

/** Why a call couldn't start; each has a line in content/teman.ts (coach.call). */
export type CallFailure = "notReady" | "noCredit" | "micBlocked" | "noMic" | "dropped";

export function callFailure(error: unknown): CallFailure {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  const status = error instanceof ApiRequestError ? error.status : 0;
  if (code === "insufficient_credit" || status === 402) return "noCredit";
  if (code === "mic_permission_denied" || (error instanceof DOMException && error.name === "NotAllowedError")) return "micBlocked";
  if (error instanceof NoMicError || (error instanceof DOMException && ["NotFoundError", "NotReadableError", "OverconstrainedError"].includes(error.name)))
    return "noMic";
  if (error instanceof CallDroppedError) return "dropped";
  return "notReady";
}

/** Soft failures: if Fish misses, free companion call does the work (browser mic + free LLM + free TTS). */
export function canUseFreeCall(failure: CallFailure): boolean {
  return failure === "notReady" || failure === "noCredit" || failure === "dropped";
}

/** The line closed while the call was still connecting. */
class CallDroppedError extends Error {}

// Fish speaks stage directions like [laughing] or [sighs]; they're for the voice, not the captions.
const STAGE_DIRECTION = /\s*\[[^\]]{1,40}\]\s*/g;
const caption = (text: string) => text.replace(STAGE_DIRECTION, " ").trim();

export type CallLine = { id: string; from: "user" | "coach"; text: string; final: boolean };

/** Something the agent saved during the call, for the "Saved" list. */
export type CallSaved = { kind: "task"; title: string } | { kind: "reminder"; at: string };

type Options = {
  api: ApiClient;
  locale: Locale;
  voice: string;
  onSaved: (saved: CallSaved) => void;
  /** The call is over; `reason` is Fish's (user_hangup, agent_hangup, connection_lost, ...). */
  onEnded: (reason?: EndReason) => void;
};

export function useFishCall({ api, locale, voice, onSaved, onEnded }: Options) {
  const sessionRef = useRef<AgentSession | null>(null);
  const startedRef = useRef<AgentSession | null>(null);
  const [live, setLive] = useState(false);
  const [mode, setMode] = useState<AgentMode>("listening");
  const [micMuted, setMicMuted] = useState(false);
  const [lines, setLines] = useState<CallLine[]>([]);
  /** The name the agent introduces itself with (CALL_AGENT_NAME on the backend); null until the first call. */
  const [agentName, setAgentName] = useState<string | null>(null);
  const callbacks = useRef({ onSaved, onEnded });
  useEffect(() => {
    callbacks.current = { onSaved, onEnded };
  }, [onSaved, onEnded]);

  const upsertLine = useCallback((line: CallLine) => {
    setLines((current) => {
      const index = current.findIndex((item) => item.id === line.id);
      const next = index === -1 ? [...current, line] : current.map((item, i) => (i === index ? line : item));
      return next.slice(-20);
    });
  }, []);

  /** Starts the call. Rejects when the agent isn't set up, has no credit, or the mic is blocked. */
  const start = useCallback(async () => {
    if (sessionRef.current) return;
    // Free-only mode: skip paid Fish Voice Agent so Call uses the free companion path.
    // Still check the mic here so a blocked mic surfaces as micBlocked (not a soft Fish miss).
    if (!env.useFishAgent) {
      await checkMicrophone();
      throw Object.assign(new Error("fish_agent_disabled"), { code: "fish_agent_disabled" });
    }
    const tool =
      (name: (typeof CALL_TOOLS)[number]): ClientToolHandler =>
      async (params) => {
        const result = await api.callTool(name, params, locale);
        // Notify as soon as the DB write succeeds so the home calendar updates live mid-call.
        if (result.ok === true) {
          if (
            (name === "create_task" || name === "reschedule_task" || name === "complete_task") &&
            typeof result.title === "string"
          ) {
            callbacks.current.onSaved({ kind: "task", title: result.title });
          } else if (name === "complete_current_step") {
            const next = typeof result.next === "string" && result.next ? result.next : "✓";
            callbacks.current.onSaved({ kind: "task", title: next });
          } else if (name === "schedule_reminder" && typeof result.at === "string") {
            callbacks.current.onSaved({ kind: "reminder", at: result.at });
          }
        }
        return result;
      };

    // Private session from our backend (it holds the Fish key). Without a usable key there (503),
    // public agent ids are tried in order, then the home screen falls back to the free call path.
    const getAuthCandidates = async (): Promise<
      { auth: { sessionToken: SessionToken } | { agentId: string; dynamicVariables: Record<string, string> }; name: string | undefined }[]
    > => {
      try {
        const session = await api.callSession(locale, voice);
        return [{ auth: { sessionToken: session.token }, name: session.agentName }];
      } catch (error) {
        if (!(error instanceof ApiRequestError) || error.status !== 503 || env.fishAgentIds.length === 0) throw error;
        const dynamicVariables = await api.callContext(locale);
        return env.fishAgentIds.map((agentId) => ({
          auth: { agentId, dynamicVariables },
          name: dynamicVariables.agent_name,
        }));
      }
    };
    // Mic + SDK load while candidates resolve, so the phone rings for less time.
    const [, { AgentSession }, candidates] = await Promise.all([
      checkMicrophone(),
      import("@fishaudio/agent-client"),
      getAuthCandidates(),
    ]);
    // No `language` pin: that would lock listening and the voice to one language. The agent
    // follows whatever the caller speaks (BM, English or a mix of both).
    let lastError: unknown = null;
    for (const { auth, name } of candidates) {
      if (name) setAgentName(name);
      let droppedEarly = false;
      try {
        const session = await AgentSession.start({
          ...auth,
          clientTools: Object.fromEntries(CALL_TOOLS.map((toolName) => [toolName, tool(toolName)])),
          clientToolTimeoutMs: 20_000,
          callbacks: {
            onModeChange: setMode,
            onUserTranscript: (event) => upsertLine({ id: event.segmentId, from: "user", text: event.text, final: event.final }),
            onAgentResponseDelta: (event) => upsertLine({ id: event.segmentId, from: "coach", text: caption(event.text), final: false }),
            onAgentResponse: (event) => upsertLine({ id: event.segmentId, from: "coach", text: caption(event.text), final: true }),
            onDisconnect: () => {
              // Still connecting: start() reports it (as "dropped"), not onEnded.
              if (!startedRef.current) {
                droppedEarly = true;
                return;
              }
              const reason = startedRef.current.endReason;
              if (reason && reason !== "user_hangup") console.warn(`call.ended ${reason}`);
              sessionRef.current = null;
              startedRef.current = null;
              setLive(false);
              callbacks.current.onEnded(reason);
            },
          },
        });
        if (droppedEarly) {
          await session.end().catch(() => undefined);
          lastError = new CallDroppedError("connection_lost");
          continue;
        }
        startedRef.current = session;
        sessionRef.current = session;
        setLines([]);
        setMicMuted(session.micMuted);
        setLive(true);
        await session.startAudio().catch(() => undefined);
        return;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError ?? new CallDroppedError("connection_lost");
  }, [api, locale, voice, upsertLine]);

  const end = useCallback(async () => {
    const session = sessionRef.current;
    sessionRef.current = null;
    setLive(false);
    await session?.end().catch(() => undefined);
  }, []);

  const toggleMic = useCallback(async () => {
    const session = sessionRef.current;
    if (!session) return;
    await session.setMicMuted(!session.micMuted).catch(() => undefined);
    setMicMuted(session.micMuted);
  }, []);

  // Leaving the page ends the call.
  useEffect(() => () => void sessionRef.current?.end().catch(() => undefined), []);

  return { live, mode, micMuted, lines, agentName, start, end, toggleMic };
}
