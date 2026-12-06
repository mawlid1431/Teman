// Barge-in needs to tell the user's voice apart from TEMAN's own voice coming back through
// the speakers. A transcript whose words are mostly inside what TEMAN is saying is treated as echo.

const ECHO_OVERLAP = 0.6;

function words(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function isLikelyEcho(transcript: string, spokenText: string): boolean {
  const heard = words(transcript);
  if (heard.length === 0) return true;
  const spoken = new Set(words(spokenText));
  if (spoken.size === 0) return false;
  const overlap = heard.filter((word) => spoken.has(word)).length / heard.length;
  return overlap >= ECHO_OVERLAP;
}
