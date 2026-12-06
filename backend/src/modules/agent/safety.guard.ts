import type { ReplyLanguage } from "./agent.types";
import {
  crisisReply,
  displayReply,
  healthRefusal,
  isCrisis,
  isHealthQuestion,
  spokenReply,
  stripMarkdown,
  trimReply,
  violatesHealthRules,
} from "./safety";

export type InputVerdict = { verdict: "ok" } | { verdict: "crisis" | "health"; reply: string };
export type OutputCheck = { display: string; spoken: string; violated: "health"[] };

/** First step of every turn, before any model (RULES.md 1.1–1.3). */
export function checkInput(text: string, language: ReplyLanguage): InputVerdict {
  if (isCrisis(text)) return { verdict: "crisis", reply: crisisReply(language) };
  if (isHealthQuestion(text)) return { verdict: "health", reply: healthRefusal(language) };
  return { verdict: "ok" };
}

/** Last step before a model reply reaches the user (AI_AGENT_PERSONA.md 5): health rules, then length. */
export function checkOutput(reply: string, language: ReplyLanguage): OutputCheck {
  const violated: "health"[] = violatesHealthRules(reply) ? ["health"] : [];
  const safe = violated.length > 0 ? healthRefusal(language) : reply;
  const spoken = spokenReply(trimReply(stripMarkdown(safe)));
  return { display: displayReply(spoken), spoken, violated };
}
