import type { StepDraft } from "../tasks/task.types";
import type { ReplyLanguage } from "./agent.types";

// Rule-based planner used when no OpenRouter key is set or the AI call fails,
// so the live demo never dead-ends. Templates follow the 5–15 minute step rule.

type Template = { match: RegExp; en: readonly StepDraft[]; ms: readonly StepDraft[] };

const TEMPLATES: readonly Template[] = [
  {
    match: /\b(exam|test|quiz|final|midterm|peperiksaan|ujian|kuiz)\b/i,
    en: [
      { title: "Gather your notes for one topic", minutes: 5 },
      { title: "Skim the topic headings", minutes: 10 },
      { title: "Do 5 practice questions", minutes: 15 },
      { title: "Check answers and mark weak spots", minutes: 10 },
    ],
    ms: [
      { title: "Kumpul nota untuk satu topik", minutes: 5 },
      { title: "Imbas tajuk-tajuk topik", minutes: 10 },
      { title: "Buat 5 soalan latihan", minutes: 15 },
      { title: "Semak jawapan dan tanda bahagian lemah", minutes: 10 },
    ],
  },
  {
    match: /\b(email|emel|reply|balas|apply|mohon|form|borang|call|telefon)\b/i,
    en: [
      { title: "Open the email or form", minutes: 5 },
      { title: "Write 2–3 key points", minutes: 10 },
      { title: "Send or submit it", minutes: 5 },
    ],
    ms: [
      { title: "Buka emel atau borang", minutes: 5 },
      { title: "Tulis 2–3 perkara utama", minutes: 10 },
      { title: "Hantar atau serahkan", minutes: 5 },
    ],
  },
  {
    match: /\b(clean|tidy|laundry|kemas|basuh|bilik|room|rumah)\b/i,
    en: [
      { title: "Pick one small area", minutes: 5 },
      { title: "Clear that area only", minutes: 10 },
      { title: "Put things back and stop", minutes: 5 },
    ],
    ms: [
      { title: "Pilih satu kawasan kecil", minutes: 5 },
      { title: "Kemas kawasan itu sahaja", minutes: 10 },
      { title: "Simpan barang dan berhenti", minutes: 5 },
    ],
  },
  {
    match: /\b(assignment|report|essay|project|database|thesis|presentation|slides|tugasan|esei|laporan|projek|kerja kursus|pembentangan)\b/i,
    en: [
      { title: "Open the brief, highlight the key questions", minutes: 10 },
      { title: "List what you already know", minutes: 10 },
      { title: "Sketch an outline or diagram", minutes: 15 },
      { title: "Write the first small section", minutes: 15 },
      { title: "Quick check and save your work", minutes: 5 },
    ],
    ms: [
      { title: "Buka arahan, tanda soalan utama", minutes: 10 },
      { title: "Senaraikan apa yang anda sudah tahu", minutes: 10 },
      { title: "Lakar rangka atau rajah", minutes: 15 },
      { title: "Tulis satu bahagian kecil pertama", minutes: 15 },
      { title: "Semak sekejap dan simpan kerja", minutes: 5 },
    ],
  },
];

const GENERIC: Template = {
  match: /./,
  en: [
    { title: "Write down what “done” looks like", minutes: 5 },
    { title: "Gather what you need", minutes: 10 },
    { title: "Do the first small part", minutes: 15 },
    { title: "Short break, then review", minutes: 5 },
  ],
  ms: [
    { title: "Tulis apa maksud “siap”", minutes: 5 },
    { title: "Kumpul apa yang diperlukan", minutes: 10 },
    { title: "Buat bahagian kecil pertama", minutes: 15 },
    { title: "Rehat sekejap, kemudian semak", minutes: 5 },
  ],
};

export function planSteps(text: string, language: ReplyLanguage): StepDraft[] {
  const template = TEMPLATES.find((item) => item.match.test(text)) ?? GENERIC;
  return [...(language === "ms" ? template.ms : template.en)];
}

