import type { Locale, ReplyLanguage } from "./agent.types";

const MALAY_WORDS = new Set([
  "saya", "aku", "nak", "tak", "tidak", "esok", "kita", "ada", "dah", "sudah", "boleh", "tolong", "buat",
  "macam", "sikit", "sekarang", "apa", "ini", "itu", "dengan", "untuk", "belum", "lagi", "kerja", "tugasan",
  "hari", "lusa", "minggu", "depan", "mula", "siap", "nanti", "lepas", "kena", "perlu", "jom", "mana",
  "tahu", "takut", "penat", "malas", "pun", "je", "lah", "kan", "ke", "dan", "atau", "tapi", "kamera", "tutup",
]);

const ENGLISH_WORDS = new Set([
  "the", "i", "have", "need", "to", "my", "and", "is", "due", "tomorrow", "start", "help", "what", "how",
  "can", "you", "it", "a", "an", "of", "for", "today", "next", "week", "done", "finished", "later", "please",
  "want", "don't", "dont", "know", "where", "this", "that", "camera", "turn", "off", "focus", "ready",
  // Consulting / feelings / career English (so BM-default app still flips reply language).
  "feeling", "feel", "stressed", "anxious", "tired", "overwhelmed", "advice", "career", "job", "work",
  "study", "exam", "assignment", "deadline", "interview", "boss", "university", "school", "problem",
  "should", "could", "would", "about", "with", "from", "just", "really", "talk", "speak", "english",
  "consult", "confused", "worried", "sad", "happy", "okay", "alright", "maybe", "because",
]);

// Rough detector: enough to answer in the same language (or mix) the user used.
export function detectLanguage(text: string, fallback: Locale): ReplyLanguage {
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  let malay = 0;
  let english = 0;
  for (const word of words) {
    if (MALAY_WORDS.has(word)) malay += 1;
    if (ENGLISH_WORDS.has(word)) english += 1;
  }
  if (malay === 0 && english === 0) return fallback;
  if (malay > 0 && english > 0) return "mixed";
  return malay > 0 ? "ms" : "en";
}
