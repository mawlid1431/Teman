import type { Locale } from "@/lib/i18n";

// Help Navigator (PRD F12), static. Helplines verified on official sites on 5 Dec 2026
// (RULES.md 1.3); the backend crisis reply uses the same numbers (backend safety.ts).
// Re-check every number before launch.

export const helplinesCheckedOn = "2026-12-05";

type Helpline = { name: string; number: string; dial: string; hours: string; about: string; source: string };

export type HelpContent = {
  meta: { title: string };
  title: string;
  intro: string;
  emergencyTitle: string;
  emergencyText: string;
  emergencyCall: string;
  talkTitle: string;
  call: string;
  checked: string;
  officialSite: string;
  helplines: readonly Helpline[];
  assessmentTitle: string;
  assessmentNote: string;
  assessmentSteps: readonly { title: string; text: string }[];
  limitsTitle: string;
  limits: readonly string[];
  backToCoach: string;
};

const sources = {
  heal: "https://moh.gov.my/index.php/pages/view/10700",
  befrienders: "https://befrienders.org.my/get-help/i-need-help-right-now/",
  kasih: "https://www.kpwkm.gov.my/portal-main/article?id=talian-kasih",
};

const en: HelpContent = {
  meta: { title: "Help — TEMAN" },
  title: "Help Navigator",
  intro: "Real people you can talk to in Malaysia, and how to look for an ADHD assessment.",
  emergencyTitle: "In danger right now?",
  emergencyText: "Call 999 or go to the nearest hospital emergency department.",
  emergencyCall: "Call 999",
  talkTitle: "Talk to someone",
  call: "Call",
  checked: "Checked on the official site, 5 Dec 2026",
  officialSite: "Official site",
  helplines: [
    {
      name: "Befrienders KL",
      number: "03-7627 2929",
      dial: "+60376272929",
      hours: "24 hours, every day",
      about: "Free, confidential emotional support for anyone feeling distressed or having thoughts of suicide.",
      source: sources.befrienders,
    },
    {
      name: "Talian HEAL (KKM)",
      number: "15555",
      dial: "15555",
      hours: "Every day, 8 am – midnight, including public holidays",
      about: "The Ministry of Health's mental health support line, answered by counselling officers.",
      source: sources.heal,
    },
    {
      name: "Talian Kasih (KPWKM)",
      number: "15999",
      dial: "15999",
      hours: "24 hours, every day",
      about: "Help with abuse, family crisis, counselling and welfare.",
      source: sources.kasih,
    },
  ],
  assessmentTitle: "Looking for an ADHD assessment",
  assessmentNote: "General guidance. Ask your clinic what applies to you.",
  assessmentSteps: [
    {
      title: "Start with a doctor",
      text: "A government health clinic (Klinik Kesihatan) or a GP can listen to your concerns and refer you to a psychiatrist or psychologist.",
    },
    {
      title: "Students: try campus support",
      text: "Your university's counselling or health centre can be a good first stop and may help with referrals.",
    },
    {
      title: "Bring everyday examples",
      text: "Write down real moments when starting, time or focus was hard. TEMAN can help you keep simple notes to bring along.",
    },
  ],
  limitsTitle: "What TEMAN can't do",
  limits: [
    "TEMAN is an AI coach, not a doctor or therapist.",
    "It never diagnoses ADHD or any condition.",
    "It never gives medication advice.",
  ],
  backToCoach: "Back to the coach",
};

const ms: HelpContent = {
  meta: { title: "Bantuan — TEMAN" },
  title: "Navigator Bantuan",
  intro: "Orang sebenar yang anda boleh hubungi di Malaysia, dan cara mendapatkan penilaian ADHD.",
  emergencyTitle: "Dalam bahaya sekarang?",
  emergencyText: "Hubungi 999 atau pergi ke jabatan kecemasan hospital terdekat.",
  emergencyCall: "Hubungi 999",
  talkTitle: "Bercakap dengan seseorang",
  call: "Hubungi",
  checked: "Disemak di laman rasmi, 5 Dis 2026",
  officialSite: "Laman rasmi",
  helplines: [
    {
      name: "Befrienders KL",
      number: "03-7627 2929",
      dial: "+60376272929",
      hours: "24 jam, setiap hari",
      about: "Sokongan emosi percuma dan sulit untuk sesiapa yang tertekan atau mempunyai fikiran untuk membunuh diri.",
      source: sources.befrienders,
    },
    {
      name: "Talian HEAL (KKM)",
      number: "15555",
      dial: "15555",
      hours: "Setiap hari, 8 pagi – 12 malam, termasuk cuti umum",
      about: "Talian sokongan kesihatan mental Kementerian Kesihatan, dijawab oleh pegawai kaunseling.",
      source: sources.heal,
    },
    {
      name: "Talian Kasih (KPWKM)",
      number: "15999",
      dial: "15999",
      hours: "24 jam, setiap hari",
      about: "Bantuan untuk penderaan, krisis keluarga, kaunseling dan kebajikan.",
      source: sources.kasih,
    },
  ],
  assessmentTitle: "Mencari penilaian ADHD",
  assessmentNote: "Panduan umum. Tanya klinik anda apa yang sesuai untuk anda.",
  assessmentSteps: [
    {
      title: "Mula dengan doktor",
      text: "Klinik Kesihatan kerajaan atau doktor am boleh mendengar kebimbangan anda dan merujuk anda kepada pakar psikiatri atau psikologi.",
    },
    {
      title: "Pelajar: cuba sokongan kampus",
      text: "Pusat kaunseling atau kesihatan universiti anda boleh jadi tempat pertama yang baik dan mungkin membantu dengan rujukan.",
    },
    {
      title: "Bawa contoh harian",
      text: "Catat saat sebenar bila memulakan kerja, mengurus masa atau fokus terasa sukar. TEMAN boleh bantu anda simpan nota ringkas untuk dibawa.",
    },
  ],
  limitsTitle: "Apa yang TEMAN tak boleh buat",
  limits: [
    "TEMAN ialah jurulatih AI, bukan doktor atau ahli terapi.",
    "Ia tidak pernah mendiagnosis ADHD atau apa-apa keadaan.",
    "Ia tidak pernah memberi nasihat ubat.",
  ],
  backToCoach: "Kembali ke jurulatih",
};

export const helpContent: Record<Locale, HelpContent> = { en, ms };