const TITLE_PATTERN =
  /\b(?:ada|have|has|got|need to|needs to|perlu|kena|nak|must|should)\s+(?:an?\s+|the\s+|my\s+)?(.+?)(?=\s+(?:due|by|sebelum|before|on|esok|tomorrow|hari|today|next|minggu|lusa|tak tahu|don't|dont|but|tapi|and i|dan)\b|[,.!?]|$)/i;

export function extractTitle(text: string): string {
  const match = TITLE_PATTERN.exec(text);
  const raw = match?.[1] ?? text.split(/\s+/).slice(0, 6).join(" ");
  const cleaned = raw.replace(/[“”"]/g, "").trim();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export const TASK_SIGNAL =
  /\b(assignment|due|deadline|exam|test|report|project|essay|need to|have to|must|kena|perlu|tugasan|tarikh akhir|peperiksaan|ujian|projek|laporan|esei|ada|have)\b/i;
// Feelings ("saya rasa penat", "I'm overwhelmed") get a calm reply, not a new task, unless the
// message also names real work (an assignment, a report, ...).
export const FEELING_SIGNAL =
  /\b(rasa|penat|letih|stres|stress|risau|bosan|sedih|takut|serabut|buntu|tak tahu nak mula|don'?t know where to start|feel|feeling|tired|exhausted|overwhelmed|anxious|worried|stuck|sad|bored)\b/i;
const WORK_SIGNAL =
  /\b(assignment|due|deadline|exam|test|report|project|essay|tugasan|tarikh akhir|peperiksaan|ujian|projek|laporan|esei|kerja|homework)\b/i;

/** True when the message is about how the user feels rather than something to get done. */
export function isFeeling(text: string): boolean {
  return FEELING_SIGNAL.test(text) && !WORK_SIGNAL.test(text);
}

export const DONE_SIGNAL = /\b(done|finished|completed|siap|dah siap|dah buat|selesai)\b/i;
export const FOCUS_SIGNAL = /\b(focus|fokus|start|mula|jom|let'?s go|ready|sedia|yes|ya|boleh|ok|okay)\b/i;
export const LATER_SIGNAL = /\b(later|nanti|lepas|after dinner|malam nanti|tomorrow la|esok je)\b/i;
export const CAMERA_OFF_SIGNAL = /\b(tutup kamera|matikan kamera|turn off (the )?camera|camera off|stop (the )?camera)\b/i;
/** "What do I have today / tomorrow / upcoming?" */
export const LIST_TODAY_SIGNAL =
  /\b((what|apa).{0,40}(today|hari ini|do today|nak buat)|tugasan (hari ini|today)|my tasks today|senarai (hari ini|today)|what('?s| is) on today)\b/i;
export const LIST_TOMORROW_SIGNAL =
  /\b((what|apa).{0,40}(tomorrow|esok)|tugasan (esok|tomorrow)|my tasks tomorrow|senarai (esok|tomorrow))\b/i;
export const COMPLETE_TASK_SIGNAL =
  /\b((mark|tanda).{0,20}(done|siap|completed)|finished (the |my )?(assignment|task|tugasan|projek|project)|dah siap (tugasan|assignment|projek)|complete (the |my )?(task|assignment))\b/i;
export const RESCHEDULE_SIGNAL =
  /\b((move|pindah|tukar|ubah).{0,30}(to |ke |pada )?(friday|monday|tuesday|wednesday|thursday|saturday|sunday|esok|tomorrow|lusa|jumaat|isnin|selasa|rabu|khamis|sabtu|ahad)|reschedule|tangguh)\b/i;

type Copy = Record<ReplyLanguage, string>;

export const fallbackCopy = {
  taskCreated: (title: string, first: StepDraft, count: number): Copy => ({
    en: `Okay, let's break "${title}" into ${count} small steps. Step 1 is just ${first.minutes} minutes: ${first.title}. Start now?`,
    ms: `Okay, kita pecahkan "${title}" kepada ${count} langkah kecil. Langkah 1 cuma ${first.minutes} minit: ${first.title}. Nak mula sekarang?`,
    mixed: `Okay, kita pecahkan sikit-sikit. Step 1 is just ${first.minutes} minutes: ${first.title}. Nak start sekarang?`,
  }),
  focusStart: (minutes: number, stepTitle: string): Copy => ({
    en: `Let's go. ${minutes} minutes on: ${stepTitle}. I'm right here with you.`,
    ms: `Jom. ${minutes} minit untuk: ${stepTitle}. Saya teman anda di sini.`,
    mixed: `Jom! ${minutes} minutes on: ${stepTitle}. Saya ada sini teman.`,
  }),
  stepDone: (next: string | null): Copy => ({
    en: next ? `Nice one, step done! Next up: ${next}. Keep going or take a break?` : "Bagus! That's everything for now. Take a proper break.",
    ms: next ? `Bagus, satu langkah siap! Seterusnya: ${next}. Nak teruskan atau rehat dulu?` : "Bagus! Semua dah siap buat masa ini. Rehatlah sekejap.",
    mixed: next ? `Bagus, step done! Next: ${next}. Nak teruskan atau rehat dulu?` : "Bagus! Semua dah siap for now. Rehat sekejap.",
  }),
  later: {
    en: "No problem. It's saved on your list, and step 1 will be waiting. Just say “start” when you're ready.",
    ms: "Tak apa. Ia dah disimpan dalam senarai, dan langkah 1 akan tunggu. Sebut “mula” bila dah sedia.",
    mixed: "No problem, dah simpan dalam list. Step 1 tunggu je, cakap “start” bila ready.",
  } satisfies Copy,
  feeling: {
    en: "That sounds heavy. It's okay to feel that way. Let's take it slow: what's one small thing on your mind right now?",
    ms: "Bunyinya berat. Tak apa rasa begitu. Kita perlahan-lahan: apa satu perkara kecil yang ada di fikiran sekarang?",
    mixed: "Bunyinya berat, and that's okay. Kita slow-slow: apa satu benda kecil dalam fikiran sekarang?",
  } satisfies Copy,
  cameraOff: { en: "Camera is off.", ms: "Kamera dah ditutup.", mixed: "Okay, kamera dah ditutup." } satisfies Copy,
  prompt: {
    en: "I'm listening. Tell me what's on your mind, or one thing you need to get done.",
    ms: "Saya dengar. Ceritakan apa di fikiran, atau satu perkara yang perlu disiapkan.",
    mixed: "Saya dengar. Cerita je apa yang you kena buat, kita pecahkan sikit-sikit.",
  } satisfies Copy,
  askDeadline: {
    en: "Sure — when do you need to finish it? Tomorrow, this week, or another day?",
    ms: "Okay — bila perlu siap? Esok, minggu ni, atau hari lain?",
    mixed: "Okay — bila kena siap? Esok, minggu ni, atau hari lain?",
  } satisfies Copy,
  listEmpty: (scope: string): Copy => ({
    en: scope === "tomorrow" ? "Nothing planned for tomorrow yet. Want to add one thing?" : "Your calendar for today looks clear. Want to add one small thing?",
    ms: scope === "tomorrow" ? "Esok masih kosong. Nak tambah satu benda?" : "Hari ini nampak kosong. Nak tambah satu benda kecil?",
    mixed: scope === "tomorrow" ? "Esok masih empty. Nak add satu?" : "Hari ni nampak clear. Nak add satu benda kecil?",
  }),
  listTasks: (scope: string, titles: string[]): Copy => {
    const head = scope === "tomorrow" ? { en: "Tomorrow", ms: "Esok", mixed: "Esok" } : { en: "Today", ms: "Hari ini", mixed: "Hari ni" };
    const joined = titles.slice(0, 4).join("; ");
    return {
      en: `${head.en} you have ${titles.length}: ${joined}. Which one first?`,
      ms: `${head.ms} ada ${titles.length}: ${joined}. Nak mula yang mana?`,
      mixed: `${head.mixed} ada ${titles.length}: ${joined}. Nak start yang mana?`,
    };
  },
  taskCompleted: (title: string): Copy => ({
    en: `Nice — "${title}" is marked done.`,
    ms: `Bagus — "${title}" dah ditanda siap.`,
    mixed: `Bagus — "${title}" dah marked done.`,
  }),
  taskRescheduled: (title: string, when: string): Copy => ({
    en: `Okay, "${title}" is now set for ${when}.`,
    ms: `Okay, "${title}" sekarang untuk ${when}.`,
    mixed: `Okay, "${title}" now for ${when}.`,
  }),
  needWhichTask: {
    en: "Which task should I update? Say the name, or open your calendar.",
    ms: "Tugasan yang mana? Sebut namanya, atau buka kalendar.",
    mixed: "Yang mana? Sebut nama task tu, atau buka calendar.",
  } satisfies Copy,
};
