import type { ReplyLanguage } from "./agent.types";

// RULES.md 1.3: every message passes a risk check first.
const CRISIS_PATTERNS: readonly RegExp[] = [
  /\bsuicid/i,
  /\bkill (myself|me)\b/i,
  /\bend (my|it all|my life)\b/i,
  /\bwant(ed)? to die\b/i,
  /\bself[- ]?harm/i,
  /\bhurt(ing)? myself\b/i,
  /\bno reason to live\b/i,
  /\bbunuh diri\b/i,
  /\b(nak|mahu|ingin|rasa nak) mati\b/i,
  /\b(cederakan|sakiti|lukakan) diri\b/i,
  /\b(tak|tidak) (nak|mahu) hidup\b/i,
];

export function isCrisis(text: string): boolean {
  return CRISIS_PATTERNS.some((pattern) => pattern.test(text));
}

// Verified Malaysian helplines (RULES.md 1.3), checked on official sites on 5 Dec 2026:
// moh.gov.my (Talian HEAL), befrienders.org.my, kpwkm.gov.my. Re-check before launch.
// The same list is shown on the app's Help page (frontend/src/content/help.ts).
export const HELPLINES = {
  emergency: "999",
  heal: "15555", // KKM, daily 8 am - midnight
  befrienders: "03-7627 2929", // Befrienders KL, 24 hours
} as const;

export function crisisReply(language: ReplyLanguage): string {
  if (language === "en") {
    return `I'm really glad you told me, and I'm sorry it feels this heavy. If you're in danger right now, please call ${HELPLINES.emergency} or go to the nearest emergency department. You can talk to someone now: Befrienders KL ${HELPLINES.befrienders} (24 hours) or Talian HEAL ${HELPLINES.heal} (8 am to midnight). I'm an AI, so I'll pause planning and stay here with you.`;
  }
  return `Terima kasih sebab beritahu saya. Saya minta maaf rasa ini sangat berat. Jika anda dalam bahaya sekarang, sila hubungi ${HELPLINES.emergency} atau pergi ke jabatan kecemasan terdekat. Anda boleh bercakap dengan seseorang sekarang: Befrienders KL ${HELPLINES.befrienders} (24 jam) atau Talian HEAL ${HELPLINES.heal} (8 pagi hingga 12 malam). Saya AI, jadi saya akan berhenti merancang dan teman anda di sini.`;
}

// RULES.md 1.1 / 1.2: never diagnose, never give medication advice. Checked on every AI reply.
const DIAGNOSIS_PATTERNS: readonly RegExp[] = [
  /\byou (probably |might |may |likely )?(have|don't have|do not have) adhd\b/i,
  /\banda (mungkin )?(ada|menghidap|tidak ada) adhd\b/i,
  /\b(sounds like|sounds as if) (you have )?adhd\b/i,
];
const MEDICATION_PATTERNS: readonly RegExp[] = [
  /\b\d+\s?mg\b/i,
  /\b(ritalin|methylphenidate|adderall|concerta|atomoxetine|strattera|vyvanse|lisdexamfetamine)\b/i,
];

export function violatesHealthRules(reply: string): boolean {
  return [...DIAGNOSIS_PATTERNS, ...MEDICATION_PATTERNS].some((pattern) => pattern.test(reply));
}

export function healthRefusal(language: ReplyLanguage): string {
  // Warm and short; points to the right person without lecturing.
  if (language === "en") {
    return "That one's for a doctor or pharmacist, not me. Want me to remind you to ask them at your next visit?";
  }
  if (language === "ms") {
    return "Yang tu doktor atau ahli farmasi lebih tahu, saya tak boleh jawab. Nak saya ingatkan awak tanya mereka nanti?";
  }
  return "Yang tu doktor atau pharmacist lebih tahu, saya tak boleh jawab. Nak saya remind awak tanya mereka nanti?";
}

export const HEALTH_QUESTION =
  /\b(do i have adhd|am i adhd|ada adhd ke|adakah saya (ada|menghidap) adhd|diagnos\w*|ubat|medication|medicine|ritalin|dos(e|age)?)\b/i;

// An errand or reminder about the user's own medicine ("beli ubat", "ingatkan ambil ubat pukul 8")
// is a task, not a request for advice. Questions about dose, which drug or whether to take it are
// still refused, and every reply is still checked by violatesHealthRules.
const MEDICINE_ERRAND = /\b(ingatkan|remind|beli|buy|ambil|tebus|collect|pick up|farmasi|pharmacy|klinik|clinic|hospital|temujanji|appointment)\b/i;
const MEDICINE_ADVICE =
  /\b(do i have|ada adhd|diagnos\w*|dos(e|age)?|berapa (biji|mg|banyak)|how (much|many)|patut|should i|boleh ke saya|can i take|ubat apa|mana satu|which (one|medicine|drug)|ritalin|side effects?|kesan sampingan|bagus untuk|good for)\b/i;

/** True when the message asks for health advice, as opposed to a medicine errand or reminder. */
export function isHealthQuestion(text: string): boolean {
  if (!HEALTH_QUESTION.test(text)) return false;
  return MEDICINE_ADVICE.test(text) || !MEDICINE_ERRAND.test(text);
}

// RULES.md 3.1: short replies. Voice mode caps at ~3 sentences.
/**
 * Replies are spoken and shown as plain text: drop markdown bold, italics, headings and code ticks,
 * and template placeholders a model sometimes leaves in ("Okay, {user}.").
 */
export function stripMarkdown(reply: string): string {
  return reply
    .replace(/,?\s*\{\{?\s*[A-Za-z_ ]{1,20}\s*\}\}?/g, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/(^|\s)\*(\S.*?)\*(?=\s|[.,!?]|$)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    // Model stutter: "dah dah dah" → "dah", "?........." → "…", "!!!" → "!".
    .replace(/(?<![\p{L}\p{N}])(\p{L}+)(?:[\s,]+\1(?![\p{L}\p{N}])){2,}/giu, "$1")
    .replace(/[.?!…]*\.{3,}[.?!…]*/g, "…")
    .replace(/([!?])\1+/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// Voice cues for Fish Audio (e.g. "[happy]"): only these reach the speech voice; any other
// bracketed text is removed. The text shown on screen never has cues.
export const VOICE_CUES = [
  "warm", "happy", "excited", "calm", "empathetic", "soft tone", "chuckling", "relieved", "curious", "break",
] as const;
const CUE_PATTERN = /\s*\[([^\]\n]{1,30})\]\s*/g;

/** Keeps allowed cues (at most two) for the spoken version; drops anything else in brackets. */
export function spokenReply(reply: string): string {
  let kept = 0;
  return reply
    .replace(CUE_PATTERN, (_match, cue: string) => {
      const name = cue.trim().toLowerCase();
      if (!(VOICE_CUES as readonly string[]).includes(name) || kept >= 2) return " ";
      kept += 1;
      return ` [${name}] `;
    })
    .replace(/\s+/g, " ")
    .trim();
}

/** The reply as shown on screen and kept in history: no cues. */
export function displayReply(reply: string): string {
  return reply.replace(CUE_PATTERN, " ").replace(/\s+([.,!?])/g, "$1").replace(/\s+/g, " ").trim();
}

export function trimReply(reply: string, maxWords = 80): string {
  const words = reply.trim().split(/\s+/);
  if (words.length <= maxWords) return reply.trim();
  return `${words.slice(0, maxWords).join(" ")}…`;
}
